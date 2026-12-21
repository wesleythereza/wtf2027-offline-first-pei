#!/usr/bin/env bash
# Verifica os modelos de cfgx/ (SyncPEIx) com o TLC. Uso: TLA2TOOLS=/caminho/tla2tools.jar ./run_tlcx.sh [nome...]
set -u
cd "$(dirname "$0")"
JAR="${TLA2TOOLS:-tla2tools.jar}"
mkdir -p results
cfgs=("$@"); [ ${#cfgs[@]} -eq 0 ] && cfgs=(cfgx/*.cfg)
for c in "${cfgs[@]}"; do
  [ -f "$c" ] || c="cfgx/$c.cfg"
  n=$(basename "$c" .cfg)
  echo "== $n"
  java -XX:+UseParallelGC -Xmx6g -cp "$JAR" tlc2.TLC -workers auto -config "$c" \
       -metadir "/tmp/tlc-$n" SyncPEIx.tla > "results/$n.log" 2>&1
  grep -E "Error: Invariant|Error: Temporal|is violated|No error has been found|distinct states found|depth of the complete|Finished in" "results/$n.log" | head -6
done
