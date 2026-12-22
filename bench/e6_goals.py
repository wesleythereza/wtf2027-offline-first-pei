"""E6, eixo do número de metas (resposta aos pareceres): probabilidade exata de revisão por rodada para G metas independentes.
VER-M/MV-M: por meta, sem revisão se no máximo um profissional a toca: a = (1-q)^k + k q (1-q)^(k-1); P(revisão) = 1 - a^G.
VER-C: enumeração exata da distribuição de campos tocados (mesma de e6_check.py), elevada a G.
Também a taxa condicional às rodadas com alguma edição: P(revisão) / (1 - (1-q)^(kG)), e o maior p que mantém
P(revisão) < 10% para dois profissionais. q = sqrt(p) (um par toca a mesma meta com probabilidade p).
Saída: results_ext/e6/e6_goals.json"""
import json, math, sys
sys.path.insert(0, '.')
import importlib.util
spec = importlib.util.spec_from_file_location('chk', 'e6_check.py')
src = open('e6_check.py').read().split('R = json.load')[0]; ns = {}; exec(src, ns)
def no_clash_meta(q, k): return (1 - q) ** k + k * q * (1 - q) ** (k - 1)
def no_clash_field(q, k): return 1 - (1 - (1 - ns['p_review'](q, k, 'field')) ** 0.5) if False else (1 - ns['p_review'](q, k, 'field')) ** 0.5
out = {'rows': []}
for G in (2, 5, 10):
    for k in (2, 3, 4):
        for p in (0.01, 0.05, 0.10):
            q = math.sqrt(p); any_edit = 1 - (1 - q) ** (k * G)
            pm = 1 - no_clash_meta(q, k) ** G; pf = 1 - no_clash_field(q, k) ** G
            out['rows'].append({'G': G, 'k': k, 'p': p, 'verm': pm, 'verc': pf, 'verm_cond': pm / any_edit, 'verc_cond': pf / any_edit, 'any_edit': any_edit})
def pmax(G, k=2, thr=0.10):
    lo, hi = 0.0, 1.0
    for _ in range(80):
        mid = (lo + hi) / 2; q = math.sqrt(mid)
        (lo, hi) = (mid, hi) if 1 - no_clash_meta(q, k) ** G < thr else (lo, mid)
    return lo
out['pmax_10pct_k2'] = {G: pmax(G) for G in (2, 5, 10)}
json.dump(out, open('../results_ext/e6/e6_goals.json', 'w'), indent=1)
for r in out['rows']:
    if r['p'] == 0.05: print(r['G'], r['k'], f"VER-M {100*r['verm']:.2f}% (cond {100*r['verm_cond']:.2f}%)  VER-C {100*r['verc']:.2f}%")
print('p máx para 10% (k=2):', {G: round(v, 5) for G, v in out['pmax_10pct_k2'].items()})
