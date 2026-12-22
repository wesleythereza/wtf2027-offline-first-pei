'use strict';
// E2: roda os cenários no aparelho Android e grava registros no formato de bench/raw.jsonl.
// Roda no computador de quem faz o campo, com o aparelho ligado por USB (adb) e na mesma rede.
// Sobe bench/server.js e bench/proxy.js (injeção de falhas) em 0.0.0.0 e um coletor de resultados.
//
// Uso: node field/android_harness.js --host=IP_DO_COMPUTADOR --scenarios=S2,S3,S4,S5K --reps=10 --out=field/runs/<id>/raw.jsonl
//   --serial=XXXX   (opcional) número de série do aparelho no adb, quando houver mais de um
// Diferença declarada em relação à bancada: S5K encerra o app com `am force-stop` em instantes aleatórios
// durante a drenagem (equivale ao S5R, encerramento aleatório); os pontos P1–P3 do S5P não são controláveis de fora.
const { spawn, execFileSync } = require('child_process');
const http = require('http');
const fs = require('fs');
const path = require('path');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const BENCH = path.resolve(__dirname, '..', 'bench');
const PKG = 'br.unemat.iris.offlinefirst.avaliacao';
const HOST = args.host; if (!HOST) { console.error('informe --host=IP do computador na rede do aparelho'); process.exit(1); }
const OUT = args.out; if (!OUT) { console.error('informe --out=arquivo.jsonl'); process.exit(1); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
const REPS_ARG = String(args.reps || 10);
const REPS_OF = sc => { if (/^\d+$/.test(REPS_ARG)) return +REPS_ARG; const m = Object.fromEntries(REPS_ARG.split(',').map(x => x.split(':'))); return +(m[sc] || args['reps-default'] || 10); };
const SCEN = (args.scenarios || 'S2,S3,S4,S5D').split(',');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const adb = (...a) => execFileSync('adb', [...(args.serial ? ['-s', args.serial] : []), ...a], { encoding: 'utf8' });
const exited = p => (p.exitCode !== null || p.signalCode !== null) ? Promise.resolve() : new Promise(r => p.once('exit', r));

function start(script, argv) { return new Promise(res => { const p = spawn('node', ['--no-warnings', path.join(BENCH, script), ...argv], { cwd: BENCH, stdio: ['ignore', 'pipe', 'inherit'] }); p.stdout.once('data', () => res(p)); }); }
function call(port, p, body) {
  return new Promise(res => { const d = body ? Buffer.from(JSON.stringify(body)) : null;
    const rq = http.request({ host: '127.0.0.1', port, path: p, method: d ? 'POST' : 'GET', agent: false, headers: d ? { 'content-length': d.length } : {} }, rs => {
      const c = []; rs.on('data', x => c.push(x)); rs.on('end', () => { try { res(JSON.parse(Buffer.concat(c))); } catch { res(null); } }); });
    rq.on('error', () => res(null)); rq.end(d || undefined); });
}
// coletor: recebe o JSON do app e resolve a promessa do runId correspondente
const waiting = new Map();
const COLLECTOR_PORT = +(args.collector || 13100);
http.createServer((req, res) => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => {
  try { const r = JSON.parse(Buffer.concat(c)); const w = waiting.get(r.runId); if (w) { waiting.delete(r.runId); w(r); } res.end('{}'); } catch { res.writeHead(400); res.end(); } }); })
  .listen(COLLECTOR_PORT, '0.0.0.0');
let INFO = '';   // progresso mostrado no app (versões antigas do app ignoram este parâmetro)
function command(q, timeoutMs = 600000) {
  if (INFO) q = { ...q, info: INFO };
  const runId = `${q.scenario}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
  const url = 'offlinefirst://run?' + Object.entries({ ...q, runId, collector: `http://${HOST}:${COLLECTOR_PORT}` }).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
  const p = new Promise((res, rej) => { waiting.set(runId, res); setTimeout(() => { if (waiting.delete(runId)) rej(new Error('tempo esgotado: ' + runId)); }, timeoutMs); });
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', `'${url}'`, PKG);
  // pausa depois do resultado: a versão do app sem fila descarta um comando que chega antes de ela terminar o anterior
  return p.then(async r => { await sleep(1500); return r; });
}
const forceStop = () => adb('shell', 'am', 'force-stop', PKG);

const FAULTS = {
  S2: { offline: true, hold: 10000, faults: {} , n: [10, 100, 1000], q: n => ({ scenario: 'burst', n, batch: 50 }) },
  S3: { cycles: { up: [1000, 3000], down: [1000, 4000] }, faults: { reqDrop: 0.05 }, n: [300], q: n => ({ scenario: 'steady', n, rate: 20, batch: 50 }) },
  S4: { faults: { respDrop: 0.3, reqDrop: 0.05, delayMin: 0, delayMax: 300 }, n: [500], q: n => ({ scenario: 'steady', n, rate: 0, batch: 50 }) },
  // S5K (rodada r2): os encerramentos caem 150–600 ms depois do comando, isto é, durante a GRAVAÇÃO local
  // (1000 gravações levam segundos); só o primeiro encontra o processo vivo. Mantido como S5W (morte durante a gravação).
  S5K: { kills: 3, faults: { respDrop: 0.1, delayMin: 0, delayMax: 100 }, n: [1000], q: n => ({ scenario: 'burst', n, batch: 50 }) },
  S5W: { kills: 1, faults: { respDrop: 0.1, delayMin: 0, delayMax: 100 }, n: [1000], q: n => ({ scenario: 'burst', n, batch: 50 }) },
  // S5D: morte durante a DRENAGEM, como o S5R da bancada. Grava offline, religa a rede e encerra o app assim que o servidor
  // começa a receber; depois relança com `resume` e repete. Cada encerramento encontra o processo vivo e drenando.
  S5D: { kills: 3, drainKill: true, faults: { respDrop: 0.1, delayMin: 0, delayMax: 100 }, n: [1000], q: n => ({ scenario: 'burst', n, batch: 20 }) },
};
const alive = () => { try { return adb('shell', 'pidof', PKG).trim().length > 0; } catch { return false; } };
async function waitDrainStarted(sp, base, timeoutMs = 20000) {   // espera o servidor receber algo novo (drenagem em curso)
  const t = Date.now(); for (;;) { const st = await call(sp, '/stats'); if (st && st.distinct > base) return st.distinct; if (Date.now() - t > timeoutMs) return null; await sleep(50); }
}

async function trial(scen, n, rep, ports) {
  const F = FAULTS[scen]; const { sp, ap } = ports;
  await call(ap, '/', { down: !!F.offline, reqDrop: 0, respDrop: 0, delayMin: 0, delayMax: 0, ...(F.offline ? {} : F.faults) });
  forceStop(); await sleep(500);
  await command({ scenario: 'reset', server: `http://${HOST}:${ports.pp}` }, 60000);
  const before = await call(sp, '/stats');
  // Correção de 22/12/2026 (parecer da v7, A1): o laço de ciclos só existe nos cenários com ciclos (S3). Antes, ele enviava
  // { down: false } no início de TODO ensaio, o que religava a rede no S2 (que começa offline) e podia anular a queda do S5D.
  let cyc = !!F.cycles; const cycLoop = !F.cycles ? Promise.resolve() : (async () => { const r = (a, b) => a + Math.random() * (b - a);
    while (cyc) { await call(ap, '/', { down: false }); await sleep(r(...F.cycles.up)); if (!cyc) break; await call(ap, '/', { down: true }); await sleep(r(...F.cycles.down)); }
    await call(ap, '/', { down: false }); })();
  // estado da queda no instante de religar a rede: requisições recusadas pelo proxy e registros já entregues
  const outageSnapshot = async () => { const px = await call(ap, '/'); const st = await call(sp, '/stats');
    return { t: Date.now(), proxyDown: px ? px.down : null, reqDown: px && px.injected ? px.injected.reqDown : null, distinct: st.distinct - before.distinct }; };
  let outage = null;
  const q = { ...F.q(n), server: `http://${HOST}:${ports.pp}` };
  let result; let restoredAt = null; let kills = 0; const killAt = []; const killAlive = []; const killLog = []; let reconnect = null;
  if (F.offline) {
    const p = command(q); await sleep(F.hold); outage = await outageSnapshot();
    await call(ap, '/', { down: false, ...F.faults }); restoredAt = Date.now();
    const fd = await waitDrainStarted(sp, before.distinct); outage.firstDeliveryAfterMs = fd === null ? null : Date.now() - restoredAt;
    result = await p;
  } else if (F.drainKill) {
    await call(ap, '/', { down: true });                       // grava offline
    command(q).catch(() => {});
    await sleep(+(args['record-wait'] || 30000));               // tempo para terminar as gravações locais
    // linha de base ANTES de religar a rede (correção pedida no parecer: antes, a base era lida depois da reconexão,
    // e uma drenagem rápida podia terminar antes da leitura)
    const base0 = await call(sp, '/stats'); reconnect = { t: Date.now(), distinct: base0.distinct - before.distinct, recordsIn: base0.recordsIn - before.recordsIn };
    outage = await outageSnapshot();
    await call(ap, '/', { down: false, ...F.faults });
    for (let k = 0; k < F.kills; k++) {
      const t0 = Date.now();
      if (k > 0) command({ scenario: 'resume', server: q.server }).catch(() => {});
      const cur = k === 0 ? base0 : await call(sp, '/stats'); const started = await waitDrainStarted(sp, cur.distinct);
      // registro de cada tentativa: alvo atingido, ou motivo de não disparar
      if (k === 0) outage.firstDeliveryAfterMs = started === null ? null : Date.now() - reconnect.t;
      if (started === null) { const st = await call(sp, '/stats'); killLog.push({ k, status: 'not-fired', reason: 'no-new-distinct-in-window', windowMs: 20000, tStart: t0, distinctNow: st.distinct - before.distinct, alive: alive() }); killAt.push(null); killAlive.push(false); continue; }
      await sleep(50 + Math.random() * 250);
      const at = await call(sp, '/stats'); const al = alive();
      killAt.push(at.distinct - before.distinct); killAlive.push(al);
      forceStop(); kills++;
      killLog.push({ k, status: al ? 'killed-alive' : 'killed-not-running', tStart: t0, tKill: Date.now(), distinctAtKill: at.distinct - before.distinct, recordsInAtKill: at.recordsIn - before.recordsIn });
      await sleep(500);
    }
    result = await command({ scenario: 'resume', server: q.server });
  } else if (F.kills) {
    command(q).catch(() => {});
    for (let k = 0; k < F.kills; k++) { await sleep(150 + Math.random() * 450);
      const at = await call(sp, '/stats'); killAt.push(at ? at.distinct - before.distinct : null);   // registros já no servidor no instante do encerramento
      killAlive.push(alive()); forceStop(); kills++; await sleep(300); }
    result = await command({ scenario: 'resume', server: q.server });
    result.started = result.started;   // a verdade de referência vem do banco do app, que sobrevive ao encerramento
  } else result = await command(q);
  const doneAt = Date.now(); cyc = false; await cycLoop;
  const st = await call(sp, '/stats'); const ids = new Set(await call(sp, '/ids'));
  const px = await call(ap, '/');   // GET na porta administrativa: configuração e contadores de falhas injetadas
  const lost = result.gtIds.filter(id => !ids.has(id)).length;
  const rec = { status: 'completed', scenario: scen, variant: 'queue-proposed', platform: 'android', n, rep, model: result.model, manufacturer: result.manufacturer, os: result.os,
    started: result.started, lost, duplicates: (st.rows - st.distinct) - (before.rows - before.distinct), outOfOrder: st.outOfOrder - before.outOfOrder,
    pendingAtEnd: result.pendingAtEnd, kills, latP50: result.latP50, latP95: result.latP95, latP99: result.latP99, latN: result.latN,
    drainMs: result.drainMs, drainAfterRestoreMs: restoredAt ? doneAt - restoredAt : null, faults: F.faults,
    // controle positivo: registros que chegaram ao servidor mais de uma vez e foram absorvidos pela deduplicação
    // (sem a chave UNIQUE, cada um deles seria uma duplicata)
    requests: st.requests - before.requests, recordsIn: st.recordsIn - before.recordsIn,
    redelivered: (st.recordsIn - before.recordsIn) - (st.distinct - before.distinct),
    injected: px && px.injected ? px.injected : null, killAt, killAlive, killLog, reconnect, outage,
    // ensaio com queda só vale como teste de queda se o proxy recusou requisições durante ela e nada foi entregue antes de religar
    outageValid: outage ? (outage.proxyDown === true && outage.reqDown > 0 && outage.distinct === 0) : null,
    // efetivo = encerramento de fato disparado (killAt não nulo) com o processo vivo (corrigido: antes contava só killAlive)
    effectiveKills: killAt.filter((a, i) => a !== null && killAlive[i]).length };
  fs.appendFileSync(OUT, JSON.stringify(rec) + '\n');
  if (rec.outageValid === false) console.error(`ATENÇÃO: ${scen} rep=${rep} sem queda efetiva (recusadas=${outage.reqDown}, entregues antes de religar=${outage.distinct})`);
  console.error(`${scen} n=${n} rep=${rep} gravados=${rec.started} perdidos=${lost} duplicatas=${rec.duplicates} reentregues=${rec.redelivered} p95=${rec.latP95 == null ? "-" : rec.latP95.toFixed(2) + "ms"}` + (killAt.length ? ` mortes_em=${killAt.join('/')} vivas=${killAlive.filter(Boolean).length}/${killAlive.length}` : ''));
}

(async () => {
  console.error('aparelho:', adb('shell', 'getprop', 'ro.product.model').trim());
  const total = SCEN.reduce((a, sc) => a + FAULTS[sc].n.length * REPS_OF(sc), 0); const t0 = Date.now(); let done = 0;
  const mmss = ms => { const s = Math.round(ms / 1000); const h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + 'h' : '') + String(m).padStart(2, '0') + 'min' + String(x).padStart(2, '0') + 's'; };
  for (const scen of SCEN) for (const n of FAULTS[scen].n) for (let rep = 0, REPS = REPS_OF(scen); rep < REPS; rep++) {
    const el = Date.now() - t0; const eta = done ? el / done * (total - done) : null;
    INFO = `Ensaio ${done + 1}/${total} · ${scen} n=${n} rep ${rep + 1}/${REPS} · decorrido ${mmss(el)}` + (eta !== null ? ` · faltam ~${mmss(eta)}` : '');
    console.error(INFO);
    const base = 14000 + Math.floor(Math.random() * 1000) * 3, ports = { sp: base, pp: base + 1, ap: base + 2 };
    const db = path.join(BENCH, 'tmp', `android-${scen}-${n}-${rep}-${Date.now()}.db`); fs.mkdirSync(path.dirname(db), { recursive: true });
    const server = await start('server.js', [`--port=${ports.sp}`, `--db=${db}`, '--mode=dedup']);
    const proxy = await start('proxy.js', [`--port=${ports.pp}`, `--target=${ports.sp}`, `--admin=${ports.ap}`, `--seed=${rep + 1}`]);
    try { await trial(scen, n, rep, ports); }
    catch (e) { console.error('ensaio falhou:', e.message); fs.appendFileSync(OUT, JSON.stringify({ scenario: scen, n, rep, status: 'failed', reason: String(e.message), t: Date.now() }) + '\n'); }
    server.kill(); proxy.kill(); await Promise.all([exited(server), exited(proxy)]); done++;
  }
  console.error(`concluído: ${done} ensaios em ${mmss(Date.now() - t0)}`);
  process.exit(0);
})();
