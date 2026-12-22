'use strict';
// v8 (22/12/2026, parecer da v7, A2): controle do terceiro passo do S7. Registrador multivalor POR CAMPO, com aviso de
// revisão por meta: cada campo do PEI tem seu próprio conjunto de irmãos, mas o contexto causal (vetor de versão) é o da
// meta: uma escrita num campo leva a junção dos vetores de todos os irmãos da meta e domina só os irmãos daquele campo.
// A meta está em revisão se algum campo tem dois ou mais irmãos ou se as cabeças de campos diferentes são concorrentes
// (edições concorrentes em campos diferentes da mesma meta, que a VER-M também leva à revisão). Os valores concorrentes dos
// outros campos continuam no estado. Mesma interface que mvreg.js (por meta), com o estado indexado por campo.
const R = require('./reconcile');
const B = require('./mvreg');   // vetores de versão e junção de um conjunto de irmãos são os mesmos

const METAS = B.METAS;
const fieldsOf = B.fieldsOf;
const KEYS = R.FIELDS;                       // chaves do estado: campos
const keysOf = meta => fieldsOf(meta);

function newState() { const st = {}; for (const f of R.FIELDS) st[f] = [{ vv: {}, value: 'v0', by: 'inicial' }]; return st; }
const clone = B.clone || (x => JSON.parse(JSON.stringify(x)));
const joinMeta = B.joinMeta;                 // junção de um conjunto de irmãos (aqui, de um campo)
function join(sa, sb) { const o = {}; for (const k of KEYS) o[k] = joinMeta(sa[k], sb[k]); return o; }

const metaVVs = (state, meta) => fieldsOf(meta).flatMap(f => state[f].map(s => s.vv));
function write(state, device, field, value) {
  const vv = B.mergeVV(metaVVs(state, R.metaOf(field))); vv[device] = (vv[device] || 0) + 1;
  state[field] = [{ vv, value, by: device }];
  return state;
}
// resolução da meta: uma escrita em cada campo, com o vetor que domina tudo o que o revisor viu na meta
function resolveMeta(state, meta, seenState, decision, reviewer = 'revisor') {
  const vv = B.mergeVV(metaVVs(seenState, meta)); vv[reviewer] = (vv[reviewer] || 0) + 1;
  for (const f of fieldsOf(meta)) state[f] = joinMeta(state[f], [{ vv: { ...vv }, value: decision[f], by: reviewer }]);
  return state;
}
const concurrent = (a, b) => !B.dominates(a, b) && !B.dominates(b, a) && B.vvKey(a) !== B.vvKey(b);
function inConflict(state, meta) {
  if (fieldsOf(meta).some(f => state[f].length > 1)) return true;
  const heads = fieldsOf(meta).map(f => state[f][0].vv);
  return heads.some((a, i) => heads.some((b, j) => j > i && concurrent(a, b)));
}
const valueOf = (state, field) => (state[field].length === 1 ? state[field][0].value : undefined);
const preserved = (state, field, v) => state[field].some(s => s.value === v);
const valuesOf = (state, field) => state[field].map(s => s.value);
const sibValue = (key, sibling, field) => (key === field ? sibling.value : undefined);
const metaBytes = state => JSON.stringify(Object.values(state).flat().map(s => s.vv)).length;

module.exports = { KIND: 'field', METAS, KEYS, keysOf, fieldsOf, newState, clone, join, joinMeta, write, resolveMeta, inConflict,
  valueOf, preserved, valuesOf, sibValue, metaBytes, vvKey: B.vvKey };
