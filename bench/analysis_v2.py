"""E0: reanálise das comparações de custo V2 x V3 e dos zeros com a estatística do PREREG.

Uso: python3 analysis_v2.py <raw.jsonl> <pasta de saída>
Lê os mesmos brutos de analysis.py (não o altera) e grava e0_summary.json e e0_tabelas.md.
"""
import sys, os, json, collections
import numpy as np
from stats import hodges_lehmann, mann_whitney, holm, clopper_pearson

raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
R = [json.loads(l) for l in open(raw)]
G = collections.defaultdict(list)
for r in R:
    G[(r['scenario'], r['param'], r['variant'], r['n'])].append(r)

def metric(x, name, scen):
    if name == 'procMsPerRecord':
        return x['procMsTotal'] / x['recordsIn'] if x['recordsIn'] else None
    if name == 'drainMs' and scen == 'S3':
        return x['drainAfterGenMs']            # S3: drenagem a partir do último registro gerado (como no artigo)
    return x[name]

FAMILY = [('S1', '', 300), ('S2', '', 1000), ('S3', '', 300), ('S4', 'resp0.1', 500), ('S4', 'resp0.3', 500),
          ('S4L', 'L1', 500), ('S5R', '', 1000)]
METRICS = ['procMsPerRecord', 'latP50', 'requests', 'drainMs']
comps = []
for scen, param, n in FAMILY:
    for m in METRICS:
        A = [metric(x, m, scen) for x in G[(scen, param, 'queue-naive', n)]]
        B = [metric(x, m, scen) for x in G[(scen, param, 'queue-proposed', n)]]
        A = [v for v in A if v is not None]; B = [v for v in B if v is not None]
        est, (lo, hi), conf = hodges_lehmann(A, B)
        comps.append(dict(scen=scen, param=param, n=n, metric=m, nA=len(A), nB=len(B),
                          medV2=float(np.median(A)), medV3=float(np.median(B)),
                          hl=est, ci=[lo, hi], conf=conf, p=mann_whitney(A, B)))
for c, padj in zip(comps, holm([c['p'] for c in comps])):
    c['p_holm'] = padj

# zeros da V3 (e da V2 onde houver) com limite superior de Clopper-Pearson, por registro e por execução
zeros = []
for v in ['queue-proposed']:
    runs = [r for r in R if r['variant'] == v]
    recs = sum(r['started'] for r in runs)
    lost = sum(r['lost'] for r in runs); dup = sum(r['duplicates'] for r in runs)
    runs_bad = sum(1 for r in runs if r['lost'] or r['duplicates'])
    zeros.append(dict(variant=v, runs=len(runs), records=recs, lost=lost, duplicates=dup,
                      lost_ci_per_record=clopper_pearson(lost, recs), dup_ci_per_record=clopper_pearson(dup, recs),
                      runs_with_violation=runs_bad, run_ci=clopper_pearson(runs_bad, len(runs))))

json.dump(dict(comparisons=comps, zeros=zeros), open(f'{out}/e0_summary.json', 'w'), indent=1)

fmt = lambda x, nd=4: f'{x:.{nd}f}'.replace('.', ',')
L = ['# E0 — comparações V2 × V3 com Hodges–Lehmann e Holm', '',
     'Diferença V3 − V2 (Hodges–Lehmann), IC exato, p bilateral e p ajustado por Holm sobre a família de 28.', '',
     '| Cenário | Métrica | n | HL (V3 − V2) | IC | p | p Holm |', '|---|---|---|---|---|---|---|']
for c in comps:
    nd = 4 if c['metric'] in ('procMsPerRecord', 'latP50') else 1
    L.append(f"| {c['scen']}{('/' + c['param']) if c['param'] else ''} | {c['metric']} | {c['nA']}+{c['nB']} | "
             f"{fmt(c['hl'], nd)} | [{fmt(c['ci'][0], nd)}; {fmt(c['ci'][1], nd)}] ({fmt(100 * c['conf'], 1)}%) | "
             f"{fmt(c['p'], 3)} | {fmt(c['p_holm'], 3)} |")
L += ['', '## Zeros da V3', '']
for z in zeros:
    recs = f"{z['records']:,}".replace(',', '.')
    L.append(f"- {z['runs']} execuções, {recs} registros: {z['lost']} perdas e {z['duplicates']} duplicatas. "
             f"Limite superior (95%) por registro: {fmt(100 * z['lost_ci_per_record'][1], 3)}%. "
             f"Execuções com alguma violação: {z['runs_with_violation']} (limite superior {fmt(100 * z['run_ci'][1], 1)}%).")
open(f'{out}/e0_tabelas.md', 'w').write('\n'.join(L) + '\n')
sig = [c for c in comps if c['p_holm'] < 0.05]
print(f"comparações: {len(comps)}; p < 0,05 sem correção: {sum(c['p'] < 0.05 for c in comps)}; com Holm: {len(sig)}")
for c in sig: print('  significativa após Holm:', c['scen'], c['param'], c['metric'], c['hl'], c['ci'])
print(json.dumps(zeros, indent=1))
