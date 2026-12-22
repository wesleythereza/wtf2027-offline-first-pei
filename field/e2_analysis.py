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

allrows = [json.loads(l) for f in sys.argv[1:] for l in open(f) if l.strip()]
failed = [r for r in allrows if r.get('status') == 'failed']; rows = [r for r in allrows if r.get('status', 'completed') == 'completed']
g = collections.defaultdict(list)
for r in rows: g[(r['scenario'], r['n'])].append(r)
print('| Cenário | n | Ensaios | Registros | Perdidos | Duplicatas | Pendentes | Reentregues (absorvidos) | Encerramentos efetivos | p95 grav. (mediana, ms) | Drenagem (mediana, s) |')
print('|---|---|---|---|---|---|---|---|---|---|---|')
T = collections.Counter()
for (sc, n), v in sorted(g.items()):
    rec = sum(r['started'] for r in v); lost = sum(r['lost'] for r in v); dup = sum(r['duplicates'] for r in v)
    pend = sum(r['pendingAtEnd'] for r in v)
    red = [r.get('redelivered') for r in v]; red = sum(red) if all(x is not None for x in red) else None
    if 'killAt' in v[0] and 'killAlive' in v[0]:
        # efetivo = o roteiro de fato encerrou o processo (killAt não nulo) e ele estava vivo
        ek = sum(1 for r in v for a, al in zip(r['killAt'], r['killAlive']) if a is not None and al)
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
    killed = lambda r: (r['scenario'] == 'S5K') or any(a is not None and al for a, al in zip(r.get('killAt', []), r.get('killAlive', [])))
    fail = sum(1 for r in rows if killed(r) and (r['lost'] or r['duplicates'] or r['pendingAtEnd']))
    u = cp_upper(fail, T['ek']); print(f"Limite superior (95%) da probabilidade de falha por encerramento efetivo: {u:.2%}")
ka = [(a, r['started']) for r in rows for a, al in zip(r.get('killAt', []), r.get('killAlive', [])) if a is not None and al]
if ka:
    fr = sorted(a / n for a, n in ka)
    print(f"Fração já entregue no instante do encerramento: mín {fr[0]:.2f}, mediana {fr[len(fr)//2]:.2f}, máx {fr[-1]:.2f} (n={len(fr)})")
nk = [r for r in rows if 'killAt' in r and r['killAt'] and all(a is None for a in r['killAt'])]
if nk: print(f"Ensaios S5D sem nenhum encerramento disparado (contam só como integridade): {len(nk)}")
# v8 (parecer da v7, A1): validade da queda, quando o roteiro a registra
ov = [r for r in rows if r.get('outageValid') is not None]
if ov:
    bad = [r for r in ov if not r['outageValid']]
    rd = [r['outage']['reqDown'] for r in ov]
    fd = sorted(r['outage']['firstDeliveryAfterMs'] for r in ov if r['outage'].get('firstDeliveryAfterMs') is not None)
    print(f"Ensaios com queda verificada (requisições recusadas e nada entregue antes de religar): {len(ov) - len(bad)} de {len(ov)}; recusadas por ensaio {min(rd)}–{max(rd)}"
          + (f"; primeira entrega após religar: mediana {fd[len(fd) // 2] / 1000:.1f} s" if fd else ''))
    for r in bad: print(f"  sem queda efetiva: {r['scenario']} n={r['n']} rep={r['rep']} ({r['outage']})")
if failed: print(f"Ensaios que falharam no roteiro (linha de falha registrada): {len(failed)}")
print("Aparelhos:", sorted({(r['model'], r['os']) for r in rows}))
