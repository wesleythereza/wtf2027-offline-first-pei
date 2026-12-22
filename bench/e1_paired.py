"""H5.4 pareada (resposta aos pareceres): as rodadas de MV-M e VER-M do S7 usam as mesmas sementes por ensaio, então a unidade
de análise é o par (ensaio). Relata, por condição, a distribuição das diferenças MV − VER nas tentativas de revisão: média,
mediana, fração de pares iguais e IC 95% da média por bootstrap de pares (10.000 reamostras, semente fixa).
Saída: results_ext/e1/e1_paired.json"""
import json, random
D = '../results_ext/e1'
mv = {0.0: [json.loads(l) for l in open(f'{D}/s7_mv_drop0.jsonl')], 0.3: [json.loads(l) for l in open(f'{D}/s7_mv_drop03.jsonl')]}
vb = {0.0: [json.loads(l) for l in open(f'{D}/s7_verm_batch_drop0.jsonl')], 0.3: [json.loads(l) for l in open(f'{D}/s7_verm_batch_drop03.jsonl')]}
ver = [json.loads(l) for l in open('results/pei_http.jsonl')]
vs = {d: [r for r in ver if r['idem'] == 1 and r['unit'] == 'meta' and r['respDrop'] == d] for d in (0.0, 0.3)}
out = {}
for d in (0.0, 0.3):
    for g, V in (('single', vs[d]), ('batch', vb[d])):
        bm = {r['seed']: r for r in mv[d]}; pairs = [(bm[r['seed']]['reviewAttempts'], r['reviewAttempts']) for r in V if r['seed'] in bm]
        diff = [a - b for a, b in pairs]; n = len(diff)
        rnd = random.Random(20261222); boots = sorted(sum(rnd.choice(diff) for _ in range(n)) / n for _ in range(10000))
        s = sorted(diff)
        out[f'drop{d}_{g}'] = {'pairs': n, 'equal': sum(x == 0 for x in diff), 'mv_less': sum(x < 0 for x in diff), 'mv_more': sum(x > 0 for x in diff),
                               'mean': sum(diff) / n, 'median': s[n // 2], 'ci_mean': [boots[250], boots[9749]]}
json.dump(out, open(f'{D}/e1_paired.json', 'w'), indent=1)
for k, v in out.items(): print(k, v)
