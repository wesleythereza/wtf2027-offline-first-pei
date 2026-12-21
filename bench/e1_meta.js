'use strict';
// E1 / H5.5: bytes de metadados por edição em regime de várias rodadas (os vetores de versão acumulam entradas).
// Cada rodada: os k profissionais puxam o estado do servidor, editam offline (carga da E6 com p = 0,05),
// sincronizam; o revisor resolve os conflitos abertos. Codificação só com valores, igual para as duas políticas.
// Uso: node e1_meta.js <saida.json>
const R = require('./reconcile');
const MV = require('./mvreg');
const { mulberry32 } = require('./rng');
const OUT = process.argv[2];
const P = 0.05, ROUNDS = 30, TRIALS = 1000, KS = [2, 3, 4];
const rows = [];
for (const k of KS) {
  const rand = mulberry32(5500 + k); const q = Math.sqrt(P);
  const devs = Array.from({ length: k }, (_, i) => 'P' + (i + 1));
  const ver = Array.from({ length: ROUNDS }, () => ({ bytes: 0, edits: 0 }));
  const mv = Array.from({ length: ROUNDS }, () => ({ bytes: 0, edits: 0 }));
  for (let t = 0; t < TRIALS; t++) {
    let server = MV.newState(); const st = R.newState('meta'); const counter = Object.fromEntries(devs.map(d => [d, 0])); let resN = 0;
    for (let r = 0; r < ROUNDS; r++) {
      const eds = {};
      for (const d of devs) { const out = [];
        for (const meta of ['m1', 'm2']) if (rand() < q) { const n = 1 + Math.floor(rand() * 2); const fsm = R.FIELDS.filter(f => R.metaOf(f) === meta);
          for (let i = 0; i < n; i++) out.push({ field: fsm[Math.floor(rand() * 3)], value: `${d}-${r}-${i}` }); }
        eds[d] = out; }
      // MV-M: réplica puxada no início da rodada; envia as metas tocadas
      const pulled = MV.clone(server);
      for (const d of devs) { if (!eds[d].length) continue; const rep = MV.clone(pulled);
        for (const e of eds[d]) MV.write(rep, d, e.field, e.value);
        const touched = [...new Set(eds[d].map(e => R.metaOf(e.field)))];
        mv[r].bytes += JSON.stringify(touched.map(m => rep[m].map(s => Object.entries(s.vv)))).length; mv[r].edits += eds[d].length;
        server = MV.join(server, rep); }
      for (const m of MV.METAS) if (MV.inConflict(server, m)) MV.resolve(server, m, server[m], server[m][0].value);
      // VER-M: base = versão puxada; encadeamento por opId dentro da rodada; opId = dispositivo-contador
      const base = Object.fromEntries(Object.entries(st.units).map(([u, x]) => [u, x.version]));
      for (const d of devs) { const last = {};
        for (const e of eds[d]) { const u = R.unitOf(e.field, 'meta'); const opId = `${d}-${counter[d]++}`;
          const op = { opId, device: d, field: e.field, value: e.value, baseVersion: base[u], prevOpId: last[u] || null };
          ver[r].bytes += JSON.stringify([op.opId, op.baseVersion, op.prevOpId]).length; ver[r].edits++;
          R.decideVersion(st, op); last[u] = opId; } }
      for (const [u, x] of Object.entries(st.units)) if (x.conflict) R.resolve(st, u, x.conflict.id, x.conflict.rev, {}, `res-${resN++}`);
    }
  }
  const per = a => a.map(x => (x.edits ? x.bytes / x.edits : null));
  rows.push({ k, p: P, rounds: ROUNDS, trials: TRIALS, verBytesPerEdit: per(ver), mvBytesPerEdit: per(mv) });
  const v = per(ver), m = per(mv);
  console.log(`k=${k}: rodada 1 VER ${v[0].toFixed(1)} / MV ${m[0].toFixed(1)} bytes por edição; rodada 10 VER ${v[9].toFixed(1)} / MV ${m[9].toFixed(1)}; rodada 30 VER ${v[29].toFixed(1)} / MV ${m[29].toFixed(1)}`);
}
require('fs').writeFileSync(OUT, JSON.stringify(rows, null, 1));
