#!/usr/bin/env bash
# v9 (23/12/2026, parecer da v8, M4): refaz só as linhas do MV-F do S7, com o servidor registrando também os episódios de
# revisão por meta (tabela metaEpisodes de pei_server_mv.js) e o conflito falso por meta (metaFalseConflicts).
# Uso:  bench/s7v9_mvf.sh [pasta_de_saida]   (padrão bench/runs/s7v9; recusa pasta com .jsonl)
set -e
# v10 (parecer da v9): aspas em $O, espera de cada fila pelo seu PID e conferência do número de linhas de cada arquivo
B="$(cd "$(dirname "$0")" && pwd)"
O="$(mkdir -p "${1:-$B/runs/s7v9}" && cd "${1:-$B/runs/s7v9}" && pwd)"
ls "$O"/*.jsonl >/dev/null 2>&1 && { echo "$O já tem .jsonl; use outra pasta" >&2; exit 1; }
cd "$B"
q1() { export PORT_BASE=21000 UNITS=meta; TRIALS=200 REG=field node pei_harness_mv.js "$O/mvf.jsonl"; }
q2() { export PORT_BASE=31000 UNITS=meta
  for v in untouched one both; do TRIALS=100 DROPS=0.3 THIRD=$v REG=field node pei_harness_mv.js "$O/mvf_third_$v.jsonl"; done; }
q1 > "$O/q1.log" 2>&1 & P1=$!
q2 > "$O/q2.log" 2>&1 & P2=$!
ok=1; wait $P1 || ok=0; wait $P2 || ok=0
# cardinalidade esperada (linhas por arquivo): falha se algum arquivo faltar ou estiver incompleto
for e in mvf:400 mvf_third_untouched:100 mvf_third_one:100 mvf_third_both:100; do f="$O/${e%%:*}.jsonl"; n=$(wc -l < "$f" 2>/dev/null || echo 0)
  [ "$n" -eq "${e##*:}" ] || { echo "incompleto: $f ($n de ${e##*:})" >&2; ok=0; }; done
[ $ok -eq 1 ] || { echo "FALHOU" | tee -a "$O/q1.log"; exit 1; }
echo FIM | tee -a "$O/q1.log"
