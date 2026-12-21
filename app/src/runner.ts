// Executor de cenários no aparelho (E2). Comandado por link profundo, que o roteiro do computador
// (field/android_harness.js) dispara com adb:
//   offlinefirst://run?scenario=burst&n=1000&server=http://IP:PORTA&collector=http://IP:PORTA&runId=...
// Cenários:
//   reset  — apaga a outbox e a verdade de referência
//   burst  — grava n eventos sem enviar (offline) e depois drena (S2)
//   steady — grava n eventos à taxa `rate` por segundo enquanto drena (S1, S3, S4: as falhas vêm do proxy)
//   resume — só drena o que ficou pendente; usado depois de um encerramento forçado (S5P)
// Ao final, envia o resultado ao coletor, com reenvio até ser aceito.
import { Platform } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as Device from 'expo-device';
import { Outbox } from '../../core/src/outbox';
import { expoSqlite, fetchTransport } from './adapters';

export interface RunCommand { scenario: string; n: number; rate: number; batch: number; server: string; collector: string; runId: string; info?: string }

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const now = () => performance.now();
const pct = (a: number[], q: number) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y); const i = (s.length - 1) * q; const lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };

export function parseCommand(url: string): RunCommand | null {
  const m = url.match(/^offlinefirst:\/\/run\?(.*)$/); if (!m) return null;
  const q = Object.fromEntries(m[1].split('&').map(kv => kv.split('=').map(decodeURIComponent)));
  return { scenario: q.scenario, n: +(q.n || 0), rate: +(q.rate || 0), batch: +(q.batch || 50), server: q.server, collector: q.collector, runId: q.runId, info: q.info };
}

export async function run(cmd: RunCommand, log: (s: string) => void): Promise<Record<string, unknown>> {
  const db = expoSqlite('avaliacao.db');
  db.exec('CREATE TABLE IF NOT EXISTS gt(id TEXT PRIMARY KEY, seq INTEGER NOT NULL)');
  // a tabela precisa existir antes do SELECT: o SQLite do aparelho lança erro (no such table) em vez de devolver vazio
  db.exec('CREATE TABLE IF NOT EXISTS device(k TEXT PRIMARY KEY, v TEXT)');
  const device = db.get<{ v: string }>(`SELECT v FROM device WHERE k='id'`, []) ?? (() => {
    const v = 'tablet-' + Crypto.randomUUID().slice(0, 8); db.run(`INSERT INTO device(k, v) VALUES('id', ?)`, [v]); return { v };
  })();
  const ob = new Outbox(db, fetchTransport(cmd.server), { device: device.v, batch: cmd.batch, timeoutMs: 2000, sleep, rand: Math.random, now: Date.now, uuid: Crypto.randomUUID });
  const lat: number[] = [];
  const record = (i: number) => {
    const t0 = now();
    db.tx(() => { const e = ob.record('atividade_concluida', { aluno: 'A' + (i % 7), atividade: 'pareamento-' + (i % 12), acertos: i % 5 }); db.run('INSERT INTO gt(id, seq) VALUES(?,?)', [e.id, e.seq]); });
    lat.push(now() - t0);
  };
  let drainMs: number | null = null; let generating = false;
  if (cmd.scenario === 'reset') { db.exec('DELETE FROM outbox; DELETE FROM outbox_meta; DELETE FROM gt;'); log('reset'); }
  else if (cmd.scenario === 'burst') {
    for (let i = 0; i < cmd.n; i++) record(i);
    log(`${cmd.n} gravados; drenando`);
    const t0 = Date.now(); await ob.drain(); drainMs = Date.now() - t0;
  } else if (cmd.scenario === 'steady') {
    generating = true;
    const gen = (async () => { for (let i = 0; i < cmd.n; i++) { record(i); if (cmd.rate) await sleep(1000 / cmd.rate); } generating = false; })();
    const t0 = Date.now();
    const dr = (async () => { while (generating || ob.pending() > 0) { await ob.drain(() => false); if (generating) await sleep(20); } })();
    await Promise.all([gen, dr]); drainMs = Date.now() - t0;
  } else if (cmd.scenario === 'resume') {
    const t0 = Date.now(); await ob.drain(); drainMs = Date.now() - t0;
  }
  const gt = db.all<{ id: string; seq: number }>('SELECT id, seq FROM gt ORDER BY seq');
  const result = {
    runId: cmd.runId, scenario: cmd.scenario, n: cmd.n, rate: cmd.rate, batch: cmd.batch, device: device.v,
    model: Device.modelName, manufacturer: Device.manufacturer, os: `${Platform.OS} ${Device.osVersion}`,
    started: gt.length, pendingAtEnd: ob.pending(), drainMs,
    latP50: pct(lat, 0.5), latP95: pct(lat, 0.95), latP99: pct(lat, 0.99), latN: lat.length, gtIds: gt.map(r => r.id),
  };
  db.close();
  const coll = fetchTransport(cmd.collector);
  for (let b = 200; ; b = Math.min(2 * b, 5000)) { try { await coll.post('/result', result, 5000); break; } catch { await sleep(b); } }
  log(`resultado enviado (${cmd.scenario}, ${gt.length} gravados, pendentes ${result.pendingAtEnd})`);
  return result;
}
