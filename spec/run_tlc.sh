#!/usr/bin/env bash
# Verifica todos os modelos de cfg/ com o TLC e grava os registros em results/.
# Uso: TLA2TOOLS=/caminho/tla2tools.jar ./run_tlc.sh
set -u
cd "$(dirname "$0")"
JAR="${TLA2TOOLS:-tla2tools.jar}"
mkdir -p results
sha256sum "$JAR" > results/tla2tools.sha256
for c in cfg/*.cfg; do
  n=$(basename "$c" .cfg)
  echo "== $n"
  java -XX:+UseParallelGC -Xmx6g -cp "$JAR" tlc2.TLC -workers auto -config "$c" \
       -metadir "/tmp/tlc-$n" SyncPEI.tla > "results/$n.log" 2>&1
  grep -E "TLC2 Version|Error: Invariant|No error has been found|distinct states found|depth of the complete" "results/$n.log"
done
