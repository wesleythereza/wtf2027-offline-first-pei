#!/usr/bin/env python3
"""Resumo da E2 (aparelho ou emulador): integridade por cenário e limites superiores de Clopper–Pearson (95%, unilateral).
Uso: python3 field/e2_analysis.py field/runs/<rodada>/raw.jsonl [...]"""
import json, sys, collections, statistics as st

def cp_upper(k, n, alpha=0.05):
    """Limite superior unilateral de Clopper–Pearson; com k=0 tem forma fechada 1-alpha^(1/n)."""
    if n == 0: return None
    if k == 0: return 1 - alpha ** (1 / n)
    from scipy.stats import beta
    return beta.ppf(1 - alpha, k + 1, n - k)

rows = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]
g = collections.defaultdict(list)
for r in rows: g[(r['scenario'], r['n'])].append(r)
print('| Cenário | n | Ensaios | Registros | Perdidos | Duplicatas | Pendentes | Reentregues (absorvidos) | Encerramentos efetivos | p95 grav. (mediana, ms) | Drenagem (mediana, s) |')
print('|---|---|---|---|---|---|---|---|---|---|---|')
T = collections.Counter()
for (sc, n), v in sorted(g.items()):
    rec = sum(r['started'] for r in v); lost = sum(r['lost'] for r in v); dup = sum(r['duplicates'] for r in v)
    pend = sum(r['pendingAtEnd'] for r in v)
    red = [r.get('redelivered') for r in v]; red = sum(red) if all(x is not None for x in red) else None
    if 'effectiveKills' in v[0]: ek = sum(r['effectiveKills'] for r in v)
    elif sc == 'S5K': ek = len(v)            # rodada r2: só o primeiro encerramento encontra o processo vivo (ver PREREG)
    else: ek = sum(r['kills'] for r in v)
    p95 = [r['latP95'] for r in v if r.get('latP95') is not None]; dr = [r['drainMs'] / 1000 for r in v if r.get('drainMs') is not None]
    print(f"| {sc} | {n} | {len(v)} | {rec} | {lost} | {dup} | {pend} | {red if red is not None else 'n/d'} | {ek} | {st.median(p95):.1f} | {st.median(dr):.2f} |" if p95 else
          f"| {sc} | {n} | {len(v)} | {rec} | {lost} | {dup} | {pend} | {red if red is not None else 'n/d'} | {ek} | — | {st.median(dr):.2f} |")
    T.update(rec=rec, lost=lost, dup=dup, pend=pend, ek=ek, trials=len(v))
print()
print(f"Total: {T['trials']} ensaios, {T['rec']} registros, {T['lost']} perdidos, {T['dup']} duplicatas, {T['pend']} pendentes, {T['ek']} encerramentos efetivos.")
u = cp_upper(T['lost'], T['rec']); print(f"Limite superior (95%) da probabilidade de perda por registro: {u:.2e}")
u = cp_upper(T['dup'], T['rec']); print(f"Limite superior (95%) da probabilidade de duplicata por registro: {u:.2e}")
if T['ek']:
    fail = sum(1 for r in rows if (r.get('effectiveKills') or (r['scenario'] == 'S5K')) and (r['lost'] or r['duplicates'] or r['pendingAtEnd']))
    u = cp_upper(fail, T['ek']); print(f"Limite superior (95%) da probabilidade de falha por encerramento efetivo: {u:.2%}")
print("Aparelhos:", sorted({(r['model'], r['os']) for r in rows}))
