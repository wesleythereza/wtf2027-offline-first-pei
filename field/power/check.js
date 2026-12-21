'use strict';
// E4: roda na placa logo após religar, antes do writer. Verifica a integridade do banco e informa ao monitor
// a sequência de registros presentes, para conferir que nenhum COMMIT confirmado se perdeu.
// Uso: node check.js --db=/home/pi/e4.db --monitor=IP:PORTA
const { DatabaseSync } = require('node:sqlite');
const dgram = require('dgram');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const [mhost, mport] = args.monitor.split(':');
let out;
try {
  const db = new DatabaseSync(args.db);
  const integrity = db.prepare('PRAGMA integrity_check').all().map(r => Object.values(r)[0]).join(';');
  const { n, mx, mn } = db.prepare('SELECT COUNT(*) n, MAX(seq) mx, MIN(seq) mn FROM ev').get();
  const contiguous = n === 0 || (mx - mn + 1 === n);
  out = { kind: 'check', integrity, rows: n, maxSeq: mx ?? -1, contiguous };
  db.close();
} catch (e) { out = { kind: 'check', error: String(e) }; }
const sock = dgram.createSocket('udp4');
const msg = Buffer.from(JSON.stringify(out));
let k = 0; const t = setInterval(() => { sock.send(msg, +mport, mhost); if (++k >= 5) { clearInterval(t); setTimeout(() => process.exit(0), 200); } }, 200);
