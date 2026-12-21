'use strict';
// E2b: cliente da bancada que usa o núcleo compartilhado com o app (core/dist), no lugar de client.js.
// Mesmo protocolo de linha de comando e de mensagens que client.js (variante queue), para rodar sob harness.js:
//   CLIENT=client_core.js VARIANTS=queue-proposed node harness.js S1,S2,... runs/<id>/raw.jsonl
// Os pontos de encerramento P1–P3 ficam num invólucro do transporte e do banco, sem tocar no núcleo:
//   P1 antes de enviar o lote; P2 com a resposta recebida, antes de apagar da outbox; P3 depois de apagar.
const fs = require('fs');
const crypto = require('crypto');
const path = require('path');
const { mulberry32 } = require('./rng');
const core = require(path.join(__dirname, '..', 'core', 'dist', 'src', 'index.js'));
const { nodeSqlite, nodeHttp } = require(path.join(__dirname, '..', 'core', 'dist', 'src', 'node.js'));

const args = Object.fromEntries(process.argv.slice(2).map(a => a.replace(/^--/, '').split('=')));
if (args.variant !== 'queue') { console.error('client_core.js só implementa a variante queue (a proposta)'); process.exit(2); }
const N = +(args.n || 0), rate = +(args.rate || 0), batch = +(args.batch || 50), parallel = +(args.parallel || 1);
const [host, port] = args.server.split(':');
const TIMEOUT = +(args.timeout || 2000);
const rand = mulberry32(+(args.seed || 1));
const crashAt = args.crashAt || null, crashK = +(args.crashK || 0); let crashCount = 0;
const emit = o => process.stdout.write(JSON.stringify({ ...o, t: Date.now() }) + '\n');
function maybeCrash(point) { if (crashAt === point && ++crashCount === crashK) { emit({ type: 'crash', point }); process.kill(process.pid, 'SIGKILL'); } }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const hr = () => Number(process.hrtime.bigint()) / 1e6;

// banco: a transação de confirmação (a primeira depois de uma resposta) dispara P3
const raw = nodeSqlite(args.db);
let ackPending = 0;
const db = { ...raw, tx: fn => { const ack = ackPending > 0; if (ack) ackPending--; const r = raw.tx(fn); if (ack) maybeCrash('P3'); return r; } };
// transporte: P1 antes do envio, P2 depois da resposta
const http = nodeHttp(host, +port);
const net = {
  get: (p, t) => http.get(p, t),
  post: async (p, b, t) => { maybeCrash('P1'); const r = await http.post(p, b, t); maybeCrash('P2'); ackPending++; return r; },
};

let nextId = null;
const ob = new core.Outbox(db, net, { device: args.device || 'tablet-01', batch, timeoutMs: TIMEOUT, sleep, rand, now: Date.now, uuid: () => nextId });

(async () => {
  let generating = N > 0;
  async function generator() {
    for (let i = 0; i < N; i++) {
      nextId = crypto.randomUUID();
      const seq = raw.get(`SELECT v FROM outbox_meta WHERE k='seq'`)?.v ?? 0;
      fs.appendFileSync(args.gt, `${nextId},${seq}\n`);               // verdade de referência antes do COMMIT, como em client.js
      const t0 = hr();
      const e = ob.record('atividade_concluida', { aluno: 'A' + (seq % 7), atividade: 'pareamento-' + (seq % 12), acertos: seq % 5, tentativas: 1 + (seq % 3), latenciaMs: 800 + (seq % 900) });
      emit({ type: 'op', ms: hr() - t0, ok: true, id: e.id });
      if (rate) await sleep(1000 / rate);
    }
    generating = false;
  }
  async function drainer() {
    while (generating || ob.pending() > 0) {
      await ob.drain();
      if (generating && ob.pending() === 0) await sleep(20);
    }
  }
  await Promise.all([generator(), ...Array.from({ length: parallel }, drainer)]);
  emit({ type: 'drained' }); process.exit(0);
})();
