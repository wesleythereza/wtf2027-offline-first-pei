// Outbox de eventos de atividade: grava localmente antes de qualquer envio, envia em lote,
// recua com jitter completo e apaga só o que o servidor confirmou. Semântica de bench/client.js (variante queue).
import type { SqlDb, Transport, ActivityEvent, Sleep, Rand, Clock } from './types';

export interface OutboxOptions {
  device: string;
  batch?: number;          // eventos por requisição (padrão 50)
  timeoutMs?: number;      // tempo-limite da requisição (padrão 2000)
  maxBackoffMs?: number;   // teto do recuo (padrão 2000)
  sleep: Sleep;
  rand: Rand;
  now: Clock;
  uuid: () => string;
}

export class Outbox {
  private inflight = new Set<string>();
  constructor(private db: SqlDb, private net: Transport, private o: OutboxOptions) {
    db.exec(`CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY, seq INTEGER NOT NULL, body TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS outbox_meta(k TEXT PRIMARY KEY, v INTEGER NOT NULL);`);
  }

  /** Grava o evento na mesma transação que avança a sequência local. Retorna o evento gravado. */
  record(type: string, payload: Record<string, unknown>): ActivityEvent {
    return this.db.tx(() => {
      const seq = this.db.get<{ v: number }>(`SELECT v FROM outbox_meta WHERE k='seq'`)?.v ?? 0;
      const e: ActivityEvent = { id: this.o.uuid(), seq, type, ts: this.o.now(), payload };
      this.db.run('INSERT INTO outbox(id, seq, body) VALUES(?,?,?)', [e.id, e.seq, JSON.stringify(e)]);
      this.db.run(`INSERT OR REPLACE INTO outbox_meta(k, v) VALUES('seq', ?)`, [seq + 1]);
      return e;
    });
  }

  pending(): number { return this.db.get<{ n: number }>('SELECT COUNT(*) n FROM outbox')?.n ?? 0; }

  /** Envia um lote. Retorna o número confirmado; lança exceção em falha de rede (o chamador recua). */
  async sendOnce(): Promise<number> {
    const exclude = [...this.inflight];
    const where = exclude.length ? `WHERE id NOT IN (${exclude.map(() => '?').join(',')})` : '';
    const rows = this.db.all<{ id: string; body: string }>(`SELECT id, body FROM outbox ${where} ORDER BY seq LIMIT ?`, [...exclude, this.o.batch ?? 50]);
    if (!rows.length) return 0;
    rows.forEach(r => this.inflight.add(r.id));
    try {
      const r = await this.net.post<{ acked: string[] }>('/sync', { device: this.o.device, events: rows.map(x => JSON.parse(x.body)) }, this.o.timeoutMs ?? 2000);
      this.db.tx(() => { for (const id of r.acked) this.db.run('DELETE FROM outbox WHERE id=?', [id]); });
      return r.acked.length;
    } finally {
      rows.forEach(r => this.inflight.delete(r.id));
    }
  }

  /** Drena a outbox até esvaziá-la, com recuo exponencial e jitter completo entre falhas. */
  async drain(shouldStop: () => boolean = () => false): Promise<void> {
    let backoff = 100;
    while (!shouldStop() && this.pending() > 0) {
      try {
        const n = await this.sendOnce(); backoff = 100;
        // tudo o que está pendente já está em voo em outro drenador: ceder em vez de girar sem esperar
        if (n === 0) await this.o.sleep(20);
      }
      catch { await this.o.sleep(this.o.rand() * backoff); backoff = Math.min(backoff * 2, this.o.maxBackoffMs ?? 2000); }
    }
  }
}
