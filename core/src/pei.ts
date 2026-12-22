// Cliente do PEI: edições encadeadas por opId sobre a versão puxada, fila persistente e reenvio
// do mesmo opId até obter resposta. Protocolo de bench/pei_server.js (versão por unidade).
import type { SqlDb, Transport, PeiOp, PeiResult, Granularity, Sleep, Rand } from './types';
import { unitOf } from './types';

export interface PeiOptions {
  device: string;
  granularity: Granularity;
  batchAll?: boolean;      // true: todas as pendentes numa requisição; false: uma por vez (como o S7 da ERI-GO)
  timeoutMs?: number;
  sleep: Sleep;
  rand: Rand;
}

interface UnitView { version: number; fields: Record<string, string>; conflict: unknown }

export class PeiClient {
  constructor(private db: SqlDb, private net: Transport, private o: PeiOptions) {
    db.exec(`CREATE TABLE IF NOT EXISTS pei_pending(opId TEXT PRIMARY KEY, ord INTEGER NOT NULL, field TEXT NOT NULL, value TEXT NOT NULL,
               baseVersion INTEGER NOT NULL, prevOpId TEXT);
             CREATE TABLE IF NOT EXISTS pei_units(unit TEXT PRIMARY KEY, base INTEGER NOT NULL, chain TEXT);
             CREATE TABLE IF NOT EXISTS pei_replica(field TEXT PRIMARY KEY, value TEXT NOT NULL);
             CREATE TABLE IF NOT EXISTS pei_results(opId TEXT PRIMARY KEY, result TEXT NOT NULL, conflictId INTEGER, replay INTEGER);
             CREATE TABLE IF NOT EXISTS pei_meta(k TEXT PRIMARY KEY, v INTEGER NOT NULL);`);
  }

  /** Atualiza a réplica a partir do servidor; só é permitido com a fila vazia (como no protocolo avaliado). */
  async pull(): Promise<void> {
    if (this.pendingCount() > 0) throw new Error('pull com edições pendentes');
    const s = await this.retry(() => this.net.get<{ units: Record<string, UnitView> }>('/pei/state', this.o.timeoutMs ?? 1000));
    this.db.tx(() => {
      this.db.run('DELETE FROM pei_units'); this.db.run('DELETE FROM pei_replica');
      for (const [u, x] of Object.entries(s.units)) {
        this.db.run('INSERT INTO pei_units(unit, base, chain) VALUES(?,?,NULL)', [u, x.version]);
        for (const [f, v] of Object.entries(x.fields)) this.db.run('INSERT OR REPLACE INTO pei_replica(field, value) VALUES(?,?)', [f, v]);
      }
    });
  }

  /** Edição local: persiste a operação e avança o encadeamento numa única transação. */
  edit(field: string, value: string): PeiOp {
    return this.db.tx(() => {
      const n = this.db.get<{ v: number }>(`SELECT v FROM pei_meta WHERE k='opn'`)?.v ?? 0;
      const unit = unitOf(field, this.o.granularity);
      const u = this.db.get<{ base: number; chain: string | null }>('SELECT base, chain FROM pei_units WHERE unit=?', [unit]);
      if (!u) throw new Error(`unidade desconhecida: ${unit} (faça pull antes de editar)`);
      const op: PeiOp = { opId: `${this.o.device}-${n}`, field, value, baseVersion: u.base, prevOpId: u.chain };
      this.db.run('INSERT INTO pei_pending(opId, ord, field, value, baseVersion, prevOpId) VALUES(?,?,?,?,?,?)', [op.opId, n, field, value, op.baseVersion, op.prevOpId]);
      this.db.run('UPDATE pei_units SET chain=? WHERE unit=?', [op.opId, unit]);
      this.db.run('INSERT OR REPLACE INTO pei_replica(field, value) VALUES(?,?)', [field, value]);
      this.db.run(`INSERT OR REPLACE INTO pei_meta(k, v) VALUES('opn', ?)`, [n + 1]);
      return op;
    });
  }

  pendingCount(): number { return this.db.get<{ n: number }>('SELECT COUNT(*) n FROM pei_pending')?.n ?? 0; }
  result(opId: string): PeiResult | undefined {
    const r = this.db.get<{ result: PeiResult['result']; conflictId: number | null; replay: number }>('SELECT result, conflictId, replay FROM pei_results WHERE opId=?', [opId]);
    return r ? { opId, result: r.result, conflictId: r.conflictId ?? undefined, replay: !!r.replay } : undefined;
  }
  replica(): Record<string, string> { return Object.fromEntries(this.db.all<{ field: string; value: string }>('SELECT field, value FROM pei_replica').map(r => [r.field, r.value])); }

  /** Envia as pendentes em ordem; cada lote é reenviado com os mesmos opIds até haver resposta. */
  async sync(): Promise<void> {
    for (;;) {
      const rows = this.db.all<PeiOp & { ord: number }>('SELECT opId, field, value, baseVersion, prevOpId, ord FROM pei_pending ORDER BY ord LIMIT ?', [this.o.batchAll ? 1_000_000 : 1]);
      if (!rows.length) return;
      const ops: PeiOp[] = rows.map(({ opId, field, value, baseVersion, prevOpId }) => ({ opId, field, value, baseVersion, prevOpId }));
      // marca d'água: toda operação com número de ordem menor que a primeira pendente já recebeu resposta
      // (a fila só perde uma operação quando a resposta chega). Deriva da tabela persistente, logo sobrevive a reinícios.
      // O servidor só a usa com --gc=watermark; sem coleta, é ignorada.
      const wm = rows[0].ord;
      const r = await this.retry(() => this.net.post<{ results: PeiResult[] }>('/pei/ops', { device: this.o.device, ops, wm }, this.o.timeoutMs ?? 1000));
      this.db.tx(() => {
        for (const x of r.results) {
          this.db.run('INSERT OR REPLACE INTO pei_results(opId, result, conflictId, replay) VALUES(?,?,?,?)', [x.opId, x.result, x.conflictId ?? null, x.replay ? 1 : 0]);
          this.db.run('DELETE FROM pei_pending WHERE opId=?', [x.opId]);
        }
      });
    }
  }

  private async retry<T>(fn: () => Promise<T>): Promise<T> {
    let b = 50;
    for (;;) { try { return await fn(); } catch { await this.o.sleep(this.o.rand() * b); b = Math.min(2 * b, 800); } }
  }
}
