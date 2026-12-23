"""Gera values.json com todos os números citados no artigo do WTF 2027, a partir dos arquivos de resultado.
Nenhum número do texto deve ser digitado à mão: o rascunho usa {{CHAVE}} e render.py substitui.
Uso (a partir da raiz do repositório): python3 paper/wtf2027/build_values.py
Formato: inglês (ponto decimal, vírgula de milhar), porque o artigo é escrito em inglês."""
import json, math, re, glob, os, gzip

R = os.path.dirname(os.path.abspath(__file__)) + '/../..'
J = lambda p: json.load(open(f'{R}/{p}'))
V = {}
f1 = lambda x: f'{x:.1f}'
f2 = lambda x: f'{x:.2f}'
pct = lambda a, b, d=1: f'{100 * a / b:.{d}f}'
ub0 = lambda n: 1 - 0.05 ** (1 / n)   # limite superior unilateral exato de 95% com zero eventos em n (Clopper–Pearson)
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
V['E0_ZERO_UB_REC'] = f"{100 * ub0(z['records']):.4f}"
V['E0_ZERO_UB_RUN'] = f"{100 * ub0(z['runs']):.1f}"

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
    m = re.match(r'(m\d+)_', os.path.basename(log)).group(1).upper(); t = open(log).read()
    s = re.findall(r'(\d+) distinct states found', t)
    V[f'TLC_{m}_STATES'] = th(int(s[-1])) if s else '?'
    V[f'TLC_{m}_OK'] = 'no violation' if 'No error has been found' in t else 'violation'
    if 'is violated' in t:
        V[f'TLC_{m}_INV'] = re.search(r'Invariant (\w+) is violated', t).group(1)
        V[f'TLC_{m}_DEPTH'] = len(re.findall(r'^State \d+:', t, re.M))


# ---- E5b: modelo estendido (SyncPEIx) ----
for log in sorted(glob.glob(f'{R}/spec/results/x*.log')):
    m = os.path.basename(log).split('_')[0].upper(); t = open(log).read()
    s_ = re.findall(r'([\d,]+) distinct states found', t)
    V[f'TLCX_{m}_STATES'] = th(int(s_[-1].replace(',', ''))) if s_ else '?'
    V[f'TLCX_{m}_OK'] = 'no violation' if 'No error has been found' in t else ('violation' if 'violated' in t else 'unfinished')
    if V[f'TLCX_{m}_OK'] == 'unfinished':   # busca interrompida: relatar a profundidade alcançada, sem chamar de exaustiva
        lv = re.findall(r'Progress\((\d+)\)', t)
        V[f'TLCX_{m}_OK'] = f"no violation; complete to depth {int(lv[-1]) - 1}, then stopped" if lv else 'unfinished'   # Progress(n): níveis < n completos
    mi = re.search(r'Invariant (\w+) is violated', t) or re.search(r'Temporal property (\w+) was violated', t)
    if mi:
        V[f'TLCX_{m}_INV'] = mi.group(1)
        V[f'TLCX_{m}_DEPTH'] = len(re.findall(r'^State \d+:', t, re.M))
# ---- validação de traços ----
import tarfile
for name in ('memo', 'lote', 'semmemo', 'gc', 'gclote'):
    tf = tarfile.open(f'{R}/results_ext/trace/traces_{name}.tar.gz')
    mem = [m_ for m_ in tf.getmembers() if m_.isfile()]
    ev = sum(len([l for l in tf.extractfile(m_).read().decode().splitlines() if l.strip()]) for m_ in mem)
    V[f'TRACE_{name.upper()}_TRIALS'] = len(mem); V[f'TRACE_{name.upper()}_EVENTS'] = th(ev)
for lg in glob.glob(f'{R}/spec/trace/results/trace_*.log'):
    key = os.path.basename(lg)[len('trace_'):-4].upper(); t = open(lg).read()
    V[f'TV_{key}'] = 'accepted' if 'No error has been found' in t else ('rejected' if 'Deadlock reached' in t else ('invariant violated' if 'is violated' in t else '?'))

# memória viva com coleta por marca d'água (eventos "memo" dos traços com --gc=watermark)
for name in ('gc', 'gclote'):
    tf = tarfile.open(f'{R}/results_ext/trace/traces_{name}.tar.gz'); mx = []; nops = []; fenced = 0
    for m_ in tf.getmembers():
        if not m_.isfile(): continue
        E = [json.loads(l) for l in tf.extractfile(m_).read().decode().splitlines() if l.strip()]
        live = [e['live'] for e in E if e['k'] == 'memo']; mx.append(max(live) if live else 0)
        nops.append(sum(1 for e in E if e['k'] == 'op' and not e['replay'] and e['result'] != 'fenced'))
        fenced += sum(1 for e in E if e['k'] == 'op' and e['result'] == 'fenced')
    V[f'GC_{name.upper()}_MEMO_MAX'] = max(mx); V[f'GC_{name.upper()}_OPS_MAX'] = max(nops); V[f'GC_{name.upper()}_FENCED'] = fenced
    pr = [json.loads(l) for l in gzip.open(f'{R}/results_ext/trace/pei_{name}.jsonl.gz', 'rt')]
    V[f'GC_{name.upper()}_VIOL'] = sum((r.get('opViolations') or 0) + (r.get('unitViolations') or 0) + (r.get('opMissing') or 0) for r in pr)
    V[f'GC_{name.upper()}_CONV'] = f"{sum(r['devicesConverged'] == r['devices'] for r in pr)}/{len(pr)}"
V['GC_EVENTS'] = th(int(V['TRACE_GC_EVENTS'].replace(',', '')) + int(V['TRACE_GCLOTE_EVENTS'].replace(',', '')))
V['GC_TRIALS'] = V['TRACE_GC_TRIALS'] + V['TRACE_GCLOTE_TRIALS']
V['TV_GC_OK'] = 'accepted' if V.get('TV_GC') == V.get('TV_GCLOTE') == 'accepted' else 'NOT all accepted'

V['TV_OK'] = 'accepted' if V.get('TV_MEMO') == V.get('TV_LOTE') == 'accepted' else 'NOT all accepted'
V['TRACE_TRIALS_OK'] = V['TRACE_MEMO_TRIALS'] + V['TRACE_LOTE_TRIALS']
V['TRACE_EVENTS_OK'] = th(int(V['TRACE_MEMO_EVENTS'].replace(',', '')) + int(V['TRACE_LOTE_EVENTS'].replace(',', '')))

# ---- E2b: núcleo compartilhado sob a bancada ----
if os.path.exists(f'{R}/results_ext/e2b/e2b_summary.json'):
    e2 = J('results_ext/e2b/e2b_summary.json'); i = e2['integrity']
    V['E2B_TRIALS'] = i['trials']; V['E2B_RECORDS'] = th(i['records']); V['E2B_LOST'] = i['lost']; V['E2B_DUP'] = i['duplicates']
    V['E2B_KILLS'] = i['kills']; V['E2B_UNFINISHED'] = i['unfinished']
    V['E2B_UB_REC'] = f"{100 * ub0(i['records']):.4f}" if i['lost'] + i['duplicates'] == 0 else 'n/a'
    V['E2B_UB_TRIAL'] = f"{100 * ub0(i['trials']):.1f}"
    for pt in ('P1', 'P2', 'P3'):
        c = e2['control'][pt]; V[f'E2B_CTRL_{pt}'] = f"{c['trials_dup']}/{c['trials']}"; V[f'E2B_CTRL_{pt}_DUPS'] = th(c['dups'])
    V['E2B_COST_N'] = e2['costs_n']; V['E2B_COST_SIG'] = e2['costs_sig_holm']
    sig = [c for c in e2['costs'] if c['p_holm'] < 0.05]
    V['E2B_SIG_ALL_LAT'] = 'all' if sig and all(c['metric'].startswith('lat') for c in sig) else 'not all'
    if sig:
        V['E2B_LAT_HL_MIN'] = f"{min(c['hl'] for c in sig):.3f}"; V['E2B_LAT_HL_MAX'] = f"{max(c['hl'] for c in sig):.3f}"


# ---- E2 no emulador (Android 14, API 34): app real, outbox de registros; fora de H6.1/H6.2 (ver PREREG) ----
EMU = [f'{R}/field/runs/emulador-pixel8-api34-r2/raw.jsonl', f'{R}/field/runs/emulador-pixel8-api34-r3/raw.jsonl']
R4 = f'{R}/field/runs/emulador-pixel8-api34-r4/raw.jsonl'   # v8: S2 e S5D refeitos com o roteiro corrigido (A1)
if all(os.path.exists(f) for f in EMU):
    rows = [dict(json.loads(l), _run=('r2', 'r3')[i]) for i, f in enumerate(EMU) for l in open(f) if l.strip()]
    rows4 = [dict(json.loads(l), _run='r4') for l in open(R4) if l.strip()] if os.path.exists(R4) else []
    rows4 = [r for r in rows4 if r.get('status') == 'completed']
    main = [r for r in rows if r['scenario'] != 'S5K']            # S2, S3, S4, S5D; o S5K (morte na gravação) é relatado à parte
    r3 = [r for r in rows if 'redelivered' in r]
    eff = lambda r: [(a, r['started']) for a, al in zip(r.get('killAt', []), r.get('killAlive', [])) if a is not None and al]
    d5 = [r for r in rows if r['scenario'] == 'S5D']; kd = [x for r in d5 for x in eff(r)]; kw = [r for r in rows if r['scenario'] == 'S5K']
    rec = sum(r['started'] for r in main)
    V['EMU_TRIALS'] = len(main); V['EMU_RECORDS'] = th(rec)
    V['EMU_LOST'] = sum(r['lost'] for r in rows); V['EMU_DUP'] = sum(r['duplicates'] for r in rows); V['EMU_PEND'] = sum(r['pendingAtEnd'] for r in rows)
    V['EMU_OOO'] = sum(r['outOfOrder'] for r in rows)
    V['EMU_UB_REC'] = f"{100 * ub0(rec):.4f}"; V['EMU_UB_TRIAL'] = f"{100 * ub0(len(main)):.1f}"
    V['EMU_S5D_PLANNED'] = 200; V['EMU_S5D_TRIALS'] = len(d5); V['EMU_S5D_MISSING'] = 200 - len(d5)
    V['EMU_S5D_NOKILL'] = sum(1 for r in d5 if not eff(r)); V['EMU_S5D_KILLED'] = sum(1 for r in d5 if eff(r))
    V['EMU_KILLS_DRAIN'] = len(kd); V['EMU_UB_KILL'] = f"{100 * ub0(len(kd)):.2f}"; V['EMU_UB_KTRIAL'] = f"{100 * ub0(V['EMU_S5D_KILLED']):.1f}"
    fr = sorted(a / n for a, n in kd); V['EMU_KILL_FRAC_MIN'] = f"{100 * fr[0]:.0f}"; V['EMU_KILL_FRAC_MED'] = f"{100 * fr[len(fr) // 2]:.0f}"; V['EMU_KILL_FRAC_MAX'] = f"{100 * fr[-1]:.0f}"
    V['EMU_KILLS_WRITE'] = len(kw); V['EMU_S5K_RECORDS'] = th(sum(r['started'] for r in kw)); V['EMU_UB_WKILL'] = f"{100 * ub0(len(kw)):.0f}"
    V['EMU_REDELIV'] = th(sum(r['redelivered'] for r in r3)); V['EMU_REDELIV_TRIALS'] = f"{sum(1 for r in r3 if r['redelivered'] > 0)}/{len(r3)}"
    V['EMU_REDELIV_S4'] = th(sum(r['redelivered'] for r in r3 if r['scenario'] == 'S4')); V['EMU_REDELIV_S5D'] = th(sum(r['redelivered'] for r in r3 if r['scenario'] == 'S5D'))
    inj = lambda k: sum((r['injected'] or {}).get(k, 0) for r in r3)
    V['EMU_RESP_DROPS'] = th(inj('respDrop')); V['EMU_REQ_DROPS'] = th(inj('reqDrop')); V['EMU_REQ_DOWN'] = th(inj('reqDown')); V['EMU_FWD'] = th(inj('forwarded'))
    V['EMU_S4_TRIALS'] = sum(1 for r in rows if r['scenario'] == 'S4')
    # v7: ensaios S5D sem disparo — requisições recusadas durante a queda e encaminhadas depois (P2 do segundo parecer)
    nk = [r for r in d5 if not eff(r)]; kk = [r for r in d5 if eff(r)]
    V['EMU_NOKILL_REQDOWN'] = sorted({r['injected']['reqDown'] for r in nk}) == [0] and 'no' or 'some'
    V['EMU_KILL_REQDOWN_MIN'] = min(r['injected']['reqDown'] for r in kk); V['EMU_KILL_REQDOWN_MAX'] = max(r['injected']['reqDown'] for r in kk)
    fw = sorted({r['injected']['forwarded'] for r in nk}); V['EMU_NOKILL_FWD'] = fw[0] if len(fw) == 1 else f"{fw[0]}–{fw[-1]}"
    V['EMU_NOKILL_LOST'] = sum(r['lost'] + r['pendingAtEnd'] for r in nk)
    # v8 (parecer da v7, A1): ensaios sem queda efetiva por defeito do roteiro, e a rodada r4 com o roteiro corrigido
    s2old = [r for r in rows if r['_run'] == 'r2' and r['scenario'] == 'S2']
    V['EMU_S2_OLD'] = len(s2old); V['EMU_S2_OLD_DRAIN'] = f"{min(r['drainMs'] for r in s2old) / 1000:.1f}–{max(r['drainMs'] for r in s2old) / 1000:.1f}"
    V['EMU_S5D_NOOUT'] = len(nk); V['EMU_NOOUT_TOTAL'] = len(s2old) + len(nk)
    bat = lambda r: r['started'] / r['injected']['forwarded']
    nb = sorted({round(bat(r)) for r in nk}); V['EMU_NOOUT_BATCH'] = nb[0] if len(nb) == 1 else f"{nb[0]}–{nb[-1]}"
    V['EMU_RESUME_BATCH_MIN'] = f"{min(bat(r) for r in kk):.0f}"; V['EMU_RESUME_BATCH_MAX'] = f"{max(bat(r) for r in kk):.0f}"
    if rows4:
        V['EMU_R4_TRIALS'] = len(rows4); V['EMU_R4_VALID'] = sum(1 for r in rows4 if r.get('outageValid'))
        V['EMU_R4_ALLVALID'] = 'all' if V['EMU_R4_VALID'] == len(rows4) else f"{V['EMU_R4_VALID']} of the"
        V['EMU_R4_S2'] = sum(1 for r in rows4 if r['scenario'] == 'S2'); V['EMU_R4_S5D'] = sum(1 for r in rows4 if r['scenario'] == 'S5D')
        V['EMU_R4_REQDOWN_MIN'] = min(r['outage']['reqDown'] for r in rows4); V['EMU_R4_REQDOWN_MAX'] = max(r['outage']['reqDown'] for r in rows4)
        V['EMU_R4_LOST'] = sum(r['lost'] + r['duplicates'] + r['pendingAtEnd'] for r in rows4)
        fd = sorted(r['outage']['firstDeliveryAfterMs'] for r in rows4 if r['outage'].get('firstDeliveryAfterMs') is not None)
        V['EMU_R4_FIRST_MED'] = f"{fd[len(fd) // 2] / 1000:.1f}" if fd else '--'
        V['EMU_R4_MISSING'] = (30 + 50) - len(rows4)
    # totais com a r4 (substituem os da v7)
    allr = rows + rows4
    main = [r for r in allr if r['scenario'] != 'S5K']; rec = sum(r['started'] for r in main)
    V['EMU_TRIALS'] = len(main); V['EMU_RECORDS'] = th(rec)
    V['EMU_LOST'] = sum(r['lost'] for r in allr); V['EMU_DUP'] = sum(r['duplicates'] for r in allr); V['EMU_PEND'] = sum(r['pendingAtEnd'] for r in allr)
    V['EMU_UB_REC'] = f"{100 * ub0(rec):.4f}"; V['EMU_UB_TRIAL'] = f"{100 * ub0(len(main)):.1f}"
    d5a = [r for r in allr if r['scenario'] == 'S5D']; kda = [x for r in d5a for x in eff(r)]
    V['EMU_S5D_KILLED'] = sum(1 for r in d5a if eff(r)); V['EMU_KILLS_DRAIN'] = len(kda)
    V['EMU_UB_KILL'] = f"{100 * ub0(len(kda)):.2f}"; V['EMU_UB_KTRIAL'] = f"{100 * ub0(V['EMU_S5D_KILLED']):.1f}"
    fr = sorted(a / n for a, n in kda); V['EMU_KILL_FRAC_MIN'] = f"{100 * fr[0]:.0f}"; V['EMU_KILL_FRAC_MED'] = f"{100 * fr[len(fr) // 2]:.0f}"; V['EMU_KILL_FRAC_MAX'] = f"{100 * fr[-1]:.0f}"
    V['EMU_S5D_NOKILL_R4'] = sum(1 for r in rows4 if r['scenario'] == 'S5D' and not eff(r))
    # v9 (parecer da v8, P5): mortes efetivas e ensaios com morte por rodada do S5D
    for run in ('r3', 'r4'):
        d5r = [r for r in d5a if r['_run'] == run]
        V[f'EMU_KILLS_{run.upper()}'] = sum(len(eff(r)) for r in d5r); V[f'EMU_KILLED_{run.upper()}'] = sum(1 for r in d5r if eff(r))
    inst = [r for r in allr if 'redelivered' in r]
    V['EMU_REDELIV'] = th(sum(r['redelivered'] for r in inst))
    V['EMU_REDELIV_S4'] = th(sum(r['redelivered'] for r in inst if r['scenario'] == 'S4')); V['EMU_REDELIV_S5D'] = th(sum(r['redelivered'] for r in inst if r['scenario'] == 'S5D'))
    inj = lambda k: sum((r.get('injected') or {}).get(k, 0) for r in inst)
    V['EMU_RESP_DROPS'] = th(inj('respDrop')); V['EMU_REQ_DROPS'] = th(inj('reqDrop')); V['EMU_REQ_DOWN'] = th(inj('reqDown'))

# ---- pareceres pré-submissão: ablações do modelo, cerca, MV, E1 pareada, E6 por número de metas ----
fz = J('results_ext/fence/test_fence.json')
V['FENCE_OK'] = 'all six checks pass' if all(x['ok'] for x in fz) else 'a check FAILED'
pe = J('results_ext/e1/e1_paired.json')
for d in ('0.0', '0.3'):
    for g in ('single', 'batch'):
        x = pe[f'drop{d}_{g}']; k = f"PAIR_{int(float(d) * 100)}_{g.upper()}"
        V[k + '_EQ'] = f"{x['equal']}/{x['pairs']}"; V[k + '_LESS'] = x['mv_less']; V[k + '_MORE'] = x['mv_more']
        V[k + '_MEAN'] = f"{x['mean']:.2f}"; V[k + '_CI'] = f"[{x['ci_mean'][0]:.2f}, {x['ci_mean'][1]:.2f}]"
e1s = J('results_ext/e1/e1_summary.json')
for d in ('0.0', '0.3'):
    h = e1s[f'h54_drop{d}_single']; V[f"H54_{int(float(d) * 100)}_SINGLE_CI"] = f"[{h['ci'][0]:.2f}, {h['ci'][1]:.2f}]"
eg = J('results_ext/e6/e6_goals.json')
for r in eg['rows']:
    pk = {0.01: 'P1', 0.05: 'P5', 0.1: 'P10'}[r['p']]
    V[f"E6G_G{r['G']}_K{r['k']}_{pk}_VERM"] = f"{100 * r['verm']:.1f}"; V[f"E6G_G{r['G']}_K{r['k']}_{pk}_VERC"] = f"{100 * r['verc']:.1f}"
    V[f"E6G_G{r['G']}_K{r['k']}_{pk}_COND"] = f"{100 * r['verm_cond']:.1f}"
for G, v in eg['pmax_10pct_k2'].items(): V[f'E6G_PMAX_G{G}'] = f"{v:.4f}"
sw = J('results_ext/e6/e6_sweep_checked.json')
x = next(r for r in sw if r['p'] == 0.05 and r['k'] == 2 and r['policy'] == 'version' and r['gran'] == 'meta')
V['E6_COND_K2_SIM'] = f"{100 * x['trialsReview'] / x['trialsAnyEdit']:.1f}"
vc = {(r['p'], r['k']): r for r in sw if r['policy'] == 'version' and r['gran'] == 'field'}
vm = {(r['p'], r['k']): r for r in sw if r['policy'] == 'version' and r['gran'] == 'meta'}
gap = lambda k: [vm[(p, k)]['trialsReview'] - vc[(p, k)]['trialsReview'] for p in (0.01, 0.05, 0.1, 0.2, 0.5)]
mono = lambda g: all(b > a for a, b in zip(g, g[1:]))
V['E6_GAP_MONO_K2'] = 'grows' if mono(gap(2)) else 'does not grow monotonically'
V['E6_GAP_NONMONO_KS'] = ' and '.join(f'k = {k}' for k in (2, 3, 4) if not mono(gap(k))) or 'no team size'

# ---- v7: S7 refeito (bench/runs/s7v7): mesma carga em todas as linhas, estado final, cliente do núcleo, terceiro passo ----
# Substitui as chaves S7_*, PAIR_* e H54_* calculadas acima a partir das rodadas anteriores.
s7 = J('results_ext/e1/s7v9_summary.json')   # v9: linhas da v8 com o MV-F refeito (s7v9)
assert s7['seeds_paired'], 'as linhas do S7 v7 deveriam ter as mesmas sementes'
for key, r in s7['rows'].items():
    k = f'S7_{key}'
    V[k + '_LOST'] = f"{r['recvLost']}/{th(r['recvN'])}"
    V[k + '_FLOST'] = f"{r['finalLost']}/{th(r['finalN'])}"
    V[k + '_FUB'] = f"{r['finalUB']:.2f}" if r['finalUB'] is not None else '--'
    V[k + '_FALSE'] = f"{r['falseTrials']}/{r['trials']}"
    V[k + '_RETX'] = th(r['retx'])
    V[k + '_ATT'] = f2(r['attMean'])
    V[k + '_STALE'] = f"{r['stale']}/{r['staleN']}"
    V[k + '_PROP'] = f"{r['propApplied']}/{r['propTried']}"
    V[k + '_CONV'] = f"{r['converged']}/{r['trials']}"
    V[k + '_DBL'] = r['dbl']
    V[k + '_RECV'] = f"{r['recvLost']}/{th(r['recvN'])}"; V[k + '_RECVN'] = th(r['recvN'])
    V[k + '_KSTATE'] = th(r['keptState']); V[k + '_KACC'] = th(r['keptSeenAcc']); V[k + '_KATT'] = r['keptSeenAttempt']
    if r.get('metaFalseTrials') is not None: V[k + '_MFALSE'] = f"{r['metaFalseTrials']}/{r['trials']}"; V[k + '_MEPIS'] = th(r['metaEpisodes'])
    if r.get('resResent') is not None: V[k + '_RESENT'] = r['resResent']
for d in ('0.0', '0.3'):
    for g in ('single', 'batch', 'core_single', 'core_batch'):
        if f'drop{d}_{g}' not in s7['h54']: continue
        h = s7['h54'][f'drop{d}_{g}']; q = s7['paired'][f'drop{d}_{g}']
        kk = f"{int(float(d) * 100)}_{g.upper()}"
        V[f'H54_{kk}_HL'] = f"{h['hl']:.2f}"; V[f'H54_{kk}_CI'] = f"[{h['ci'][0]:.2f}, {h['ci'][1]:.2f}]"
        V[f'H54_{kk}_P'] = '< 0.001' if h['p'] < 0.001 else f"= {h['p']:.3f}"
        V[f'PAIR_{kk}_EQ'] = f"{q['equal']}/{q['pairs']}"; V[f'PAIR_{kk}_LESS'] = q['mv_less']; V[f'PAIR_{kk}_MORE'] = q['mv_more']
        V[f'PAIR_{kk}_MEAN'] = f"{q['mean']:.2f}"
        # v9 (parecer da v8, P10): intervalo arredondado para fora (−0,735 vira −0,74)
        V[f'PAIR_{kk}_CI'] = f"[{math.floor(q['ci_mean'][0] * 100 + 1e-9) / 100:.2f}, {math.ceil(q['ci_mean'][1] * 100 - 1e-9) / 100:.2f}]"
for key, r in s7['third'].items():
    k = f'T3_{key}'.upper()
    if key.endswith('_distinct'): V[k + '_EDITED'] = r['seedsEdited']; V[k + '_CONF'] = r['seedsWithConflict']; continue
    V[k + '_N'] = r['trials']; V[k + '_CONF'] = r['trialsWithConflict']; V[k + '_EDITED'] = r['trialsEdited']; V[k + '_EDITS'] = r['edits']
    V[k + '_FLOST'] = r['finalLost']; V[k + '_FN'] = r['finalN']; V[k + '_TLOST'] = r['trialsLost']; V[k + '_RECV'] = r['recvLost']
    V[k + '_ATT'] = f2(r['attMean']); V[k + '_OPEN'] = r['openAtEnd']; V[k + '_COORD'] = r['lostCoord'] if 'lostCoord' in r else None
    V[k + '_TARGET'] = r.get('lostTarget'); V[k + '_COLL'] = r.get('lostCollateral')
    if r.get('openAfterEdit') is not None: V[k + '_OPENAFTER'] = r['openAfterEdit']
for pol in ('MV', 'MF', 'VS'):
    for x, y in (('TARGET', 'lostTarget'), ('COLL', 'lostCollateral'), ('KACC', 'keptSeenAcc'), ('KATT', 'keptSeenAttempt'), ('KSTATE', 'keptState'), ('RECV', 'recvLost')):
        V[f'T3_{pol}_30_{x}_ALL'] = sum(s7['third'][f'{pol}_{v}_30'][y] for v in ('untouched', 'one', 'both'))
# v9 (parecer da v8, M1): metas que continuaram em revisão depois da edição do terceiro profissional. MV-F: medido (s7v9).
# MV-M: a escrita domina todos os irmãos da meta (0 por construção); VER-M: a edição vira alternativa (todas, por construção).
for pol in ('MV', 'MF', 'VS'):
    V[f'T3_{pol}_30_EDITS_ALL'] = sum(s7['third'][f'{pol}_{v}_30']['edits'] for v in ('untouched', 'one', 'both'))
    V[f'T3_{pol}_30_FN_ALL'] = th(sum(s7['third'][f'{pol}_{v}_30']['finalN'] for v in ('untouched', 'one', 'both')))
V['T3_MF_30_OPENAFTER_ALL'] = sum(s7['third'][f'MF_{v}_30']['openAfterEdit'] for v in ('untouched', 'one', 'both'))
assert V['T3_MV_30_EDITS_ALL'] == V['T3_MF_30_EDITS_ALL'] == V['T3_VS_30_EDITS_ALL'], 'as três políticas deveriam ver as mesmas edições'
V['T3_MF_30_FLOST_ALL'] = sum(s7['third'][f'MF_{v}_30']['finalLost'] for v in ('untouched', 'one', 'both'))
V['T3_MV_30_FLOST_ALL'] = sum(s7['third'][f'MV_{v}_30']['finalLost'] for v in ('untouched', 'one', 'both'))
V['T3_MV_30_EDITED_ALL'] = sum(s7['third'][f'MV_{v}_30']['trialsEdited'] for v in ('untouched', 'one', 'both'))
V['T3_MV_30_TLOST_ALL'] = sum(s7['third'][f'MV_{v}_30']['trialsLost'] for v in ('untouched', 'one', 'both'))
V['T3_VS_30_FLOST_ALL'] = sum(s7['third'][f'VS_{v}_30']['finalLost'] for v in ('untouched', 'one', 'both'))
V['T3_VS_30_EDITED_ALL'] = sum(s7['third'][f'VS_{v}_30']['trialsEdited'] for v in ('untouched', 'one', 'both'))
V['T3_VS_30_OPEN_ALL'] = sum(s7['third'][f'VS_{v}_30']['openAtEnd'] for v in ('untouched', 'one', 'both'))
V['T3_MV_30_OPEN_ALL'] = sum(s7['third'][f'MV_{v}_30']['openAtEnd'] for v in ('untouched', 'one', 'both'))
V['S7_TRIALS'] = s7['rows']['VS_30']['trials']
V['T3_MV_30_TLOST_PHRASE'] = 'every one of the' if V['T3_MV_30_TLOST_ALL'] == V['T3_MV_30_EDITED_ALL'] else f"{V['T3_MV_30_TLOST_ALL']} of the"
V['T3_VS_30_FLOST_WORD'] = 'none' if V['T3_VS_30_FLOST_ALL'] == 0 else f"{V['T3_VS_30_FLOST_ALL']} values" 
V['T3_TRIALS'] = s7['third']['MV_one_30']['trials']

# v10 (pareceres da v9): maior p que mantém a revisão da VER-M abaixo de 10%, por k e G, pela fórmula exata da Seção 5.3
def _rev(k, G, p):
    q = math.sqrt(p); a = (1 - q) ** k + k * q * (1 - q) ** (k - 1); return 1 - a ** G
def _pmax(k, G):
    lo, hi = 0.0, 1.0
    for _ in range(80):
        m = (lo + hi) / 2
        lo, hi = (m, hi) if _rev(k, G, m) < 0.10 else (lo, m)
    return lo
for k in (2, 3, 4):
    for G in (2, 5, 10):
        x = _pmax(k, G); V[f'E6_PMAX_K{k}_G{G}'] = f"{x:.3f}" if x >= 0.01 else f"{x:.4f}"
assert abs(_rev(2, 2, 0.05) - 0.0975) < 1e-3, 'fórmula da E6 diverge da Tabela 5'

pr = open(f'{R}/PREREG.md').read().split('## Desvios', 1)[1]
V['PREREG_DEVS'] = sum(1 for l in pr.splitlines() if l.startswith('- ') and not l.startswith('- Nota'))
# v10 (parecer da v9, P4): sinal de menos tipográfico (U+2212) nos números negativos, para não quebrar de linha nem
# parecer hífen ("-1.00" -> "−1.00"); só onde o hífen precede um dígito e não segue letra, dígito ou ponto
V = {k: (re.sub(r'(?<![\w.])-(?=\d)', '\u2212', v) if isinstance(v, str) else v) for k, v in V.items()}
json.dump(V, open(f'{R}/paper/wtf2027/values.json', 'w'), indent=1, sort_keys=True)
print(f'{len(V)} valores gravados em paper/wtf2027/values.json')
