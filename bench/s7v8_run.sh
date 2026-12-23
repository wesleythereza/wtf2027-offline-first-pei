#!/usr/bin/env bash
# S7 da v8 (22/12/2026, parecer da v7). Roteiro versionado (v9, parecer da v8, R1): antes ele só existia em bench/runs/,
# que o git ignora. Uso, de qualquer pasta:  bench/s7v8_run.sh [pasta_de_saida]
# A saída padrão é bench/runs/s7v8_rerun; os arquivos de results_ext/e1/s7v8 (dados do artigo) nunca são tocados, e o
# roteiro recusa uma pasta que já tenha .jsonl. Duas filas em paralelo (2 núcleos); cerca de 40 min no total.
# O tempo das mensagens não é semeado: as sementes fixam as edições, não a ordem de chegada (os números variam um pouco).
set -e
B="$(cd "$(dirname "$0")" && pwd)"
O="$(mkdir -p "${1:-$B/runs/s7v8_rerun}" && cd "${1:-$B/runs/s7v8_rerun}" && pwd)"
ls "$O"/*.jsonl >/dev/null 2>&1 && { echo "$O já tem .jsonl; use outra pasta" >&2; exit 1; }
# as linhas CLIENT=core usam o núcleo compilado (core/dist, ignorado pelo git): compila se faltar
if [ ! -f "$B/../core/dist/src/index.js" ]; then (cd "$B/../core" && npm ci && npm run build) || { echo "falha ao compilar core/" >&2; exit 1; }; fi
cd "$B"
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
echo "FIM; análise: python3 $B/e1_s7v8.py $O" | tee -a $O/q1.log
