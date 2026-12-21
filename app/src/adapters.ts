// Adaptadores da plataforma para as interfaces do núcleo (core/src/types.ts): expo-sqlite e fetch.
import * as SQLite from 'expo-sqlite';
import type { SqlDb, Transport } from '../../core/src/types';

export function expoSqlite(name: string): SqlDb & { close(): void } {
  const db = SQLite.openDatabaseSync(name);
  // mesma durabilidade da bancada: WAL com sincronização completa a cada COMMIT
  db.execSync('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  let depth = 0;
  return {
    exec: sql => db.execSync(sql),
    run: (sql, p = []) => { db.runSync(sql, p as SQLite.SQLiteBindValue[]); },
    all: <T>(sql: string, p: unknown[] = []) => db.getAllSync<T>(sql, p as SQLite.SQLiteBindValue[]),
    get: <T>(sql: string, p: unknown[] = []) => db.getFirstSync<T>(sql, p as SQLite.SQLiteBindValue[]) ?? undefined,
    tx: <T>(fn: () => T): T => {
      if (depth > 0) return fn();                       // transação aninhada: participa da externa
      let out: T | undefined;
      depth++;
      try { db.withTransactionSync(() => { out = fn(); }); } finally { depth--; }
      return out as T;
    },
    close: () => db.closeSync(),
  };
}

export function fetchTransport(base: string): Transport {
  async function req<T>(method: 'GET' | 'POST', path: string, body: unknown, timeoutMs: number): Promise<T> {
    const ac = new AbortController();
    const timer = setTimeout(() => ac.abort(), timeoutMs);
    try {
      const r = await fetch(base + path, { method, signal: ac.signal,
        headers: body === undefined ? undefined : { 'content-type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body) });
      if (r.status !== 200) throw new Error('http ' + r.status);
      return (await r.json()) as T;
    } finally { clearTimeout(timer); }
  }
  return { post: (p, b, t) => req('POST', p, b, t), get: (p, t) => req('GET', p, undefined, t) };
}
