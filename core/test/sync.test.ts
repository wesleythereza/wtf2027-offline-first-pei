// Testes do núcleo contra os servidores de referência da bancada (bench/), com o proxy de injeção de falhas.
import { test } from 'node:test';
import * as assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as crypto from 'node:crypto';
import { Outbox, PeiClient, unitOf } from '../src/index';
import { nodeSqlite, nodeHttp } from '../src/node';

const BENCH = path.resolve(__dirname, '..', '..', '..', 'bench');   // core/dist/test -> bench
const TMP = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'core-test-'));
let port = 21000 + Math.floor(Math.random() * 2000);
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
function mulberry32(a: number) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function start(script: string, args: string[]): Promise<ChildProcess> {
  return new Promise(res => { const p = spawn('node', ['--no-warnings', path.join(BENCH, script), ...args], { cwd: BENCH, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout!.once('data', () => res(p)); });
}
const stop = (p: ChildProcess) => new Promise<void>(r => { if (p.exitCode !== null) return r(); p.once('exit', () => r()); p.kill('SIGKILL'); });
async function withServers(server: string, sargs: string[], faults: object, seed: number, fn: (proxyPort: number, srvPort: number) => Promise<void>) {
  const sp = port++, pp = port++, ap = port++;
  const s = await start(server, [`--port=${sp}`, ...sargs]);
  const p = await start('proxy.js', [`--port=${pp}`, `--target=${sp}`, `--admin=${ap}`, `--seed=${seed}`]);
  await nodeHttp('127.0.0.1', ap).post('/', faults, 1000);
  try { await fn(pp, sp); } finally { await stop(p); await stop(s); }
}

test('outbox: 300 eventos sob 30% de respostas e 5% de requisições perdidas, sem perda nem duplicata', async () => {
  await withServers('server.js', [`--db=${TMP}/ev1.db`, '--mode=dedup'], { respDrop: 0.3, reqDrop: 0.05, delayMax: 20 }, 11, async (pp, sp) => {
    const db = nodeSqlite(`${TMP}/cli1.db`);
    const ob = new Outbox(db, nodeHttp('127.0.0.1', pp), { device: 'tablet-01', batch: 50, timeoutMs: 500, sleep, rand: mulberry32(1), now: Date.now, uuid: crypto.randomUUID });
    const ids = new Set<string>();
    for (let i = 0; i < 300; i++) ids.add(ob.record('atividade_concluida', { i }).id);
    await ob.drain();
    assert.equal(ob.pending(), 0);
    const st = await nodeHttp('127.0.0.1', sp).get<{ rows: number; distinct: number; seqs: number[] }>('/stats', 1000);
    assert.equal(st.rows, 300); assert.equal(st.distinct, 300);
    assert.deepEqual(st.seqs, [...Array(300).keys()]);
    const got = new Set(await nodeHttp('127.0.0.1', sp).get<string[]>('/ids', 1000));
    for (const id of ids) assert.ok(got.has(id));
    db.close();
  });
});

test('outbox: eventos gravados antes de um reinício são enviados pela nova instância', async () => {
  await withServers('server.js', [`--db=${TMP}/ev2.db`, '--mode=dedup'], {}, 12, async (pp, sp) => {
    const opts = { device: 'tablet-02', sleep, rand: mulberry32(2), now: Date.now, uuid: crypto.randomUUID };
    const db1 = nodeSqlite(`${TMP}/cli2.db`);
    const ob1 = new Outbox(db1, nodeHttp('127.0.0.1', pp), opts);
    for (let i = 0; i < 100; i++) ob1.record('atividade_concluida', { i });
    db1.close();                                           // "reinício": nada foi enviado
    const db2 = nodeSqlite(`${TMP}/cli2.db`);
    const ob2 = new Outbox(db2, nodeHttp('127.0.0.1', pp), opts);
    assert.equal(ob2.pending(), 100);
    ob2.record('atividade_concluida', { i: 100 });
    await ob2.drain();
    const st = await nodeHttp('127.0.0.1', sp).get<{ distinct: number; seqs: number[] }>('/stats', 1000);
    assert.equal(st.distinct, 101); assert.deepEqual(st.seqs, [...Array(101).keys()]);
    db2.close();
  });
});

const FIELDS = ['m1_objetivo', 'm1_estrategia', 'm1_criterio', 'm2_objetivo', 'm2_estrategia', 'm2_criterio'];
async function peiTrial(idem: 0 | 1, seed: number, batchAll: boolean, gc = false) {
  let audit: { ops: any[]; history: any[]; conflicts: any[] } = { ops: [], history: [], conflicts: [] };
  const generated: string[] = [];
  await withServers('pei_server.js', [`--db=${TMP}/pei-${idem}-${seed}-${batchAll}.db`, `--idem=${idem}`, '--unit=meta', ...(gc ? ['--gc=watermark'] : [])], { respDrop: 0.3, reqDrop: 0.05, delayMax: 30 }, seed, async (pp, sp) => {
    const rand = mulberry32(seed);
    const clients = ['prof', 'terap'].map((d, i) => new PeiClient(nodeSqlite(`${TMP}/pc-${d}-${idem}-${seed}-${batchAll}-${gc}.db`), nodeHttp('127.0.0.1', pp),
      { device: d, granularity: 'meta', batchAll, timeoutMs: 300, sleep, rand: mulberry32(seed * 7 + i) }));
    for (const c of clients) await c.pull();
    for (const c of clients) { const k = 1 + Math.floor(rand() * 4); for (let i = 0; i < k; i++) generated.push(c.edit(FIELDS[Math.floor(rand() * 6)], `v${seed}-${i}-${Math.floor(rand() * 1e6)}`).opId); }
    await Promise.all(clients.map(c => c.sync()));
    audit = await nodeHttp('127.0.0.1', sp).get('/pei/audit', 1000);
  });
  const hist = new Set(audit.history.map((h: any) => h.opId));
  const alts = new Set<string>(); for (const c of audit.conflicts) if (c.alternatives) for (const a of JSON.parse(c.alternatives)) alts.add(a.opId);
  for (const o of audit.ops) if (o.result === 'conflict') alts.add(o.opId);   // conflitos abertos ainda não fechados
  const first: Record<string, string> = {}; for (const o of audit.ops) if (!(o.opId in first)) first[o.opId] = o.result;
  const missing = generated.filter(id => !(first[id] === 'applied' ? hist.has(id) : alts.has(id)));
  const counts: Record<string, number> = {}; for (const h of audit.history) counts[h.opId] = (counts[h.opId] || 0) + 1;
  const collected = audit.ops.filter((o: any) => o.collected === 1).length;
  return { collected, missing, doubleApplied: Object.values(counts).filter(n => n > 1).length, falseConflicts: audit.conflicts.filter((c: any) => c.sameDevice === 1).length };
}

test('PEI com memória de opId: 20 ensaios sob perda de respostas, sem perda, sem aplicação dupla, sem conflito falso', async () => {
  for (let s = 1; s <= 20; s++) {
    const r = await peiTrial(1, s, s % 2 === 0);
    assert.deepEqual(r.missing, [], `ensaio ${s}`); assert.equal(r.doubleApplied, 0); assert.equal(r.falseConflicts, 0, `ensaio ${s}`);
  }
});

test('PEI sem memória de opId: o teste detecta conflitos falsos (controle de sensibilidade)', async () => {
  let falseTotal = 0;
  for (let s = 1; s <= 20; s++) { const r = await peiTrial(0, s, false); assert.equal(r.doubleApplied, 0); falseTotal += r.falseConflicts; }
  assert.ok(falseTotal > 0, 'nenhum conflito falso em 20 ensaios sem memória: o teste não seria capaz de detectá-los');
});

test('PEI com coleta por marca d\'água (cliente envia wm): 20 ensaios sem perda, sem aplicação dupla, sem conflito falso, com memória coletada', async () => {
  let collected = 0;
  for (let s = 1; s <= 20; s++) {
    const r = await peiTrial(1, s, s % 2 === 0, true);
    assert.deepEqual(r.missing, [], `ensaio ${s}`); assert.equal(r.doubleApplied, 0); assert.equal(r.falseConflicts, 0, `ensaio ${s}`);
    collected += r.collected;
  }
  assert.ok(collected > 0, 'nenhuma entrada coletada: o cliente não está enviando a marca');
});

test('unitOf agrupa os campos por meta', () => { assert.equal(unitOf('m2_criterio', 'meta'), 'm2'); assert.equal(unitOf('m2_criterio', 'field'), 'm2_criterio'); });

test('outbox: dois drenadores concorrentes terminam sem girar quando tudo está em voo no outro', { timeout: 30000 }, async () => {
  await withServers('server.js', [`--db=${TMP}/ev6.db`, '--mode=dedup'], { delayMin: 200, delayMax: 300 }, 12, async (pp, sp) => {
    const db = nodeSqlite(`${TMP}/cli6.db`);
    const ob = new Outbox(db, nodeHttp('127.0.0.1', pp), { device: 'tablet-01', batch: 50, timeoutMs: 2000, sleep, rand: mulberry32(2), now: Date.now, uuid: crypto.randomUUID });
    for (let i = 0; i < 40; i++) ob.record('atividade_concluida', { i });   // um lote só: o segundo drenador encontra tudo em voo
    let ticks = 0; const t = setInterval(() => ticks++, 10);               // só avança se o laço de eventos não estiver preso
    await Promise.all([ob.drain(), ob.drain()]);
    clearInterval(t);
    assert.equal(ob.pending(), 0);
    assert.ok(ticks > 5, `laço de eventos bloqueado (ticks=${ticks})`);
    const st = await nodeHttp('127.0.0.1', sp).get<{ rows: number; distinct: number }>('/stats', 1000);
    assert.equal(st.rows, 40); assert.equal(st.distinct, 40);
    db.close();
  });
});
