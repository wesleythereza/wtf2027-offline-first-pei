'use strict';
// E1 / S7-MV: o mesmo protocolo de ensaio de pei_harness.js (dois dispositivos offline, sincronização concorrente
// sob perda de respostas, revisor atuando durante a chegada, propagação e convergência), com a política MV-M.
// As edições da fase offline usam a mesma semente que a configuração VER-M com memória (idem=1, unit=meta) de S7,
// para que a carga seja pareada. Não há memória de operações: o reenvio é idempotente pela junção.
// Uso: TRIALS=200 node pei_harness_mv.js <saida.jsonl>
// v7 (22/12/2026): critério de estado final (além do de recebimento) e THIRD=untouched|one|both, como em pei_harness.js:
// com o revisor parado, um editor ('coord') puxa o estado com irmãos e faz uma escrita ordinária em cada meta em conflito.
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const R = require('./reconcile');
const REG = process.env.REG === 'field' ? 'field' : 'meta';   // v8: REG=field usa o registrador por campo (controle)
const MV = require(REG === 'field' ? './mvreg_field' : './mvreg');
const { mulberry32, hashSeed } = require('./rng');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const THIRD = process.env.THIRD || '';
const OUT = process.argv[2]; if (!OUT) { console.error('uso: node pei_harness_mv.js <saida.jsonl>'); process.exit(1); }
const TRIALS = +(process.env.TRIALS || 200);
const DROPS = (process.env.DROPS || '0,0.3').split(',').map(Number);
const PORT0 = +(process.env.PORT_BASE || 7000); let portBase = PORT0 + (process.env.PORT_BASE ? 0 : Math.floor(Math.random() * 500));
fs.mkdirSync('tmp', { recursive: true });
const exited = p => (p.exitCode !== null || p.signalCode !== null) ? Promise.resolve() : new Promise(r => p.once('exit', r));
function start(script, argv) { return new Promise(res => { const p = spawn('node', ['--no-warnings', script, ...argv], { stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.once('data', () => res(p)); }); }
function call(port, p, body, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const data = body ? Buffer.from(JSON.stringify(body)) : null;
    const rq = http.request({ host: '127.0.0.1', port, path: p, method: body ? 'POST' : 'GET', agent: false,
      headers: data ? { 'content-type': 'application/json', 'content-length': data.length } : {} }, rs => {
      const c = []; rs.on('data', d => c.push(d)); rs.on('end', () => { try { resolve({ status: rs.statusCode, body: JSON.parse(Buffer.concat(c)) }); } catch (e) { reject(e); } });
      rs.on('error', reject);
    });
    rq.setTimeout(timeout, () => rq.destroy(new Error('timeout'))); rq.on('error', reject); rq.end(data || undefined);
  });
}
const admin = (port, cfg) => call(port, '/', cfg).catch(() => null);

class Device {
  constructor(name, port, rand) { Object.assign(this, { name, port, rand, replica: null, touched: new Set(), finals: {}, sends: 0, messages: 0, bytes: 0 }); }
  async retry(fn) { let b = 50; for (;;) { try { return await fn(); } catch { await sleep(this.rand() * b); b = Math.min(2 * b, 800); } } }
  async pull() { const r = await this.retry(() => call(this.port, '/pei/mv/state')); this.replica = r.body.state; this.touched = new Set(); return r.body.state; }
  edit(field, value) { MV.write(this.replica, this.name, field, value); this.touched.add(R.metaOf(field)); this.finals[field] = value; }
  async sync() {
    if (!this.touched.size) return;
    const keys = [...this.touched].flatMap(m => MV.keysOf(m));
    const state = Object.fromEntries(keys.map(k => [k, this.replica[k]]));
    this.messages++; this.bytes += JSON.stringify(keys.map(k => this.replica[k].map(s => Object.entries(s.vv)))).length;
    const r = await this.retry(async () => { this.sends++; const x = await call(this.port, '/pei/mv/sync', { device: this.name, state }); if (x.status !== 200) throw new Error(); return x; });
    this.touched = new Set();
    return r.body.state;
  }
}

async function runTrial(drop, t) {
  const seed = hashSeed(`S7|1|meta|${drop}|${t}`); const rand = mulberry32(seed);   // mesma semente de VER-M (idem=1)
  if (portBase > PORT0 + 6000) portBase = PORT0;
  const sp = portBase++, pp = portBase++, ap = portBase++; const dbf = `tmp/peimv-${seed}-${Date.now()}.db`;
  const server = await start('pei_server_mv.js', [`--port=${sp}`, `--db=${dbf}`, `--reg=${REG}`]);
  const proxy = await start('proxy.js', [`--port=${pp}`, `--target=${sp}`, `--admin=${ap}`, `--seed=${seed}`]);
  await admin(ap, { reqDrop: 0.05, respDrop: drop, delayMin: 0, delayMax: 30 });
  const devs = ['prof', 'terap'].map(n => new Device(n, pp, mulberry32(hashSeed(n + seed))));
  for (const d of devs) await d.pull();
  for (const d of devs) { const k = 1 + Math.floor(rand() * 4); for (let i = 0; i < k; i++) d.edit(R.FIELDS[Math.floor(rand() * R.FIELDS.length)], `${d.name}-${i}-${Math.floor(rand() * 1e6)}`); }
  const round1 = Object.fromEntries(devs.map(d => [d.name, { ...d.finals }]));
  let syncing = true; const rev = { attempts: 0, sends: 0, stillOpen: 0 }; let revReplica = MV.newState();
  // valores que o revisor viu ao decidir, por campo: em qualquer tentativa (seen) e em resoluções que chegaram ao servidor (seenAcc)
  let reviewerGo = !THIRD; const seen = {}, seenAcc = {}; const add = (o, f, v) => (o[f] = o[f] || new Set()).add(v);
  const reviewer = (async () => {
    while (!reviewerGo) await sleep(10);
    for (;;) {
      let s; try { s = (await call(pp, '/pei/mv/state')).body.state; } catch { await sleep(20); continue; }
      const open = MV.METAS.filter(m => MV.inConflict(s, m));
      if (!open.length && !syncing) break;
      for (const m of open) {
        await sleep(rand() * 40);
        const decision = {}; const viewed = [];
        for (const f of MV.fieldsOf(m)) { const vals = MV.valuesOf(s, f); decision[f] = vals[0];
          for (const v of vals) { if (v !== 'v0') decision[f] = v; viewed.push([f, v]); add(seen, f, v); } }   // última alternativa por campo
        revReplica = MV.join(revReplica, s); MV.resolveMeta(revReplica, m, s, decision, 'revisor');
        const msg = { device: 'revisor', state: Object.fromEntries(MV.keysOf(m).map(k => [k, revReplica[k]])) };
        rev.attempts++;
        for (let tries = 0; tries < 20; tries++) {
          try { rev.sends++; const r = await call(pp, '/pei/mv/sync', msg); if (MV.inConflict(r.body.state, m)) rev.stillOpen++; for (const [f, v] of viewed) add(seenAcc, f, v); break; } catch { await sleep(20); }
        }
      }
      await sleep(20 + rand() * 40);
    }
  })();
  await Promise.all(devs.map(d => d.sync()));
  const finals = {}; for (const d of devs) for (const [f, v] of Object.entries(d.finals)) finals[d.name + '|' + f] = v;
  let thirdMetas = 0, thirdEdits = 0, coord = null; const coordField = {}; let thirdOpenAfter = 0;
  if (THIRD) {
    coord = new Device('coord', pp, mulberry32(hashSeed('coord' + seed))); const st = await coord.pull();
    for (const meta of MV.METAS) {
      if (!MV.inConflict(st, meta)) continue;
      thirdMetas++;
      const by = f => devs.filter(d => f in d.finals).length;
      const want = { untouched: 0, one: 1, both: 2 }[THIRD];
      const f = MV.fieldsOf(meta).find(x => by(x) === want); if (!f) continue;
      const v = `coord-${meta}`; coord.edit(f, v); finals['coord|' + f] = v; thirdEdits++; coordField[meta] = f;
    }
    const after = await coord.sync();
    // v9 (parecer da v8, M1): metas editadas pelo terceiro profissional que continuaram em revisão depois da edição
    if (after) thirdOpenAfter = Object.keys(coordField).filter(m => MV.inConflict(after, m)).length;
  }
  reviewerGo = true; syncing = false; await reviewer;
  // critério de estado final (antes da propagação): o valor está num irmão do estado do servidor ou entre o que o revisor viu
  const midState = (await call(sp, '/pei/mv/state')).body.state;
  // classificação (v8): no estado (valor atual ou irmão aberto); visto pelo revisor numa resolução que chegou; visto só em
  // tentativa sem resposta; perdido. Perdas no campo que o terceiro profissional reescreveu (alvo) e nos outros (colaterais).
  let finalLost = 0, finalLostCoord = 0, keptState = 0, keptSeenAcc = 0, keptSeenAttempt = 0, lostTarget = 0, lostCollateral = 0;
  for (const [k, v] of Object.entries(finals)) { const f = k.split('|')[1];
    if (MV.preserved(midState, f, v)) keptState++;
    else if (seenAcc[f]?.has(v)) keptSeenAcc++;
    else if (seen[f]?.has(v)) keptSeenAttempt++;
    else { finalLost++; if (k.startsWith('coord|')) finalLostCoord++;
      const cf = coordField[R.metaOf(f)]; if (cf === f) lostTarget++; else if (cf) lostCollateral++; } }
  const auditMid = (await call(sp, '/pei/mv/audit')).body;
  const conflictMetas = [...new Set(auditMid.episodes.map(e => R.metaOf(e.meta)))];   // episódios por meta ou por campo (REG=field)
  let propTried = 0, propApplied = 0;
  for (const d of devs) {
    await d.pull();
    const meta = conflictMetas.length ? conflictMetas[Math.floor(rand() * conflictMetas.length)] : 'm1';
    const field = MV.fieldsOf(meta)[0]; const v = `${d.name}-prop`;
    d.edit(field, v); const st = await d.sync(); propTried++;
    if (!MV.inConflict(st, meta) && MV.valueOf(st, field) === v) propApplied++;
  }
  const serverState = (await call(sp, '/pei/mv/state')).body.state;
  let converged = 0; for (const d of devs) { await d.pull(); if (JSON.stringify(d.replica) === JSON.stringify(serverState)) converged++; }
  const a = (await call(sp, '/pei/mv/audit')).body;
  server.kill(); proxy.kill(); await Promise.all([exited(server), exited(proxy)]);
  for (const f of fs.readdirSync('tmp')) if (f.startsWith(path.basename(dbf))) fs.rmSync('tmp/' + f, { force: true });
  // invariantes
  const recv = a.received.map(x => ({ ...x, s: JSON.parse(x.sibling) }));
  let lostEdits = 0, finalsTotal = 0;   // critério antigo (v7): valores de d.finals DEPOIS da propagação, sem o terceiro profissional
  for (const d of devs) for (const [f, v] of Object.entries(d.finals)) { finalsTotal++; if (!recv.some(x => x.device === d.name && MV.sibValue(x.meta, x.s, f) === v)) lostEdits++; }
  // v8 (parecer da v7, G-A): recebimento sobre o mesmo retrato do critério de estado final (fase offline e terceiro passo)
  let recvLost = 0; for (const [k, v] of Object.entries(finals)) { const [dev, f] = k.split('|'); if (!recv.some(x => x.device === dev && MV.sibValue(x.meta, x.s, f) === v)) recvLost++; }
  const dots = {}; let dotClash = 0;
  for (const x of recv) { const k = x.meta + '|' + MV.vvKey(x.s.vv); const val = JSON.stringify(x.s.value); if (dots[k] && dots[k] !== val) dotClash++; dots[k] = val; }
  const episodes = a.episodes.map(e => JSON.parse(e.siblings));
  const falseConflicts = episodes.filter(sibs => new Set(sibs.map(s => s.by).filter(b => b !== 'revisor' && b !== 'inicial')).size <= 1).length;
  // v9 (parecer da v8, M4): conflito falso por META (entrada da meta em revisão em que só um dispositivo escreveu os irmãos)
  const metaEps = (a.metaEpisodes || []).map(e => JSON.parse(e.siblings));
  const devAuthors = sibs => new Set(sibs.map(s => s.by).filter(b => b !== 'revisor' && b !== 'inicial')).size;
  const metaFalseConflicts = metaEps.filter(sibs => devAuthors(sibs) <= 1).length;
  const editRetx = [...devs, ...(coord ? [coord] : [])].reduce((s, d) => s + d.sends - d.messages, 0);
  return { policy: 'mv-' + REG, recvLost, keptState, keptSeenAcc, keptSeenAttempt, lostTarget, lostCollateral, coordField, respDrop: drop, trial: t, seed, finals: finalsTotal, lostEdits, dotClash, episodes: episodes.length, falseConflicts, metaEpisodes: metaEps.length, metaFalseConflicts,
    reviewAttempts: rev.attempts, resolutionsLeftOpen: rev.stillOpen, resSends: rev.sends, resRetransmissions: rev.sends - rev.attempts,
    editSends: devs.reduce((s, d) => s + d.sends, 0), editRetransmissions: editRetx, metaBytes: devs.reduce((s, d) => s + d.bytes, 0),
    propTried, propApplied, devicesConverged: converged, devices: devs.length,
    finalsAll: Object.keys(finals).length, finalLost, finalLostCoord, thirdMetas, thirdEdits, thirdOpenAfter, third: THIRD || null,
    openAtEnd: MV.METAS.filter(m => MV.inConflict(serverState, m)).length, round1 };
}
(async () => {
  if (fs.existsSync(OUT) && fs.statSync(OUT).size > 0) { console.error(`${OUT} já existe`); process.exit(1); }
  for (const drop of DROPS) {
    for (let t = 0; t < TRIALS; t++) fs.appendFileSync(OUT, JSON.stringify(await runTrial(drop, t)) + '\n');
    console.error('done respDrop', drop);
  }
})();
