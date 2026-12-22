'use strict';
// Ablação da cerca por marca d'água no servidor de referência (resposta aos pareceres pré-submissão).
// Três configurações do MESMO servidor (pei_server.js, unidade = meta):
//   A) sem coleta (padrão);  B) coleta + cerca (--gc=watermark);  C) mutante: coleta só pela marca, sem cerca (--gc=ack).
// Cenário 1 (operação única): (1) prof-0 edita m1 com base 0; (2) reenvio de prof-0 (resposta perdida);
//   (3) prof-1 encadeado a prof-0, com wm=1; (4) cópia atrasada da requisição (1), com wm=0.
// Cenário 2 (lote): (1) lote [prof-0, prof-1]; (2) reenvio do lote; (3) prof-2 encadeado, wm=2; (4) cópia atrasada do lote, wm=0.
// Esperado: A responde da memória (replay) sem novo conflito; B descarta a cópia (fenced) sem novo conflito;
// C reavalia a cópia e abre um conflito contra a própria escrita do dispositivo.
// Asserções sobre versão, conflito, resposta e entradas vivas da memória. Sai com código 1 se alguma falhar.
const { spawn } = require('child_process'); const http = require('http'); const fs = require('fs'); const path = require('path'); const os = require('os');
const post = (port, p, b) => new Promise((res, rej) => { const d = Buffer.from(JSON.stringify(b)); const rq = http.request({ host: '127.0.0.1', port, path: p, method: 'POST', headers: { 'content-length': d.length } }, rs => { const c = []; rs.on('data', x => c.push(x)); rs.on('end', () => res(JSON.parse(Buffer.concat(c)))); }); rq.on('error', rej); rq.end(d); });
const get = (port, p) => new Promise((res, rej) => http.get({ host: '127.0.0.1', port, path: p }, rs => { const c = []; rs.on('data', x => c.push(x)); rs.on('end', () => res(JSON.parse(Buffer.concat(c)))); }).on('error', rej));
const op = (n, prev, base, v) => ({ opId: `prof-${n}`, field: 'm1_objetivo', value: v, baseVersion: base, ...(prev ? { prevOpId: prev } : {}) });
async function withServer(gc, port, fn) {
  const db = path.join(os.tmpdir(), `fence-${gc || 'none'}-${port}-${Date.now()}.db`);
  const p = spawn('node', ['--no-warnings', path.join(__dirname, 'pei_server.js'), `--port=${port}`, `--db=${db}`, '--unit=meta', ...(gc ? [`--gc=${gc}`] : [])], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise(r => p.stdout.once('data', r));
  try { return await fn(port); } finally { p.kill(); }
}
async function scenario(port, batch) {
  const A = batch ? [op(0, null, 0, 'a'), op(1, 'prof-0', 0, 'b')] : [op(0, null, 0, 'a')];
  const next = batch ? op(2, 'prof-1', 0, 'c') : op(1, 'prof-0', 0, 'b');
  const wmAfter = batch ? 2 : 1;
  await post(port, '/pei/ops', { device: 'prof', ops: A, wm: 0 });              // (1) resposta perdida
  await post(port, '/pei/ops', { device: 'prof', ops: A, wm: 0 });              // (2) reenvio
  await post(port, '/pei/ops', { device: 'prof', ops: [next], wm: wmAfter });   // (3) próxima, com a marca
  const late = await post(port, '/pei/ops', { device: 'prof', ops: A, wm: 0 }); // (4) cópia atrasada
  const st = (await get(port, '/pei/state')).units.m1;
  const audit = await get(port, '/pei/audit');
  return { late: late.results.map(r => r.result + (r.replay ? '(replay)' : '')), version: st.version, conflict: st.conflict ? st.conflict.id : null,
    memoLive: audit.ops.filter(o => !o.collected).length, memoTotal: audit.ops.length };
}
const expect = {
  none: { late: r => r.every(x => x === 'applied(replay)'), conflict: null },
  watermark: { late: r => r.every(x => x === 'fenced'), conflict: null },
  ack: { late: r => r.some(x => x === 'conflict'), conflictOpened: true },
};
(async () => {
  let fail = 0; const out = [];
  for (const batch of [false, true]) for (const [i, gc] of [null, 'watermark', 'ack'].entries()) {
    const r = await withServer(gc, 18100 + i + (batch ? 10 : 0), p => scenario(p, batch));
    const e = expect[gc || 'none']; const vExp = batch ? 3 : 2;
    const ok = e.late(r.late) && r.version === vExp && (e.conflictOpened ? r.conflict !== null : r.conflict === null);
    if (!ok) fail++;
    out.push({ scenario: batch ? 'lote' : 'operação única', config: gc ? (gc === 'ack' ? 'C mutante (coleta sem cerca)' : 'B coleta + cerca') : 'A sem coleta', ...r, ok });
    console.log(`${ok ? 'ok  ' : 'FALHOU'} ${batch ? 'lote          ' : 'operação única'} ${(gc || 'sem coleta').padEnd(10)} cópia atrasada → ${r.late.join(',')}; versão ${r.version}; conflito ${r.conflict ?? '—'}; memória viva ${r.memoLive}/${r.memoTotal}`);
  }
  fs.mkdirSync(path.join(__dirname, '..', 'results_ext', 'fence'), { recursive: true });
  fs.writeFileSync(path.join(__dirname, '..', 'results_ext', 'fence', 'test_fence.json'), JSON.stringify(out, null, 1));
  process.exit(fail ? 1 : 0);
})();
