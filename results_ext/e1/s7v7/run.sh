#!/usr/bin/env bash
# S7 refeito para a v7 (22/12/2026): mesma carga (semente de idem=1) em todas as linhas; critério de estado final;
# cliente do núcleo; terceiro passo. Duas filas em paralelo, com faixas de portas distintas.
# Execução real: a primeira passada (mesma lista) foi interrompida depois de ver_ref_one_memo e de
# ver_ref_one_memo_third_untouched com 0% de perda; as linhas parciais de 30% foram descartadas e o restante roda
# em arquivos *_d30.jsonl. Para caber no tempo, o cliente do núcleo e o terceiro passo (exceto 'untouched' da VER-M) rodam
# só com 30% de respostas perdidas, e o terceiro passo com 100 ensaios por célula.
cd "$(dirname "$0")/../.."   # só funciona a partir de bench/runs/s7v7; esta cópia em results_ext é arquivo (rode bench/runs/s7v8/run.sh)
O=runs/s7v7
q1() { export PORT_BASE=12000 UNITS=meta TRIALS=200
  [ -s $O/ver_ref_one_memo.jsonl ] || IDEMS=1 DROPS=0 node pei_harness.js $O/ver_ref_one_memo.jsonl
  IDEMS=1 DROPS=0.3 node pei_harness.js $O/ver_ref_one_memo_d30.jsonl
  IDEMS=0 node pei_harness.js $O/ver_ref_one_nomemo.jsonl
  IDEMS=1 BATCH=all node pei_harness.js $O/ver_ref_all_memo.jsonl
  node pei_harness_mv.js $O/mv.jsonl; }
q2() { export PORT_BASE=20000 UNITS=meta
  TRIALS=200 IDEMS=1 DROPS=0.3 CLIENT=core node pei_harness.js $O/ver_core_one_memo_d30.jsonl
  TRIALS=200 IDEMS=1 DROPS=0.3 CLIENT=core BATCH=all node pei_harness.js $O/ver_core_all_memo_d30.jsonl
  [ -s $O/ver_ref_one_memo_third_untouched.jsonl ] || TRIALS=200 IDEMS=1 DROPS=0 THIRD=untouched node pei_harness.js $O/ver_ref_one_memo_third_untouched.jsonl
  for v in untouched one both; do
    TRIALS=100 IDEMS=1 DROPS=0.3 THIRD=$v node pei_harness.js $O/ver_ref_one_memo_third_${v}_d30.jsonl
    TRIALS=100 DROPS=0.3 THIRD=$v node pei_harness_mv.js $O/mv_third_${v}_d30.jsonl
  done; }
q1 > $O/q1.log 2>&1 &
q2 > $O/q2.log 2>&1 &
wait
echo FIM >> $O/q1.log
# Terceira passada (22/12/2026): processos de servidor órfãos da primeira passada (interrompida) ocupavam as portas
# 12777–12779 e 20726–20728. ver_ref_one_nomemo, ver_ref_all_memo e mv pararam no ensaio 59 com 30% de perda (EADDRINUSE);
# as linhas parciais de 30% foram descartadas e refeitas em *_d30.jsonl com outra faixa de portas:
#   PORT_BASE=30000 UNITS=meta TRIALS=200 DROPS=0.3 IDEMS=0 node pei_harness.js $O/ver_ref_one_nomemo_d30.jsonl
#   PORT_BASE=30000 UNITS=meta TRIALS=200 DROPS=0.3 IDEMS=1 BATCH=all node pei_harness.js $O/ver_ref_all_memo_d30.jsonl
#   PORT_BASE=30000 TRIALS=200 DROPS=0.3 node pei_harness_mv.js $O/mv_d30.jsonl
