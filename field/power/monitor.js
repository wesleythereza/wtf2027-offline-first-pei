'use strict';
// E4: roda no computador. Recebe as confirmações do writer, corta e religa a placa por um relé e, a cada religamento,
// compara o relatório de check.js com o maior número confirmado antes do corte.
// O relé é acionado por comandos de shell configuráveis (relé USB, tomada inteligente, GPIO de outra placa):
//   RELAY_OFF="..." RELAY_ON="..." node monitor.js --port=15000 --cycles=100 --out=e4.jsonl [--on-ms=8000] [--boot-ms=60000]
// Critério (H6.4): integrity_check = ok, sequência contígua e maxSeq >= maior confirmado antes do corte.
const dgram = require('dgram'), fs = require('fs'), { execSync } = require('child_process');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const CYCLES = +(args.cycles || 100), ON_MS = +(args['on-ms'] || 8000), BOOT_MS = +(args['boot-ms'] || 60000);
if (!process.env.RELAY_OFF || !process.env.RELAY_ON) { console.error('defina RELAY_OFF e RELAY_ON'); process.exit(1); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
let maxConfirmed = -1, lastCheck = null, prevConfirmed = null;
const sock = dgram.createSocket('udp4');
sock.on('message', m => { const s = m.toString(); if (s.startsWith('{')) { try { lastCheck = JSON.parse(s); } catch {} } else maxConfirmed = Math.max(maxConfirmed, +s); });
sock.bind(+(args.port || 15000));
(async () => {
  for (let c = 0; c < CYCLES; c++) {
    lastCheck = null;
    execSync(process.env.RELAY_ON); const t0 = Date.now();
    while (!lastCheck && Date.now() - t0 < BOOT_MS) await sleep(200);          // a placa religou e rodou check.js
    const check = lastCheck; const confirmedBefore = prevConfirmed;   // null no primeiro religamento
    const ok = !!check && check.integrity === 'ok' && check.contiguous && (confirmedBefore === null || check.maxSeq >= confirmedBefore);
    if (c > 0) fs.appendFileSync(args.out, JSON.stringify({ cycle: c, confirmedBeforeCut: confirmedBefore, check, ok }) + '\n');
    console.error(`ciclo ${c}: confirmado antes do corte ${confirmedBefore}, presente ${check?.maxSeq}, integridade ${check?.integrity} -> ${c === 0 ? 'inicial' : ok ? 'ok' : 'FALHA'}`);
    await sleep(ON_MS + Math.random() * ON_MS);                               // o writer grava por um tempo aleatório
    prevConfirmed = maxConfirmed;
    execSync(process.env.RELAY_OFF);                                           // corte durante a gravação
    await sleep(3000);
  }
  process.exit(0);
})();
