'use strict';
// E4: roda na placa Linux cuja alimentação é cortada. Grava eventos no SQLite (WAL, synchronous=FULL), um por
// transação, e só depois de cada COMMIT retornar envia o número de sequência ao monitor por UDP.
// O monitor guarda o maior número confirmado; depois do corte, check.js verifica se todos estão no banco.
// Uso: node writer.js --db=/home/pi/e4.db --monitor=IP:PORTA
const { DatabaseSync } = require('node:sqlite');
const dgram = require('dgram');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const [mhost, mport] = args.monitor.split(':');
const db = new DatabaseSync(args.db);
db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; CREATE TABLE IF NOT EXISTS ev(seq INTEGER PRIMARY KEY, body TEXT NOT NULL);');
const ins = db.prepare('INSERT INTO ev(seq, body) VALUES(?, ?)');
let seq = (db.prepare('SELECT MAX(seq) m FROM ev').get().m ?? -1) + 1;
const sock = dgram.createSocket('udp4');
const body = 'x'.repeat(200);
(function loop() {
  db.exec('BEGIN'); ins.run(seq, body); db.exec('COMMIT');   // COMMIT retornou: o SQLite declarou a gravação durável
  sock.send(Buffer.from(String(seq)), +mport, mhost);
  seq++;
  setImmediate(loop);
})();
