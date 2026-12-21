"""E6: compara a fração de ensaios com revisão simulada (pei_sim_ext.js e6) com a probabilidade exata.

Por dispositivo e por meta: não toca a meta (1 - q); toca e edita 1 ou 2 vezes (1/2 cada) campos sorteados
com reposição entre os 3 da meta. Conjunto de campos tocados: {f} com prob. 2q/9 cada; {f, g} com prob. q/9 cada.
VER-M e MV-M: há revisão numa meta se 2 ou mais dispositivos a tocam. VER-C: se 2 ou mais tocam um mesmo campo.
As duas metas são independentes: P(revisão) = 1 - P(meta sem conflito)^2.
Uso: python3 e6_check.py <e6_sweep.json> <saida.md>
"""
import sys, json, itertools, math
from stats import clopper_pearson

def sets_dist(q):
    F = [0, 1, 2]
    d = {frozenset(): 1 - q}
    for f in F: d[frozenset([f])] = 2 * q / 9
    for f, g in itertools.combinations(F, 2): d[frozenset([f, g])] = q / 9
    assert abs(sum(d.values()) - 1) < 1e-12
    return d

def p_review(q, k, level):
    d = sets_dist(q)
    ok = 0.0
    for combo in itertools.product(d.items(), repeat=k):
        prob = math.prod(p for _, p in combo)
        sets = [s for s, _ in combo]
        if level == 'meta':
            clash = sum(1 for s in sets if s) >= 2
        else:
            clash = any(len(a & b) > 0 for a, b in itertools.combinations(sets, 2))
        if not clash: ok += prob
    return 1 - ok ** 2

R = json.load(open(sys.argv[1]))
lines = ['| p | k | Política | Revisão simulada | IC 95% | Exata | Exata no IC? | Bytes de metadados por edição |', '|---|---|---|---|---|---|---|---|']
outside = 0
for r in R:
    exact = p_review(r['q'], r['k'], r['gran'])
    x, n = r['trialsReview'], r['trials']; lo, hi = clopper_pearson(x, n)
    inside = lo <= exact <= hi; outside += (not inside)
    r['exact'] = exact; r['ci'] = [lo, hi]
    pol = {'version/field': 'VER-C', 'version/meta': 'VER-M', 'mv/meta': 'MV-M'}[r['policy'] + '/' + r['gran']]
    f = lambda v: f'{100 * v:.2f}'.replace('.', ',')
    lines.append(f"| {str(r['p']).replace('.', ',')} | {r['k']} | {pol} | {f(x / n)}% | [{f(lo)}; {f(hi)}] | {f(exact)}% | {'sim' if inside else 'NÃO'} | {str(round(r['metaBytes'] / max(r['sends'], 1), 1)).replace('.', ',')} |")
json.dump(R, open(sys.argv[1].replace('.json', '_checked.json'), 'w'), indent=1)
open(sys.argv[2], 'w').write('\n'.join(lines) + '\n')
print(f'{len(R)} pontos; fora do IC: {outside} (esperado ~{0.05 * len(R):.1f} por acaso)')
