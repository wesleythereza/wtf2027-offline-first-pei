'use strict';
// E3: sonda passiva de conectividade. Roda num aparelho deixado na escola (Raspberry Pi, ou Android com Termux)
// e faz uma requisição HTTP a cada --interval segundos ao --url. Sem servidor próprio, use o endereço de verificação
// de conectividade do Android: http://connectivitycheck.gstatic.com/generate_204 (responde 204). Grava uma linha CSV por tentativa: horário (ms), sucesso, RTT (ms), status HTTP, erro.
// Não coleta dados pessoais: só registra se a rede respondeu e em quanto tempo.
// Uso: node probe.js --url=http://SERVIDOR:PORTA/ids --interval=30 --out=sonda-escola-A.csv [--timeout=10]
const http = require('http'), https = require('https'), fs = require('fs');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
if (!args.url || !args.out) { console.error('uso: node probe.js --url=... --out=arquivo.csv [--interval=30] [--timeout=10]'); process.exit(1); }
const INTERVAL = +(args.interval || 30) * 1000, TIMEOUT = +(args.timeout || 10) * 1000;
if (!fs.existsSync(args.out)) fs.writeFileSync(args.out, 'ts_ms,ok,rtt_ms,status,error\n');
function probe() {
  const t0 = Date.now(); const lib = args.url.startsWith('https') ? https : http;
  let done = false; const finish = (ok, status, err) => { if (done) return; done = true;
    fs.appendFileSync(args.out, `${t0},${ok ? 1 : 0},${ok ? Date.now() - t0 : ''},${status || ''},${(err || '').replace(/[,\n]/g, ' ')}\n`); };
  const rq = lib.get(args.url, { agent: false }, rs => { rs.resume(); rs.on('end', () => { const ok = rs.statusCode >= 200 && rs.statusCode < 300; finish(ok, rs.statusCode, ok ? '' : 'status'); }); });
  rq.setTimeout(TIMEOUT, () => { rq.destroy(new Error('timeout')); });
  rq.on('error', e => finish(false, null, e.message));
}
probe(); setInterval(probe, INTERVAL);
