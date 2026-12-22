'use strict';
// Extensão de pei_sim.js (S6) — não altera o original.
//  modo s6  : mesma carga pareada e mesma semente de pei_sim.js, com a política MV-M (E1) além das quatro originais.
//             As quatro originais devem reproduzir results/pei.json (verificado por e1_s6_check.py).
//  modo e6  : varredura da curva de custo de revisão (PREREG, QA8): p (coedição da mesma meta por par de
//             profissionais) x k (profissionais) x política (VER-C, VER-M, MV-M), com metadados por edição.
// Uso: node pei_sim_ext.js s6 <saida.json>  |  node pei_sim_ext.js e6 <saida.json> [ensaios]
const R = require('./reconcile');
const MV = require('./mvreg');
const { mulberry32 } = require('./rng');
const fs = require('fs');
const [, , MODE, OUT, TR_ARG] = process.argv;
if (!MODE || !OUT) { console.error('uso: node pei_sim_ext.js <s6|e6> <saida.json> [ensaios]'); process.exit(1); }

// ---------- aplicação de uma carga por política ----------
// eds: { dev: [ {field, value, deviceTs, real} ... ] } já na ordem local; order: ordem de chegada ao servidor
function applyPolicy(policy, gran, eds, order) {
  if (policy === 'mv') {
    let server = MV.newState(); let metaBytes = 0, sends = 0;
    for (const dev of order) {
      let rep = MV.newState();
      for (const e of eds[dev]) MV.write(rep, dev, e.field, e.value);
      const touched = [...new Set(eds[dev].map(e => R.metaOf(e.field)))];
      // mensagem de sincronização: só as metas tocadas; metadados = vetores de versão dos irmãos enviados,
      // codificados só com valores (mesma codificação usada para VER: sem nomes de chave)
      metaBytes += JSON.stringify(touched.map(m => rep[m].map(s => Object.entries(s.vv)))).length; sends += eds[dev].length;
      server = MV.join(server, rep);
    }
    return {
      val: f => MV.valueOf(server, f), preserved: (f, v) => MV.inConflict(server, R.metaOf(f)) && MV.preserved(server, f, v),
      inReview: f => MV.inConflict(server, R.metaOf(f)), conflicts: MV.METAS.filter(m => MV.inConflict(server, m)).length,
      metaBytes, sends,
    };
  }
  const st = R.newState(gran); let opn = 0, metaBytes = 0, sends = 0;
  for (const dev of order) {
    const local = {}; for (const f of R.FIELDS) local[f] = 'v0';
    const lastLocal = {};
    for (const e of eds[dev]) {
      local[e.field] = e.value;
      if (policy === 'lww-doc') R.applyLwwDoc(st, { snapshot: { ...local }, deviceTs: e.deviceTs });
      else if (policy === 'lww-field') R.applyLwwField(st, { field: e.field, value: e.value, deviceTs: e.deviceTs });
      else {
        const uk = R.unitOf(e.field, gran); const opId = `${dev}-${opn++}`;
        const op = { opId, device: dev, field: e.field, value: e.value, baseVersion: 0, prevOpId: lastLocal[uk] || null };
        metaBytes += JSON.stringify([op.opId, op.baseVersion, op.prevOpId]).length; sends++;   // só valores
        R.decideVersion(st, op);
        lastLocal[uk] = opId;
      }
    }
  }
  return {
    val: f => st.units[R.unitOf(f, gran)].fields[f],
    preserved: (f, v) => { const c = st.units[R.unitOf(f, gran)].conflict; return !!c && c.alternatives.some(a => a.field === f && a.value === v); },
    inReview: f => !!st.units[R.unitOf(f, gran)].conflict,
    conflicts: Object.values(st.units).filter(u => u.conflict).length, metaBytes, sends,
  };
}

// métricas de S6 (mesmas definições de pei_sim.js, generalizadas para k dispositivos)
function metrics(res, eds) {
  const devs = Object.keys(eds);
  const m = { single: 0, singleLost: 0, conc: 0, concOld: 0, concDiscardSilent: 0, concPreserved: 0, metasMixed: 0, metasIncoherent: 0, conflicts: res.conflicts };
  for (const f of R.FIELDS) {
    const lasts = devs.map(d => eds[d].filter(e => e.field === f).pop()).filter(Boolean);
    const kept = e => res.val(f) === e.value || res.preserved(f, e.value);
    if (lasts.length >= 2) {
      m.conc++; const sorted = [...lasts].sort((a, b) => a.real - b.real); const newest = sorted[sorted.length - 1];
      if (sorted.slice(0, -1).some(o => res.val(f) === o.value) && !res.preserved(f, newest.value)) m.concOld++;
      if (lasts.some(e => !kept(e))) m.concDiscardSilent++; else m.concPreserved++;
    } else if (lasts.length === 1) { m.single++; if (!kept(lasts[0])) m.singleLost++; }
  }
  for (const meta of ['m1', 'm2']) {
    const fsm = R.FIELDS.filter(f => R.metaOf(f) === meta);
    const by = d => fsm.filter(f => eds[d].some(e => e.field === f));
    const only = devs.map(d => by(d).filter(f => !devs.some(o => o !== d && eds[o].some(e => e.field === f))));
    const authors = only.filter(x => x.length).length;
    if (authors >= 2) {
      m.metasMixed++;
      const applied = f => { const la = devs.map(d => eds[d].filter(e => e.field === f).pop()).find(Boolean); return res.val(f) === la.value; };
      const reviewed = fsm.some(f => res.inReview(f));
      const appliedAuthors = only.filter(x => x.some(applied)).length;
      if (!reviewed && appliedAuthors >= 2) m.metasIncoherent++;
    }
  }
  return m;
}

const POL5 = [['lww-doc', 'field'], ['lww-field', 'field'], ['version', 'field'], ['version', 'meta'], ['mv', 'meta']];

if (MODE === 's6') {
  // reprodução exata da geração de pei_sim.js
  const rand = mulberry32(20260915);
  const pick = a => a[Math.floor(rand() * a.length)];
  function genEdits(dev, skew) {
    const k = 1 + Math.floor(rand() * 3); const out = [];
    for (let i = 0; i < k; i++) { const real = rand() * 3600; out.push({ device: dev, field: pick(R.FIELDS), real, deviceTs: real + skew, value: `${dev}-${i}-${Math.floor(rand() * 1e9)}` }); }
    return out.sort((a, b) => a.real - b.real);
  }
  const TR = 10000; const rows = [];
  for (const skew of [0, -600, 600]) {
    const S = {}; for (const [p, g] of POL5) S[p + '/' + g] = { policy: p, gran: g, skew, trials: TR, trialsLoss: 0, trialsReview: 0, trialsConc: 0, metaBytes: 0, sends: 0 };
    for (let t = 0; t < TR; t++) {
      const eds = { A: genEdits('A', 0), B: genEdits('B', skew) }; const order = rand() < 0.5 ? ['A', 'B'] : ['B', 'A'];
      for (const [p, g] of POL5) {
        const res = applyPolicy(p, g, eds, order); const m = metrics(res, eds); const s = S[p + '/' + g];
        for (const k in m) s[k] = (s[k] || 0) + m[k];
        s.metaBytes += res.metaBytes; s.sends += res.sends;
        if (m.singleLost + m.concDiscardSilent > 0) s.trialsLoss++;
        if (m.conflicts > 0) s.trialsReview++;
        if (m.conc > 0) s.trialsConc++;
      }
    }
    rows.push(...Object.values(S));
  }
  fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  console.log('s6 gravado em', OUT);
}

if (MODE === 'e6') {
  // carga da E6: cada profissional toca cada meta com probabilidade q = sqrt(p) (logo, um par toca a mesma meta
  // com probabilidade p); ao tocar, faz 1 ou 2 edições em campos sorteados da meta. Relógios sem defasagem.
  const TR = +(TR_ARG || 20000);
  const PS = [0.01, 0.05, 0.10, 0.20, 0.50], KS = [2, 3, 4];
  const POL = [['version', 'field'], ['version', 'meta'], ['mv', 'meta']];
  const rows = [];
  for (const p of PS) for (const k of KS) {
    const rand = mulberry32(Math.round(p * 1000) * 10 + k);   // semente por ponto da grade
    const q = Math.sqrt(p); const devs = Array.from({ length: k }, (_, i) => 'P' + (i + 1));
    const S = {}; for (const [pol, g] of POL) S[pol + '/' + g] = { p, k, q, policy: pol, gran: g, trials: TR, trialsReview: 0, trialsAnyEdit: 0, metaBytes: 0, sends: 0, loss: 0 };
    for (let t = 0; t < TR; t++) {
      const eds = {};
      for (const d of devs) {
        const out = [];
        for (const meta of ['m1', 'm2']) if (rand() < q) {
          const n = 1 + Math.floor(rand() * 2); const fsm = R.FIELDS.filter(f => R.metaOf(f) === meta);
          for (let i = 0; i < n; i++) out.push({ field: fsm[Math.floor(rand() * 3)], real: rand() * 3600, value: `${d}-${meta}-${i}-${t}` });
        }
        eds[d] = out.sort((a, b) => a.real - b.real).map(e => ({ ...e, deviceTs: e.real }));
      }
      // ordem de sincronização: Fisher–Yates com o gerador do ponto (sort com comparador aleatório não é uniforme)
      const order = [...devs]; for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
      const any = devs.some(d => eds[d].length);
      for (const [pol, g] of POL) {
        const res = applyPolicy(pol, g, eds, order); const m = metrics(res, eds); const s = S[pol + '/' + g];
        if (m.conflicts > 0) s.trialsReview++;
        if (any) s.trialsAnyEdit++;
        if (m.singleLost + m.concDiscardSilent > 0) s.loss++;
        s.metaBytes += res.metaBytes; s.sends += res.sends;
      }
    }
    // expressões analíticas da probabilidade de revisão
    const atLeast2 = r => 1 - Math.pow(1 - r, k) - k * r * Math.pow(1 - r, k - 1);
    const rField = q * (0.5 * (1 / 3) + 0.5 * (1 - Math.pow(2 / 3, 2)));   // P(um profissional toca um campo dado)
    S['version/meta'].analytic = 1 - Math.pow(1 - atLeast2(q), 2);
    S['mv/meta'].analytic = S['version/meta'].analytic;
    S['version/field'].analytic = 1 - Math.pow(1 - atLeast2(rField), 6);
    rows.push(...Object.values(S));
  }
  fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
  console.log('e6 gravado em', OUT);
}
