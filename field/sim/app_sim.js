'use strict';
// Simulador do app de avaliação (app/src/runner.ts) em Node, para testar field/android_harness.js sem emulador.
// Usa o mesmo núcleo (core/dist) com node:sqlite e http. Recebe comandos pela porta de controle (fake_adb.js) e os
// executa em fila, como o app. Não substitui o emulador: serve para conferir a lógica do roteiro (quedas, encerramentos).
const http = require('http'); const fs = require('fs'); const path = require('path'); const crypto = require('crypto');
const core = require(path.join(__dirname, '..', '..', 'core', 'dist', 'src', 'index.js'));
const { nodeSqlite, nodeHttp } = require(path.join(__dirname, '..', '..', 'core', 'dist', 'src', 'node.js'));
const DIR = process.env.SIM_DIR; const CTRL = +process.env.SIM_CTRL;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const parse = url => { const m = url.match(/^offlinefirst:\/\/run\?(.*)$/); const q = Object.fromEntries(m[1].split('&').map(kv => kv.split('=').map(decodeURIComponent)));
  return { scenario: q.scenario, n: +(q.n || 0), rate: +(q.rate || 0), batch: +(q.batch || 50), server: q.server, collector: q.collector, runId: q.runId }; };
const hp = u => { const x = new URL(u); return nodeHttp(x.hostname, +x.port); };
async function run(cmd) {
  const db = nodeSqlite(path.join(DIR, 'avaliacao.db'));
  db.exec('CREATE TABLE IF NOT EXISTS gt(id TEXT PRIMARY KEY, seq INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS device(k TEXT PRIMARY KEY, v TEXT)');
  const dv = db.get(`SELECT v FROM device WHERE k='id'`) ?? (() => { const v = 'sim-' + crypto.randomUUID().slice(0, 8); db.run(`INSERT INTO device(k, v) VALUES('id', ?)`, [v]); return { v }; })();
  const ob = new core.Outbox(db, hp(cmd.server), { device: dv.v, batch: cmd.batch, timeoutMs: 2000, sleep, rand: Math.random, now: Date.now, uuid: crypto.randomUUID });
  const record = i => db.tx(() => { const e = ob.record('atividade_concluida', { aluno: 'A' + (i % 7) }); db.run('INSERT INTO gt(id, seq) VALUES(?,?)', [e.id, e.seq]); });
  let drainMs = null;
  if (cmd.scenario === 'reset') db.exec('DELETE FROM outbox; DELETE FROM outbox_meta; DELETE FROM gt;');
  else if (cmd.scenario === 'burst') { for (let i = 0; i < cmd.n; i++) { record(i); if (i % 50 === 0) await sleep(5); } const t0 = Date.now(); await ob.drain(); drainMs = Date.now() - t0; }
  else if (cmd.scenario === 'steady') { let g = true; const gen = (async () => { for (let i = 0; i < cmd.n; i++) { record(i); if (cmd.rate) await sleep(1000 / cmd.rate); } g = false; })();
    const t0 = Date.now(); const dr = (async () => { while (g || ob.pending() > 0) { await ob.drain(() => false); if (g) await sleep(20); } })(); await Promise.all([gen, dr]); drainMs = Date.now() - t0; }
  else if (cmd.scenario === 'resume') { const t0 = Date.now(); await ob.drain(); drainMs = Date.now() - t0; }
  const gt = db.all('SELECT id, seq FROM gt ORDER BY seq');
  const result = { runId: cmd.runId, scenario: cmd.scenario, n: cmd.n, batch: cmd.batch, device: dv.v, model: 'simulador', manufacturer: 'node', os: 'node ' + process.version,
    started: gt.length, pendingAtEnd: ob.pending(), drainMs, latP50: null, latP95: null, latP99: null, latN: 0, gtIds: gt.map(r => r.id) };
  db.close();
  const coll = hp(cmd.collector);
  for (let b = 200; ; b = Math.min(2 * b, 5000)) { try { await coll.post('/result', result, 5000); break; } catch { await sleep(b); } }
}
const queue = []; let busy = false;
async function pump() { if (busy) return; busy = true; while (queue.length) { const c = queue.shift(); try { await run(c); } catch (e) { process.stderr.write('sim: ' + e.message + '\n'); } } busy = false; }
http.createServer((req, res) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => { queue.push(parse(Buffer.concat(c).toString())); res.end('ok'); pump(); }); })
  .listen(CTRL, '127.0.0.1', () => { fs.writeFileSync(path.join(DIR, 'pid'), String(process.pid)); });
