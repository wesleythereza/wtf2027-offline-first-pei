"""Verifica que as quatro políticas originais de pei_sim_ext.js (modo s6) reproduzem results/pei.json."""
import json, sys
new = json.load(open(sys.argv[1])); old = json.load(open(sys.argv[2]))
key = lambda r: (r['policy'], r['gran'], r['skew'])
N = {key(r): r for r in new}
bad = 0
for r in old:
    n = N[key(r)]
    for k, v in r.items():
        if n.get(k) != v: bad += 1; print('DIFERE', key(r), k, v, n.get(k))
print(f'{len(old)} linhas originais comparadas; {bad} diferenças')
sys.exit(1 if bad else 0)
