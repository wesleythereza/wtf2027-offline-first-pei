'use strict';
// E1: registrador multivalor (MV-register, CRDT de estado) por meta do PEI.
// Valor de uma meta = tupla { objetivo, estrategia, criterio } (campos m?_objetivo, m?_estrategia, m?_criterio).
// Estado de uma meta = conjunto de irmãos { vv, value, by }, onde vv é o vetor de versão (dispositivo -> contador).
// Escrita local: novo irmão cujo vv domina todos os irmãos vistos, incrementado no dispositivo que escreve.
// Junção: união dos irmãos, removendo os dominados (estritamente) e duplicatas de vv. Idempotente, comutativa, associativa.
const R = require('./reconcile');

const METAS = [...new Set(R.FIELDS.map(R.metaOf))];
const fieldsOf = meta => R.FIELDS.filter(f => R.metaOf(f) === meta);

const vvKey = vv => JSON.stringify(Object.entries(vv).filter(([, c]) => c > 0).sort(([a], [b]) => (a < b ? -1 : 1)));
function leq(a, b) { for (const [d, c] of Object.entries(a)) if (c > (b[d] || 0)) return false; return true; }
function dominates(a, b) { return leq(b, a) && vvKey(a) !== vvKey(b); }   // a > b estritamente
function mergeVV(list) { const o = {}; for (const vv of list) for (const [d, c] of Object.entries(vv)) o[d] = Math.max(o[d] || 0, c); return o; }

function newState() {
  const st = {};
  for (const m of METAS) { const value = {}; for (const f of fieldsOf(m)) value[f] = 'v0'; st[m] = [{ vv: {}, value, by: 'inicial' }]; }
  return st;
}
const clone = x => JSON.parse(JSON.stringify(x));

// junção de dois conjuntos de irmãos de uma meta
function joinMeta(a, b) {
  const all = [...a, ...b];
  const seen = new Set(); const out = [];
  for (const s of all) {
    if (all.some(o => dominates(o.vv, s.vv))) continue;
    const k = vvKey(s.vv); if (seen.has(k)) continue;
    seen.add(k); out.push(s);
  }
  return out.sort((x, y) => (vvKey(x.vv) < vvKey(y.vv) ? -1 : 1));
}
function join(sa, sb) { const o = {}; for (const m of METAS) o[m] = joinMeta(sa[m], sb[m]); return o; }

// escrita local de um campo; com vários irmãos locais, o valor-base é o do irmão de maior vv (determinístico)
function write(state, device, field, value) {
  const m = R.metaOf(field); const sibs = state[m];
  const basis = sibs.length === 1 ? sibs[0] : [...sibs].sort((x, y) => (vvKey(x.vv) < vvKey(y.vv) ? 1 : -1))[0];
  const vv = mergeVV(sibs.map(s => s.vv)); vv[device] = (vv[device] || 0) + 1;
  state[m] = [{ vv, value: { ...basis.value, [field]: value }, by: device }];
  return state;
}
// resolução humana: escrita que supera os irmãos que o revisor viu, com a decisão por campo
function resolve(state, meta, seenSiblings, decision, reviewer = 'revisor') {
  const vv = mergeVV(seenSiblings.map(s => s.vv)); vv[reviewer] = (vv[reviewer] || 0) + 1;
  const mine = [{ vv, value: { ...decision }, by: reviewer }];
  state[meta] = joinMeta(state[meta], mine);
  return state;
}
const inConflict = (state, meta) => state[meta].length > 1;
const valueOf = (state, field) => { const s = state[R.metaOf(field)]; return s.length === 1 ? s[0].value[field] : undefined; };
const preserved = (state, field, v) => state[R.metaOf(field)].some(s => s.value[field] === v);
const metaBytes = state => JSON.stringify(Object.values(state).flat().map(s => s.vv)).length;  // bytes de metadados (vetores)

// interface comum com mvreg_field.js (v8): o estado deste módulo é indexado por meta
const KEYS = METAS; const keysOf = meta => [meta];
const resolveMeta = (state, meta, seenState, decision, reviewer) => resolve(state, meta, seenState[meta], decision, reviewer);
const valuesOf = (state, field) => state[R.metaOf(field)].map(s => s.value[field]);
const sibValue = (key, sibling, field) => (key === R.metaOf(field) ? sibling.value[field] : undefined);
module.exports = { KIND: 'meta', KEYS, keysOf, resolveMeta, valuesOf, sibValue,
  METAS, fieldsOf, newState, clone, join, joinMeta, write, resolve, inConflict, valueOf, preserved, metaBytes, dominates, vvKey, mergeVV };

if (require.main === module) {
  // propriedades da junção em estados aleatórios: idempotência, comutatividade, associatividade
  const { mulberry32 } = require('./rng'); const rand = mulberry32(7);
  // três réplicas de um mesmo universo (cada par dispositivo-contador identifica uma única escrita)
  const universe = () => { const devs = ['a', 'b', 'c']; let reps = [newState(), newState(), newState()];
    for (let i = 0; i < 8; i++) { const k = Math.floor(rand() * 3); write(reps[k], devs[k], R.FIELDS[Math.floor(rand() * R.FIELDS.length)], 'x' + i);
      if (rand() < 0.4) { const j = Math.floor(rand() * 3); reps[j] = join(reps[j], reps[k]); } }
    return reps; };
  const eq = (x, y) => JSON.stringify(x) === JSON.stringify(y);
  for (let t = 0; t < 2000; t++) {
    const [a, b, c] = universe();
    if (!eq(join(a, a), joinMetaAll(a))) throw new Error('idempotência');
    if (!eq(join(a, b), join(b, a))) throw new Error('comutatividade');
    if (!eq(join(join(a, b), c), join(a, join(b, c)))) throw new Error('associatividade');
  }
  function joinMetaAll(s) { const o = {}; for (const m of METAS) o[m] = joinMeta(s[m], []); return o; }
  console.log('mvreg.js: junção idempotente, comutativa e associativa em 2.000 trincas aleatórias');
}
