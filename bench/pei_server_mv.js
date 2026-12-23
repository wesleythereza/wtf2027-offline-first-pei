'use strict';
// E1: serviço HTTP do PEI com registrador multivalor por meta (MV-M). O servidor só faz junção de estados;
// não há memória de operações: reenviar o mesmo estado é idempotente por construção.
const http = require('http');
const { DatabaseSync } = require('node:sqlite');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
const MV = require(args.reg === 'field' ? './mvreg_field' : './mvreg');   // v8: --reg=field, registrador por campo (controle)
const db = new DatabaseSync(args.db);
db.exec('PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;');
db.exec(`CREATE TABLE IF NOT EXISTS state(k INTEGER PRIMARY KEY, json TEXT);
  CREATE TABLE IF NOT EXISTS received(kind TEXT, device TEXT, meta TEXT, sibling TEXT, at INTEGER);
  CREATE TABLE IF NOT EXISTS episodes(meta TEXT, siblings TEXT, at INTEGER);
  CREATE TABLE IF NOT EXISTS metaEpisodes(meta TEXT, siblings TEXT, at INTEGER);`);
const persisted = db.prepare('SELECT json FROM state WHERE k=1').get();
let st = persisted ? JSON.parse(persisted.json) : MV.newState();
const save = () => db.prepare('INSERT OR REPLACE INTO state(k,json) VALUES(1,?)').run(JSON.stringify(st));
if (!persisted) save();
const insRecv = db.prepare('INSERT INTO received VALUES(?,?,?,?,?)');
const insEp = db.prepare('INSERT INTO episodes VALUES(?,?,?)');
// v9 (parecer da v8, M4): episódio de revisão POR META, para os dois registradores: a meta passa de fora para dentro de
// revisão (MV.inConflict). No MV-F isso inclui edições concorrentes em campos diferentes, que a tabela episodes (irmãos
// num mesmo campo) não registra. Guarda todos os irmãos da meta no momento da entrada.
const insMetaEp = db.prepare('INSERT INTO metaEpisodes VALUES(?,?,?)');
const metaOfKey = k => k.slice(0, 2);   // 'm1' (MV-M) ou 'm1_campo' (MV-F) -> 'm1'
const body = req => new Promise(r => { const c = []; req.on('data', d => c.push(d)); req.on('end', () => r(c.length ? JSON.parse(Buffer.concat(c)) : null)); });
const send = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(obj)); };
function absorb(kind, device, incoming) {
  db.exec('BEGIN IMMEDIATE');
  const metas = [...new Set(Object.keys(incoming).map(metaOfKey))];
  const wasOpen = Object.fromEntries(metas.map(m => [m, MV.inConflict(st, m)]));
  for (const [m, sibs] of Object.entries(incoming)) {
    for (const s of sibs) insRecv.run(kind, device, m, JSON.stringify(s), Date.now());
    const before = st[m].length > 1 ? JSON.stringify(st[m].map(s => MV.vvKey(s.vv))) : null;
    st[m] = MV.joinMeta(st[m], sibs);
    const after = st[m].length > 1 ? JSON.stringify(st[m].map(s => MV.vvKey(s.vv))) : null;
    if (after && after !== before) insEp.run(m, JSON.stringify(st[m]), Date.now());   // novo episódio (ou novo irmão)
  }
  for (const m of metas) if (!wasOpen[m] && MV.inConflict(st, m)) insMetaEp.run(m, JSON.stringify(MV.keysOf(m).flatMap(k => st[k])), Date.now());
  save(); db.exec('COMMIT');
}
http.createServer(async (req, res) => {
  const b = await body(req);
  // edições e resoluções chegam do mesmo modo: o escritor (dispositivo ou revisor) cria o irmão no cliente,
  // e o reenvio do mesmo estado é idempotente porque a junção é idempotente
  if (req.url === '/pei/mv/sync') { absorb(b.device === 'revisor' ? 'resolution' : 'edit', b.device, b.state); return send(res, 200, { state: st }); }
  if (req.url === '/pei/mv/state') return send(res, 200, { state: st });
  if (req.url === '/pei/mv/audit') return send(res, 200, { received: db.prepare('SELECT * FROM received').all(), episodes: db.prepare('SELECT * FROM episodes').all(), metaEpisodes: db.prepare('SELECT * FROM metaEpisodes').all() });
  send(res, 404, {});
}).listen(+args.port, () => console.log('ready'));
