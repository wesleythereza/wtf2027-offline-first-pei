"""Gera values.json com todos os números citados no artigo do WTF 2027, a partir dos arquivos de resultado.
Nenhum número do texto deve ser digitado à mão: o rascunho usa {{CHAVE}} e render.py substitui.
Uso (a partir da raiz do repositório): python3 paper/wtf2027/build_values.py
Formato: inglês (ponto decimal, vírgula de milhar), porque o artigo é escrito em inglês."""
import json, re, glob, os

R = os.path.dirname(os.path.abspath(__file__)) + '/../..'
J = lambda p: json.load(open(f'{R}/{p}'))
V = {}
f1 = lambda x: f'{x:.1f}'
f2 = lambda x: f'{x:.2f}'
pct = lambda a, b, d=1: f'{100 * a / b:.{d}f}'
th = lambda n: f'{n:,}'

# ---- ERI-GO (valores publicados, ramo congelado) ----
eg = J('bench/results/values.json')
V['ERIGO_RUNS'] = eg['RUNS_ALL']; V['ERIGO_PEI_TRIALS'] = eg['PEI_TRIALS']; V['ERIGO_RUNS_V3'] = eg['RUNS_V3']

# ---- E0: reanálise estatística ----
e0 = J('results_ext/e0/e0_summary.json')
C = e0['comparisons']
V['E0_N'] = len(C)
V['E0_SIG_RAW'] = sum(c['p'] < 0.05 for c in C)
V['E0_SIG_HOLM'] = sum(c['p_holm'] < 0.05 for c in C)
sig = [c for c in C if c['p_holm'] < 0.05]
for i, c in enumerate(sorted(sig, key=lambda c: c['scen'] + c['param'])):
    V[f'E0_S{i}_SCEN'] = c['scen'] + (f" with {int(round(float(c['param'].replace('resp', '')) * 100))}% of responses lost" if c['param'].startswith('resp') else (f"/{c['param']}" if c['param'] else ''))
    V[f'E0_S{i}_METRIC'] = c['metric']
    V[f'E0_S{i}_HL'] = f"{c['hl']:.4f}"; V[f'E0_S{i}_CI'] = f"[{c['ci'][0]:.4f}, {c['ci'][1]:.4f}]"
    V[f'E0_S{i}_P'] = f"{c['p_holm']:.3f}"
    V[f'E0_S{i}_MED'] = f"{c['medV2']:.3f}"
z = e0['zeros'][0]
V['E0_ZERO_RUNS'] = z['runs']; V['E0_ZERO_RECORDS'] = th(z['records'])
V['E0_ZERO_UB_REC'] = f"{100 * z['lost_ci_per_record'][1]:.3f}"
V['E0_ZERO_UB_RUN'] = f"{100 * z['run_ci'][1]:.1f}"

# ---- E1: S6 com cinco políticas ----
s6 = J('results_ext/e1/s6_5pol.json')
name = {'lww-doc/field': 'LWWD', 'lww-field/field': 'LWWC', 'version/field': 'VERC', 'version/meta': 'VERM', 'mv/meta': 'MVM'}
for r in s6:
    if r['skew'] != 0: continue
    k = name[r['policy'] + '/' + r['gran']]
    V[f'S6_{k}_SINGLE'] = pct(r['singleLost'], r['single'])
    V[f'S6_{k}_DISCARD'] = pct(r['concDiscardSilent'], r['conc'])
    V[f'S6_{k}_PRES'] = pct(r['concPreserved'], r['conc'])
    V[f'S6_{k}_INCOH'] = pct(r['metasIncoherent'], r['metasMixed'])
    V[f'S6_{k}_REVIEW'] = pct(r['trialsReview'], r['trials'])
    V[f'S6_{k}_BYTES'] = f1(r['metaBytes'] / r['sends']) if r['sends'] else '--'
V['S6_TRIALS'] = th(s6[0]['trials'])
e1 = J('results_ext/e1/e1_summary.json')
V['S6_MV_EQ_VERM'] = 'identical' if e1['s6_mv_equals_verm_review'] else 'different'

# ---- E1: S7 ----
lab = {'MV-M': 'MV', 'VER-M com memória, 1 operação por requisição (ERI-GO)': 'VS', 'VER-M com memória, lote inteiro por requisição': 'VB',
       'VER-M sem memória, 1 operação por requisição (ERI-GO)': 'VN'}
for r in e1['s7_rows']:
    k = f"S7_{lab[r['policy']]}_{int(r['respDrop'] * 100)}"
    V[k + '_LOST'] = r['lost'].split(' ')[0]
    V[k + '_FALSE'] = r['falseConflictTrials']
    V[k + '_RETX'] = th(r['editRetx'])
    V[k + '_ATT'] = f2(r['reviewAttemptsMean'])
    V[k + '_STALE'] = r['staleRes']
    V[k + '_PROP'] = r['prop']
    V[k + '_CONV'] = r['converged']
for d in ('0.0', '0.3'):
    for g in ('single', 'batch'):
        h = e1[f'h54_drop{d}_{g}']; k = f"H54_{int(float(d) * 100)}_{g.upper()}"
        V[k + '_HL'] = f"{h['hl']:.2f}"; V[k + '_CI'] = f"[{h['ci'][0]:.2f}, {h['ci'][1]:.2f}]"
        V[k + '_P'] = '< 0.001' if h['p'] < 0.001 else f"= {h['p']:.3f}"

# ---- E1: metadados ao longo das rodadas ----
for r in J('results_ext/e1/e1_meta_rounds.json'):
    for i in (0, 9, 29):
        V[f"META_K{r['k']}_R{i + 1}_VER"] = f1(r['verBytesPerEdit'][i]); V[f"META_K{r['k']}_R{i + 1}_MV"] = f1(r['mvBytesPerEdit'][i])
    V['META_P'] = r['p']; V['META_TRIALS'] = th(r['trials']); V['META_ROUNDS'] = r['rounds']

# ---- E6: custo de revisão ----
e6 = J('results_ext/e6/e6_sweep_checked.json')
pol = {'version/field': 'VERC', 'version/meta': 'VERM', 'mv/meta': 'MVM'}
miss = 0; pts = 0
for r in e6:
    k = f"E6_{pol[r['policy'] + '/' + r['gran']]}_P{int(round(r['p'] * 100))}_K{r['k']}"
    V[k] = pct(r['trialsReview'], r['trials'], 2); V[k + '_CI'] = f"[{100 * r['ci'][0]:.2f}, {100 * r['ci'][1]:.2f}]"
    V[k + '_EXACT'] = f"{100 * r['exact']:.2f}"
    if r['policy'] != 'mv':
        pts += 1; miss += not (r['ci'][0] <= r['exact'] <= r['ci'][1])
V['E6_TRIALS'] = th(e6[0]['trials']); V['E6_POINTS'] = pts; V['E6_MISS'] = miss
mv_eq = all(next(x for x in e6 if x['policy'] == 'mv' and x['p'] == r['p'] and x['k'] == r['k'])['trialsReview'] == r['trialsReview']
            for r in e6 if r['policy'] == 'version' and r['gran'] == 'meta')
V['E6_MV_EQ_VERM'] = 'identical' if mv_eq else 'different'

# ---- E5: TLC ----
for log in sorted(glob.glob(f'{R}/spec/results/m*.log')):
    m = os.path.basename(log)[:2].upper(); t = open(log).read()
    s = re.findall(r'(\d+) distinct states found', t)
    V[f'TLC_{m}_STATES'] = th(int(s[-1])) if s else '?'
    V[f'TLC_{m}_OK'] = 'no violation' if 'No error has been found' in t else 'violation'
    if 'is violated' in t:
        V[f'TLC_{m}_INV'] = re.search(r'Invariant (\w+) is violated', t).group(1)
        V[f'TLC_{m}_DEPTH'] = len(re.findall(r'^State \d+:', t, re.M))


# ---- E2b: núcleo compartilhado sob a bancada ----
if os.path.exists(f'{R}/results_ext/e2b/e2b_summary.json'):
    e2 = J('results_ext/e2b/e2b_summary.json'); i = e2['integrity']
    V['E2B_TRIALS'] = i['trials']; V['E2B_RECORDS'] = th(i['records']); V['E2B_LOST'] = i['lost']; V['E2B_DUP'] = i['duplicates']
    V['E2B_KILLS'] = i['kills']; V['E2B_UNFINISHED'] = i['unfinished']
    V['E2B_UB_REC'] = f"{100 * i['ub_record']:.3f}" if i['ub_record'] is not None else 'n/a'
    V['E2B_UB_TRIAL'] = f"{100 * i['ub_trial']:.1f}"
    for pt in ('P1', 'P2', 'P3'):
        c = e2['control'][pt]; V[f'E2B_CTRL_{pt}'] = f"{c['trials_dup']}/{c['trials']}"; V[f'E2B_CTRL_{pt}_DUPS'] = th(c['dups'])
    V['E2B_COST_N'] = e2['costs_n']; V['E2B_COST_SIG'] = e2['costs_sig_holm']
    sig = [c for c in e2['costs'] if c['p_holm'] < 0.05]
    V['E2B_SIG_ALL_LAT'] = 'all' if sig and all(c['metric'].startswith('lat') for c in sig) else 'not all'
    if sig:
        V['E2B_LAT_HL_MIN'] = f"{min(c['hl'] for c in sig):.3f}"; V['E2B_LAT_HL_MAX'] = f"{max(c['hl'] for c in sig):.3f}"

json.dump(V, open(f'{R}/paper/wtf2027/values.json', 'w'), indent=1, sort_keys=True)
print(f'{len(V)} valores gravados em paper/wtf2027/values.json')
