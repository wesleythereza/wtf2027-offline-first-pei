// Adaptadores para Node.js (bancada e testes): node:sqlite e http. O app usa adaptadores próprios (app/src/adapters.ts).
import { DatabaseSync } from 'node:sqlite';
import * as http from 'node:http';
import type { SqlDb, Transport } from './types';

export function nodeSqlite(file: string): SqlDb & { close(): void } {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
  let depth = 0;
  return {
    exec: sql => db.exec(sql),
    run: (sql, p = []) => { db.prepare(sql).run(...(p as never[])); },
    all: <T>(sql: string, p: unknown[] = []) => db.prepare(sql).all(...(p as never[])) as T[],
    get: <T>(sql: string, p: unknown[] = []) => db.prepare(sql).get(...(p as never[])) as T | undefined,
    tx: <T>(fn: () => T): T => {
      if (depth > 0) return fn();
      depth++; db.exec('BEGIN IMMEDIATE');
      try { const r = fn(); db.exec('COMMIT'); return r; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
      finally { depth--; }
    },
    close: () => db.close(),
  };
}

export function nodeHttp(host: string, port: number): Transport {
  const req = <T>(method: string, path: string, body: unknown, timeoutMs: number) => new Promise<T>((resolve, reject) => {
    const data = body === undefined ? null : Buffer.from(JSON.stringify(body));
    const rq = http.request({ host, port, path, method, agent: false,
      headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, rs => {
      const c: Buffer[] = []; rs.on('data', d => c.push(d));
      rs.on('end', () => { if (rs.statusCode !== 200) return reject(new Error('http ' + rs.statusCode)); try { resolve(JSON.parse(Buffer.concat(c).toString())); } catch (e) { reject(e); } });
      rs.on('error', reject);
    });
    rq.setTimeout(timeoutMs, () => rq.destroy(new Error('timeout')));
    rq.on('error', reject); rq.end(data ?? undefined);
  });
  return { post: (p, b, t) => req('POST', p, b, t), get: (p, t) => req('GET', p, undefined, t) };
}
