"""v9 (23/12/2026, parecer da v8): igual a e1_s7v8.py, mas as linhas do MV-F (S7 e terceiro passo) vêm da rodada s7v9,
que registra também os episódios de revisão por meta (conflito falso por meta) e as metas que continuaram em revisão depois
da edição do terceiro profissional (thirdOpenAfter). As demais linhas são as da v8, sem alteração.
Uso: python3 e1_s7v9.py [pasta_v8] [pasta_v9]   (de bench/; padrões ../results_ext/e1/s7v8 e ../results_ext/e1/s7v9)
Saída: ../results_ext/e1/s7v9_summary.json e s7v9_tabelas.md

Documentação original (e1_s7v8.py):
S7 da v8 (bench/runs/s7v8, 22/12/2026, parecer da v7): como e1_s7v7.py, com o recebimento do MV-M sobre o mesmo
retrato do estado final (recvLost), a classificação dos valores mantidos (no estado; vistos numa resolução aceita; vistos
só em tentativa), a decomposição das perdas do terceiro passo em alvo e colaterais e o controle MV-F (registrador por campo
com revisão por meta). Limites superiores unilaterais (Clopper–Pearson, 95%) e o terceiro passo relatado por variante,
com o número de cargas distintas (as três variantes reutilizam as mesmas sementes).
Uso: python3 e1_s7v8.py [pasta]   (de bench/; padrão ../results_ext/e1/s7v8)   Saída: ../results_ext/e1/s7v9_summary.json e s7v9_tabelas.md"""
import json, random
from stats import hodges_lehmann, mann_whitney, clopper_pearson

import sys
D8 = sys.argv[1] if len(sys.argv) > 1 else '../results_ext/e1/s7v8'   # cópia versionada dos dados brutos de runs/s7v8
D9 = sys.argv[2] if len(sys.argv) > 2 else '../results_ext/e1/s7v9'   # linhas do MV-F refeitas (v9)
# v10 (parecer da v9): pasta de saída como 3º argumento; o padrão grava o resumo usado pelo artigo
OUTD = sys.argv[3] if len(sys.argv) > 3 else '../results_ext/e1'
import os
def L(f):   # junta f.jsonl e f_d30.jsonl (a segunda passada rodou 30% de perda em arquivo próprio)
    D = D9 if f.startswith('mvf') else D8
    rows = []
    for g in (f, f + '_d30'):
        if os.path.exists(f'{D}/{g}.jsonl'): rows += [json.loads(x) for x in open(f'{D}/{g}.jsonl')]
    return rows
cfgs = {'MV': 'mv', 'MF': 'mvf', 'VS': 'ver_ref_one_memo', 'VB': 'ver_ref_all_memo', 'VN': 'ver_ref_one_nomemo',
        'CS': 'ver_core_one_memo', 'CB': 'ver_core_all_memo'}
data = {k: L(f) for k, f in cfgs.items()}
pc = lambda a, b: round(100 * a / b, 2) if b else None
out = {'rows': {}, 'third': {}, 'h54': {}, 'paired': {}, 'seeds_paired': None}

# mesma carga: as sementes de todas as linhas coincidem por (queda, ensaio)
sd = {k: {(r['respDrop'], r['trial']): r['seed'] for r in v} for k, v in data.items()}
out['seeds_paired'] = all(sd[k][x] == sd['VS'][x] for k in sd for x in sd[k])

for k, rows in data.items():
    for drop in (0.0, 0.3):
        W = [r for r in rows if r['respDrop'] == drop]; n = len(W)
        if not n: continue
        if k in ('MV', 'MF'):
            recv_lost, recv_n = sum(r['recvLost'] for r in W), sum(r['finalsAll'] for r in W)
            fin_n = sum(r['finalsAll'] for r in W)
            stale, stale_n = sum(r['resolutionsLeftOpen'] for r in W), sum(r['reviewAttempts'] for r in W)
        else:
            recv_lost, recv_n = sum(r['opMissing'] for r in W), sum(r['generated'] for r in W)
            fin_n = sum(r['finals'] for r in W)
            stale, stale_n = sum(r['resGenuineStale'] for r in W), sum(r['resolutionIds'] for r in W)
        fin_lost = sum(r['finalLost'] for r in W)
        out['rows'][f'{k}_{int(drop * 100)}'] = dict(
            trials=n, recvLost=recv_lost, recvN=recv_n, finalLost=fin_lost, finalN=fin_n,
            finalUB=round(100 * (1 - 0.05 ** (1 / fin_n)), 2) if fin_lost == 0 else None,   # unilateral, 95%
            keptState=sum(r['keptState'] for r in W), keptSeenAcc=sum(r['keptSeenAcc'] for r in W), keptSeenAttempt=sum(r['keptSeenAttempt'] for r in W),
            falseTrials=sum(r['falseConflicts'] > 0 for r in W), retx=sum(r['editRetransmissions'] for r in W),
            attMean=sum(r['reviewAttempts'] for r in W) / n, stale=stale, staleN=stale_n,
            propApplied=sum(r['propApplied'] for r in W), propTried=sum(r['propTried'] for r in W),
            converged=sum(r['devicesConverged'] == r['devices'] for r in W),
            dbl=sum(r.get('doubleApplied', 0) for r in W),
            resResent=sum(r['resResentAfterApplied'] for r in W) if all('resResentAfterApplied' in r for r in W) else None,
            # v9: episódios de revisão por meta (só nas rodadas que os registram: MV-F da s7v9)
            metaEpisodes=sum(r['metaEpisodes'] for r in W) if all('metaEpisodes' in r for r in W) else None,
            metaFalseTrials=sum(r['metaFalseConflicts'] > 0 for r in W) if all('metaFalseConflicts' in r for r in W) else None)

# H5.4 e análise pareada: MV − VER-M (com memória), por ensaio
for drop in (0.0, 0.3):
    mv = {r['trial']: r for r in data['MV'] if r['respDrop'] == drop}
    for g, k in (('single', 'VS'), ('batch', 'VB'), ('core_single', 'CS'), ('core_batch', 'CB')):
        V = [r for r in data[k] if r['respDrop'] == drop]
        if not V: continue
        A = [r['reviewAttempts'] for r in V]; B = [mv[r['trial']]['reviewAttempts'] for r in V]
        est, (lo, hi), _ = hodges_lehmann(A, B); p = mann_whitney(A, B)
        out['h54'][f'drop{drop}_{g}'] = dict(hl=est, ci=[lo, hi], p=p)
        diff = [b - a for a, b in zip(A, B)]; n = len(diff)
        rnd = random.Random(20261222); boots = sorted(sum(rnd.choice(diff) for _ in range(n)) / n for _ in range(10000))
        out['paired'][f'drop{drop}_{g}'] = dict(pairs=n, equal=sum(x == 0 for x in diff), mv_less=sum(x < 0 for x in diff),
                                                mv_more=sum(x > 0 for x in diff), mean=sum(diff) / n, ci_mean=[boots[250], boots[9749]])

# terceiro passo
for pol, pre in (('MV', 'mv_third_'), ('MF', 'mvf_third_'), ('VS', 'ver_ref_one_memo_third_')):
    for v in ('untouched', 'one', 'both'):
        rows = L(pre + v)
        for drop in (0.0, 0.3):
            W = [r for r in rows if r['respDrop'] == drop]
            if not W: continue
            fn = (lambda r: r['finalsAll']) if pol in ('MV', 'MF') else (lambda r: r['finals'])
            lost = sum(r['finalLost'] for r in W); N = sum(fn(r) for r in W)
            out['third'][f'{pol}_{v}_{int(drop * 100)}'] = dict(
                trials=len(W), trialsWithConflict=sum(r['thirdMetas'] > 0 for r in W), metasInConflict=sum(r['thirdMetas'] for r in W),
                edits=sum(r['thirdEdits'] for r in W), trialsEdited=sum(r['thirdEdits'] > 0 for r in W),
                finalLost=lost, finalN=N, lostCoord=sum(r['finalLostCoord'] for r in W),
                trialsLost=sum(r['finalLost'] > 0 for r in W),
                lostPerEditedTrial=None, attMean=sum(r['reviewAttempts'] for r in W) / len(W),
                recvLost=sum((r['recvLost'] if pol in ('MV', 'MF') else r['opMissing']) for r in W),
                lostTarget=sum(r['lostTarget'] for r in W), lostCollateral=sum(r['lostCollateral'] for r in W),
                keptState=sum(r['keptState'] for r in W), keptSeenAcc=sum(r['keptSeenAcc'] for r in W), keptSeenAttempt=sum(r['keptSeenAttempt'] for r in W),
                seedsEdited=sorted(r['seed'] for r in W if r['thirdEdits'] > 0),
                openAtEnd=sum(r['openAtEnd'] for r in W),
                openAfterEdit=sum(r['thirdOpenAfter'] for r in W) if all('thirdOpenAfter' in r for r in W) else None, converged=sum(r['devicesConverged'] == r['devices'] for r in W))

# cargas distintas com conflito aberto e com edição no terceiro passo, na união das três variantes (MV-M)
for pol in ('MV', 'MF', 'VS'):
    seeds = set().union(*[set(out['third'][f'{pol}_{v}_30']['seedsEdited']) for v in ('untouched', 'one', 'both')])
    conf = set().union(*[set(r['seed'] for r in L(f"{dict(MV='mv_third_', MF='mvf_third_', VS='ver_ref_one_memo_third_')[pol]}{v}") if r['respDrop'] == 0.3 and r['thirdMetas'] > 0) for v in ('untouched', 'one', 'both')])
    out['third'][f'{pol}_distinct'] = dict(seedsEdited=len(seeds), seedsWithConflict=len(conf))
for k in list(out['third']):
    if not k.endswith('_distinct'): out['third'][k].pop('seedsEdited', None)
# v10: cardinalidade (200 ensaios por queda em cada linha, 100 por variante do terceiro passo) e oráculo por meta no MV-F
for key, r in out['rows'].items():
    assert r['trials'] == 200, f'{key}: {r["trials"]} ensaios, esperado 200'
    if key.startswith('MF_'): assert r.get('metaFalseTrials') is not None, f'{key}: falta metaFalseConflicts (rodada anterior à v9?)'
for key, r in out['third'].items():
    if not key.endswith('_distinct'): assert r['trials'] == 100, f'{key}: {r["trials"]} ensaios, esperado 100'
os.makedirs(OUTD, exist_ok=True)
json.dump(out, open(f'{OUTD}/s7v9_summary.json', 'w'), indent=1)
T = ['# S7 v9: linhas da v8 (results_ext/e1/s7v8) e MV-F refeito (results_ext/e1/s7v9)', '', f"Sementes pareadas em todas as linhas: {out['seeds_paired']}", '',
     '| Linha | Queda | Perdidas (recebimento) | Perdidas (estado final) | Conflito falso (MV-F: por meta) | Retransmissões | Tentativas de revisão | Resoluções obsoletas | Propagação | Convergência |',
     '|---|---|---|---|---|---|---|---|---|---|']
nm = {'MV': 'MV-M', 'MF': 'MV-F (por campo)', 'VS': 'VER-M memo, 1 op', 'VB': 'VER-M memo, lote', 'VN': 'VER-M sem memo, 1 op', 'CS': 'VER-M memo, 1 op, núcleo', 'CB': 'VER-M memo, lote, núcleo'}
for key, r in out['rows'].items():
    k, d = key.split('_')
    if r.get('metaFalseTrials') is not None: T.append(f"<!-- {key}: episódios por meta {r['metaEpisodes']}, ensaios com conflito falso por meta {r['metaFalseTrials']} -->")
    T.append(f"| {nm[k]} | {d}% | {r['recvLost']}/{r['recvN']} | {r['finalLost']}/{r['finalN']} | {(r['metaFalseTrials'] if k == 'MF' else r['falseTrials'])}/{r['trials']} | {r['retx']} | {r['attMean']:.2f} | {r['stale']}/{r['staleN']} | {r['propApplied']}/{r['propTried']} | {r['converged']}/{r['trials']} |")
T += ['', '## Terceiro passo', '', '| Política | Variante | Queda | Ensaios com conflito aberto | Ensaios editados | Valores perdidos (estado final) | Ensaios com perda | Perdidas (recebimento) | Tentativas de revisão | Abertos no fim |', '|---|---|---|---|---|---|---|---|---|---|']
for key, r in out['third'].items():
    if key.endswith('_distinct'): continue
    p, v, d = key.split('_')
    T.append(f"| {p} | {v} | {d}% | {r['trialsWithConflict']} | {r['trialsEdited']} | {r['finalLost']}/{r['finalN']} | {r['trialsLost']} | {r['recvLost']} | {r['attMean']:.2f} | {r['openAtEnd']} |")
T += ['', '## H5.4 e pareada (MV − VER-M)', '']
for key in out['h54']:
    h, q = out['h54'][key], out['paired'][key]
    T.append(f"- {key}: HL {h['hl']:.2f} [{h['ci'][0]:.2f}, {h['ci'][1]:.2f}], p={h['p']:.4f}; pares iguais {q['equal']}, MV menos {q['mv_less']}, MV mais {q['mv_more']}, média {q['mean']:.2f} [{q['ci_mean'][0]:.2f}, {q['ci_mean'][1]:.2f}]")
T += ['', '## Terceiro passo: decomposição e cargas distintas', '']
for key, r in out['third'].items():
    if key.endswith('_distinct'): T.append(f"- {key}: {r}"); continue
    T.append(f"- {key}: perdidos {r['finalLost']} = alvo {r['lostTarget']} + colaterais {r['lostCollateral']}; mantidos no estado {r['keptState']}, vistos em resolução aceita {r['keptSeenAcc']}, vistos só em tentativa {r['keptSeenAttempt']}; metas em revisão depois da edição: {r.get('openAfterEdit')} de {r['edits']}")
open(f'{OUTD}/s7v9_tabelas.md', 'w').write('\n'.join(T) + '\n')
print('\n'.join(T))
