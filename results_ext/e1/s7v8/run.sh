#!/usr/bin/env bash
# S7 da v8 (22/12/2026, parecer da v7): mesmos critérios da v7 mais a classificação dos valores (no estado; visto numa
# resolução aceita; visto só em tentativa; perdido), a decomposição das perdas do terceiro passo em alvo e colaterais,
# o recebimento do MV-M sobre o mesmo retrato do estado final, e o controle MV-F (registrador por campo com revisão por meta).
# CÓPIA DE ARQUIVO do roteiro que gerou estes dados (rodado de bench/runs/s7v8/). Para reproduzir, use o roteiro versionado
# bench/s7v8_run.sh [pasta_de_saida], que tem a mesma sequência e não sobrescreve estes arquivos (v9, parecer da v8, R1).
cd "$(dirname "$0")/../.."   # a partir de bench/runs/s7v8 (a cópia em results_ext/e1/s7v8 é só arquivo)
O=runs/s7v8
q1() { export PORT_BASE=21000 UNITS=meta
  TRIALS=200 IDEMS=1 node pei_harness.js $O/ver_ref_one_memo.jsonl
  TRIALS=200 IDEMS=0 node pei_harness.js $O/ver_ref_one_nomemo.jsonl
  TRIALS=200 IDEMS=1 BATCH=all node pei_harness.js $O/ver_ref_all_memo.jsonl
  for v in untouched one both; do TRIALS=100 IDEMS=1 DROPS=0.3 THIRD=$v node pei_harness.js $O/ver_ref_one_memo_third_$v.jsonl; done; }
q2() { export PORT_BASE=31000 UNITS=meta
  TRIALS=200 node pei_harness_mv.js $O/mv.jsonl
  TRIALS=200 REG=field node pei_harness_mv.js $O/mvf.jsonl
  TRIALS=200 IDEMS=1 DROPS=0.3 CLIENT=core node pei_harness.js $O/ver_core_one_memo_d30.jsonl
  TRIALS=200 IDEMS=1 DROPS=0.3 CLIENT=core BATCH=all node pei_harness.js $O/ver_core_all_memo_d30.jsonl
  for v in untouched one both; do TRIALS=100 DROPS=0.3 THIRD=$v node pei_harness_mv.js $O/mv_third_$v.jsonl
    TRIALS=100 DROPS=0.3 THIRD=$v REG=field node pei_harness_mv.js $O/mvf_third_$v.jsonl; done; }
q1 > $O/q1.log 2>&1 &
q2 > $O/q2.log 2>&1 &
wait
echo FIM >> $O/q1.log
