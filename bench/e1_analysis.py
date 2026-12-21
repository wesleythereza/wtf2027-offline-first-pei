"""E1: resultados de H5.1–H5.5 a partir de S6 (pei_sim_ext.js), S7-MV (pei_harness_mv.js),
S7 publicado (results/pei_http.jsonl) e da medição de metadados em várias rodadas (e1_meta.js).
Uso: python3 e1_analysis.py <pasta results_ext/e1>"""
import sys, json
from stats import hodges_lehmann, mann_whitney, clopper_pearson

D = sys.argv[1]
s6 = json.load(open(f'{D}/s6_5pol.json'))
mv = {0.0: [json.loads(l) for l in open(f'{D}/s7_mv_drop0.jsonl')], 0.3: [json.loads(l) for l in open(f'{D}/s7_mv_drop03.jsonl')]}
ver = [json.loads(l) for l in open('results/pei_http.jsonl')]
rounds = json.load(open(f'{D}/e1_meta_rounds.json'))
vb = {0.0: [json.loads(l) for l in open(f'{D}/s7_verm_batch_drop0.jsonl')], 0.3: [json.loads(l) for l in open(f'{D}/s7_verm_batch_drop03.jsonl')]}
V = lambda idem, drop: [r for r in ver if r['idem'] == idem and r['unit'] == 'meta' and r['respDrop'] == drop]
pc = lambda a, b: f'{100 * a / b:.1f}'.replace('.', ',') if b else '—'
out = {}
L = ['# E1 — VER-M × MV-M', '']

# H5.1 / H5.2: S6
L += ['## S6 (10.000 ensaios por defasagem, carga pareada)', '',
      '| Política | Defasagem (s) | (i) perda de campo de autor único | (iii) descarte silencioso | (iv) preservação | (v) meta incoerente | Ensaios com revisão | Bytes de metadados por edição (1 rodada) |',
      '|---|---|---|---|---|---|---|---|']
name = {'lww-doc/field': 'LWW-D', 'lww-field/field': 'LWW-C', 'version/field': 'VER-C', 'version/meta': 'VER-M', 'mv/meta': 'MV-M'}
for r in s6:
    L.append(f"| {name[r['policy'] + '/' + r['gran']]} | {r['skew']} | {pc(r['singleLost'], r['single'])}% | {pc(r['concDiscardSilent'], r['conc'])}% | "
             f"{pc(r['concPreserved'], r['conc'])}% | {pc(r['metasIncoherent'], r['metasMixed'])}% | {pc(r['trialsReview'], r['trials'])}% | "
             f"{(str(round(r['metaBytes'] / r['sends'], 1)).replace('.', ',') if r['sends'] else '—')} |")
same = all(next(x for x in s6 if x['policy'] == 'mv' and x['skew'] == sk)['trialsReview'] ==
           next(x for x in s6 if x['policy'] == 'version' and x['gran'] == 'meta' and x['skew'] == sk)['trialsReview'] for sk in (0, -600, 600))
out['s6_mv_equals_verm_review'] = same

# S7: invariantes e H5.3 / H5.4
L += ['', '## S7 (200 ensaios por configuração, 5% de requisições perdidas, atraso 0–30 ms)', '',
      '| Política | Respostas perdidas | Edições finais perdidas | Ensaios com conflito falso | Retransmissões de edição | Tentativas de revisão por ensaio (média) | Resoluções que não fecharam a meta | Propagação aplicada | Convergência |',
      '|---|---|---|---|---|---|---|---|---|']
rows = []
for drop in (0.0, 0.3):
    M = mv[drop]; fin = sum(r['finals'] for r in M); lost = sum(r['lostEdits'] for r in M)
    rows.append(('MV-M', drop, f"{lost}/{fin}", f"{sum(r['falseConflicts'] > 0 for r in M)}/200", sum(r['editRetransmissions'] for r in M),
                 sum(r['reviewAttempts'] for r in M) / len(M), f"{sum(r['resolutionsLeftOpen'] for r in M)}/{sum(r['reviewAttempts'] for r in M)}",
                 f"{sum(r['propApplied'] for r in M)}/{sum(r['propTried'] for r in M)}", f"{sum(r['devicesConverged'] == r['devices'] for r in M)}/200"))
    out[f'mv_drop{drop}'] = dict(finals=fin, lost=lost, lost_ci=clopper_pearson(lost, fin), falseConflictTrials=sum(r['falseConflicts'] > 0 for r in M),
                                 dotClash=sum(r['dotClash'] for r in M), openAtEnd=sum(r['openAtEnd'] for r in M))
    for W, lab in ((V(1, drop), 'VER-M com memória, 1 operação por requisição (ERI-GO)'), (vb[drop], 'VER-M com memória, lote inteiro por requisição'), (V(0, drop), 'VER-M sem memória, 1 operação por requisição (ERI-GO)')):
        rows.append((lab, drop, f"{sum(r['opMissing'] for r in W)}/{sum(r['generated'] for r in W)} (operações)", f"{sum(r['falseConflicts'] > 0 for r in W)}/200",
                     (sum(r['editSends'] for r in W) - 4 * len(W)) if W is vb[drop] else sum(r['editRetransmissions'] for r in W),   # lote: 4 requisições necessárias por ensaio
                     sum(r['reviewAttempts'] for r in W) / len(W),
                     f"{sum(r['resGenuineStale'] for r in W)}/{sum(r['resolutionIds'] for r in W)}",
                     f"{sum(r['propApplied'] for r in W)}/{sum(r['propTried'] for r in W)}", f"{sum(r['devicesConverged'] == r['devices'] for r in W)}/200"))
out['s7_rows'] = [dict(policy=r[0], respDrop=r[1], lost=r[2], falseConflictTrials=r[3], editRetx=r[4], reviewAttemptsMean=r[5], staleRes=r[6], prop=r[7], converged=r[8]) for r in rows]
for r in rows:
    L.append(f"| {r[0]} | {int(r[1] * 100)}% | {r[2]} | {r[3]} | {r[4]} | {str(round(r[5], 2)).replace('.', ',')} | {r[6]} | {r[7]} | {r[8]} |")

L += ['', '## H5.4 — tentativas de revisão por ensaio, MV-M − VER-M (com memória)', '',
      'A comparação justa é com a VER-M em lote inteiro: o MV-M envia o estado da meta numa só mensagem.', '']
for drop in (0.0, 0.3):
    for W, lab in ((V(1, drop), '1 operação por requisição'), (vb[drop], 'lote inteiro')):
        A = [r['reviewAttempts'] for r in W]; B = [r['reviewAttempts'] for r in mv[drop]]
        est, (lo, hi), conf = hodges_lehmann(A, B); p = mann_whitney(A, B)
        out[f'h54_drop{drop}_{"batch" if W is vb[drop] else "single"}'] = dict(hl=est, ci=[lo, hi], p=p, meanVER=sum(A) / len(A), meanMV=sum(B) / len(B),
            staleVER=sum(r['resGenuineStale'] for r in W), resVER=sum(r['resolutionIds'] for r in W))
        L.append(f"- {int(drop * 100)}% de respostas perdidas, VER-M {lab}: média VER-M {sum(A) / len(A):.2f}, MV-M {sum(B) / len(B):.2f}; "
                 f"Hodges–Lehmann {est:.2f}, IC [{lo:.2f}; {hi:.2f}], p = {p:.3f}".replace('.', ','))
L += ['', '## H5.5 — bytes de metadados por edição ao longo das rodadas (p = 0,05; 1.000 ensaios)', '',
      '| Profissionais | Rodada 1 VER-M | Rodada 1 MV-M | Rodada 10 VER-M | Rodada 10 MV-M | Rodada 30 VER-M | Rodada 30 MV-M |', '|---|---|---|---|---|---|---|']
for r in rounds:
    v, m = r['verBytesPerEdit'], r['mvBytesPerEdit']; f = lambda x: str(round(x, 1)).replace('.', ',')
    L.append(f"| {r['k']} | {f(v[0])} | {f(m[0])} | {f(v[9])} | {f(m[9])} | {f(v[29])} | {f(m[29])} |")
json.dump(out, open(f'{D}/e1_summary.json', 'w'), indent=1)
open(f'{D}/e1_tabelas.md', 'w').write('\n'.join(L) + '\n')
print('\n'.join(L))
print(json.dumps(out, indent=1))
