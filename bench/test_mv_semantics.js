'use strict';
// Diferença semântica entre o registrador multivalor (mvreg.js) e o protocolo (reconcile.js, VER-M), apontada no parecer
// pré-submissão: uma edição ORDINÁRIA feita depois de ver irmãos concorrentes.
// Caso 1 (controle): o revisor lê A e B; C chega antes da resolução. MV: a resolução supera só o que o revisor viu, C sobrevive.
//   VER-M: a resolução com rev antigo é recusada (stale) e C continua como alternativa.
// Caso 2: A muda o objetivo e B a estratégia da mesma meta, concorrentemente. Um editor (não o revisor) vê os dois irmãos
//   e muda o critério. MV: a escrita domina os dois irmãos e parte do irmão de maior vetor; a mudança de objetivo de A se perde
//   sem decisão humana. VER-M: a edição entra como alternativa, o conflito continua aberto e nada se perde.
// Nos workloads S6 e S7 nenhum dispositivo edita uma meta depois de ver irmãos (as edições são feitas antes da primeira
// sincronização e a propagação só ocorre depois de todas as revisões), por isso a equivalência medida vale para eles.
const assert = require('assert'); const MV = require('./mvreg'); const R = require('./reconcile');
const out = {};
// ---- caso 1
{ let s = MV.newState(); let a = MV.clone(s), b = MV.clone(s), c = MV.clone(s);
  MV.write(a, 'A', 'm1_objetivo', 'objA'); MV.write(b, 'B', 'm1_estrategia', 'estB'); MV.write(c, 'C', 'm1_criterio', 'critC');
  s = MV.join(s, a); s = MV.join(s, b); const seen = MV.clone(s.m1);
  s = MV.join(s, c);                                   // C chega depois da leitura
  MV.resolve(s, 'm1', seen, { ...seen[0].value, m1_objetivo: 'objA', m1_estrategia: 'estB' });
  out.mv_case1 = { siblings: s.m1.length, cPreserved: MV.preserved(s, 'm1_criterio', 'critC') };
  assert.ok(out.mv_case1.cPreserved && out.mv_case1.siblings === 2);
  const st = R.newState('meta');
  R.decideVersion(st, { opId: 'A-0', device: 'A', field: 'm1_objetivo', value: 'objA', baseVersion: 0 });
  R.decideVersion(st, { opId: 'B-0', device: 'B', field: 'm1_estrategia', value: 'estB', baseVersion: 0 });
  const cid = st.units.m1.conflict.id, rev = st.units.m1.conflict.rev;
  R.decideVersion(st, { opId: 'C-0', device: 'C', field: 'm1_criterio', value: 'critC', baseVersion: 0 });
  const r = R.resolve(st, 'm1', cid, rev, { m1_estrategia: 'estB' }, 'res');
  out.ver_case1 = { resolution: r.result, conflictOpen: !!st.units.m1.conflict, cPreserved: st.units.m1.conflict.alternatives.some(x => x.value === 'critC') };
  assert.ok(r.result === 'stale' && out.ver_case1.cPreserved);
}
// ---- caso 2
{ let s = MV.newState(); let a = MV.clone(s), b = MV.clone(s);
  MV.write(a, 'A', 'm1_objetivo', 'objA'); MV.write(b, 'B', 'm1_estrategia', 'estB');
  s = MV.join(MV.join(s, a), b);
  const editor = MV.clone(s); MV.write(editor, 'E', 'm1_criterio', 'critE');   // edição ordinária após ver os dois irmãos
  s = MV.join(s, editor);
  out.mv_case2 = { siblings: s.m1.length, objetivo: s.m1[0].value.m1_objetivo, estrategia: s.m1[0].value.m1_estrategia, criterio: s.m1[0].value.m1_criterio,
    objALost: !MV.preserved(s, 'm1_objetivo', 'objA') };
  const st = R.newState('meta');
  R.decideVersion(st, { opId: 'A-0', device: 'A', field: 'm1_objetivo', value: 'objA', baseVersion: 0 });
  R.decideVersion(st, { opId: 'B-0', device: 'B', field: 'm1_estrategia', value: 'estB', baseVersion: 0 });
  const r = R.decideVersion(st, { opId: 'E-0', device: 'E', field: 'm1_criterio', value: 'critE', baseVersion: st.units.m1.version });
  const alts = st.units.m1.conflict.alternatives.map(x => x.value);
  out.ver_case2 = { result: r.result, conflictOpen: !!st.units.m1.conflict, alternatives: alts, nothingLost: ['objA', 'estB', 'critE'].every(v => alts.includes(v) || Object.values(st.units.m1.fields).includes(v)) };
  assert.ok(out.mv_case2.siblings === 1 && out.ver_case2.conflictOpen && out.ver_case2.nothingLost);
}
require('fs').mkdirSync(__dirname + '/../results_ext/e1', { recursive: true });
require('fs').writeFileSync(__dirname + '/../results_ext/e1/mv_semantics.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
