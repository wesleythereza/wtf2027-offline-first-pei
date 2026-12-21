#!/usr/bin/env bash
# E3: reproduz um roteiro gerado por trace_to_netem.py na interface de rede do servidor, com tc netem.
# Requer Linux e root (ou CAP_NET_ADMIN). Afeta todo o tráfego de saída da interface: use uma interface dedicada
# ao experimento (por exemplo, a do roteador de teste), não a interface usada para acessar a máquina.
# Uso: sudo ./netem_replay.sh IFACE roteiro.csv
set -euo pipefail
IFACE="$1"; PLAN="$2"
cleanup() { tc qdisc del dev "$IFACE" root 2>/dev/null || true; echo "netem removido de $IFACE"; }
trap cleanup EXIT INT TERM
tc qdisc replace dev "$IFACE" root netem delay 0ms loss 0%
tail -n +2 "$PLAN" | while IFS=, read -r dur loss delay; do
  tc qdisc change dev "$IFACE" root netem delay "${delay}ms" loss "${loss}%"
  sleep "$(awk "BEGIN{print $dur/1000}")"
done
