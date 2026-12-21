#!/usr/bin/env bash
# Valida os traços de um diretório contra SyncPEITrace com o TLC.
# Uso: TLA2TOOLS=/caminho/tla2tools.jar GC=TRUE|FALSE ./validate.sh <nome> <dir-de-tracos> <Memo:TRUE|FALSE> [invariantes separadas por espaço]
set -u
cd "$(dirname "$0")"
JAR="${TLA2TOOLS:-../tla2tools.jar}"; name="$1"; dir="$2"; memo="$3"; shift 3; inv="$*"
w="/tmp/tv-$name"; rm -rf "$w"; mkdir -p "$w" results
cp SyncPEITrace.tla "$w/"
python3 traces_to_tla.py "$w/TraceData.tla" "$dir"/trace-*.jsonl
{ echo "CONSTANTS Memo = $memo"; echo "  Gc = ${GC:-FALSE}"; echo "SPECIFICATION Spec"; [ -n "$inv" ] && echo "INVARIANTS $inv"; echo "CHECK_DEADLOCK TRUE"; } > "$w/v.cfg"
(cd "$w" && java -XX:+UseParallelGC -cp "$JAR" tlc2.TLC -workers 1 -config v.cfg -metadir "$w/meta" SyncPEITrace.tla) > "results/trace_$name.log" 2>&1
grep -E "Deadlock reached|is violated|No error has been found|distinct states found" "results/trace_$name.log" | head -4
