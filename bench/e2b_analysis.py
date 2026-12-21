"""E2b: integridade do núcleo compartilhado (core/) sob a bancada completa e custos contra client.js na mesma máquina.
Uso (em bench/): python3 e2b_analysis.py runs/e2b/raw.jsonl runs/e2b_control/raw.jsonl runs/e2b_base/raw.jsonl ../results_ext/e2b
"""
import sys, json, os
from collections import defaultdict
from stats import hodges_lehmann, mann_whitney, holm, clopper_pearson

core_f, ctrl_f, base_f, out = sys.argv[1:5]
os.makedirs(out, exist_ok=True)
load = lambda f: [json.loads(l) for l in open(f)]
core, ctrl, base = load(core_f), load(ctrl_f), load(base_f)
key = lambda r: (r['scenario'], r.get('param') or '', r['n'])
S = {}
L = ['# E2b — núcleo compartilhado (core/) sob a bancada', '']

# H2b.1: integridade
recs = sum(r['started'] for r in core); lost = sum(r['lost'] for r in core); dup = sum(r['duplicates'] for r in core)
ooo = sum(r['outOfOrder'] for r in core); unfinished = sum(not r['finished'] for r in core)
viol = sum((r['lost'] > 0 or r['duplicates'] > 0) for r in core)
S['integrity'] = dict(trials=len(core), records=recs, lost=lost, duplicates=dup, outOfOrder=ooo, unfinished=unfinished,
                      kills=sum(r['kills'] for r in core), trials_with_violation=viol,
                      ub_record=clopper_pearson(0, recs)[1] if lost + dup == 0 else None,
                      ub_trial=clopper_pearson(viol, len(core))[1])
L += ['## H2b.1 — integridade', '', '| Cenário | Ensaios | Registros | Perdidos | Duplicatas | Fora de ordem | Encerramentos | Terminou |', '|---|---|---|---|---|---|---|---|']
g = defaultdict(list)
for r in core: g[key(r)].append(r)
for k in sorted(g):
    R = g[k]
    L.append(f"| {k[0]}{'/' + k[1] if k[1] else ''} n={k[2]} | {len(R)} | {sum(r['started'] for r in R)} | {sum(r['lost'] for r in R)} | "
             f"{sum(r['duplicates'] for r in R)} | {sum(r['outOfOrder'] for r in R)} | {sum(r['kills'] for r in R)} | {sum(r['finished'] for r in R)}/{len(R)} |")
i = S['integrity']
L += ['', f"Total: {i['trials']} ensaios, {i['records']} registros, {i['lost']} perdidos, {i['duplicates']} duplicatas, {i['kills']} encerramentos forçados. "
      f"Limite superior (95%): {100 * i['ub_record']:.4f}% por registro, {100 * i['ub_trial']:.1f}% por ensaio." if i['ub_record'] is not None else
      f"VIOLAÇÕES: {i['lost']} perdidos, {i['duplicates']} duplicatas em {viol} ensaios.", '']

# H2b.2: controle de sensibilidade
L += ['## H2b.2 — controle (mesmo cliente, servidor sem deduplicação, S5P)', '', '| Ponto | Ensaios com duplicata | Duplicatas |', '|---|---|---|']
S['control'] = {}
for pt in ('P1', 'P2', 'P3'):
    R = [r for r in ctrl if r.get('param') == pt]
    d = sum(r['duplicates'] > 0 for r in R)
    S['control'][pt] = dict(trials=len(R), trials_dup=d, dups=sum(r['duplicates'] for r in R))
    L.append(f"| {pt} | {d}/{len(R)} | {sum(r['duplicates'] for r in R)} |")
S['control_pass'] = S['control']['P2']['trials_dup'] >= 8
L += ['', f"H2b.2 {'confirmada' if S['control_pass'] else 'NÃO confirmada'}: P2 com duplicatas em {S['control']['P2']['trials_dup']} de {S['control']['P2']['trials']} ensaios.", '']

# custos: núcleo × client.js, mesma máquina
L += ['## Custos — núcleo (B) × client.js (A), mesma máquina; diferença B − A', '',
      '| Cenário | Métrica | Mediana A | Mediana B | HL | IC 95% | p | p (Holm) |', '|---|---|---|---|---|---|---|---|']
metrics = [('latP50', 'latência local p50 (ms)'), ('latP95', 'latência local p95 (ms)'), ('drainMs', 'drenagem (ms)'), ('requests', 'requisições'),
           ('procPerRec', 'processamento no servidor por registro (ms)')]
for r in core + base: r['procPerRec'] = r['procMsTotal'] / r['recordsIn'] if r.get('recordsIn') else None
gb = defaultdict(list)
for r in base: gb[key(r)].append(r)
rows = []
for k in sorted(gb):
    A_ = gb[k]; B_ = g.get(k, [])
    if not B_: continue
    for m, lab in metrics:
        a = [r[m] for r in A_ if r.get(m) is not None]; b = [r[m] for r in B_ if r.get(m) is not None]
        if len(a) < 3 or len(b) < 3: continue
        est, (lo, hi), conf = hodges_lehmann(a, b); p = mann_whitney(a, b)
        med = lambda x: sorted(x)[len(x) // 2] if len(x) % 2 else sum(sorted(x)[len(x) // 2 - 1:len(x) // 2 + 1]) / 2
        rows.append(dict(scen=f"{k[0]}{'/' + k[1] if k[1] else ''} n={k[2]}", metric=m, label=lab, medA=med(a), medB=med(b), hl=est, ci=[lo, hi], p=p))
ph = holm([r['p'] for r in rows])
for r, q in zip(rows, ph):
    r['p_holm'] = q
    L.append(f"| {r['scen']} | {r['label']} | {r['medA']:.3f} | {r['medB']:.3f} | {r['hl']:.3f} | [{r['ci'][0]:.3f}; {r['ci'][1]:.3f}] | {r['p']:.3f} | {q:.3f} |")
S['costs'] = rows
S['costs_n'] = len(rows); S['costs_sig_holm'] = sum(r['p_holm'] < 0.05 for r in rows)
L += ['', f"{S['costs_sig_holm']} de {len(rows)} comparações com p < 0,05 após Holm."]
json.dump(S, open(f'{out}/e2b_summary.json', 'w'), indent=1)
open(f'{out}/e2b_tabelas.md', 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
