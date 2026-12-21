"""Converte traços do servidor (bench/pei_server.js --trace) em um módulo TLA+ com a constante Traces.
Uso: python3 traces_to_tla.py <saida/TraceData.tla> <trace1.jsonl> [trace2.jsonl ...]"""
import sys, json

def val(v):
    if isinstance(v, bool): return 'TRUE' if v else 'FALSE'
    if isinstance(v, int): return str(v)
    if isinstance(v, (float,)): return str(int(v))
    return '"' + str(v).replace('\\', '\\\\').replace('"', '\\"') + '"'

out, files = sys.argv[1], sys.argv[2:]
traces = []
devs = set()
for f in files:
    evs = [json.loads(l) for l in open(f) if l.strip()]
    if not evs: continue
    recs = ['[' + ', '.join(f'{k} |-> {val(v)}' for k, v in e.items()) + ']' for e in evs]
    traces.append('<<' + ',\n    '.join(recs) + '>>')
    devs.update(e['dev'] for e in evs if 'dev' in e)
with open(out, 'w') as fo:
    fo.write('---- MODULE TraceData ----\nEXTENDS Sequences\n')
    fo.write(f'\\* {len(traces)} ensaios, {sum(t.count("[k |->") for t in traces)} eventos\n')
    fo.write('Devs == {' + ', '.join(val(d) for d in sorted(devs)) + '}\n')
    fo.write('Traces == <<\n  ' + ',\n  '.join(traces) + '\n>>\n====\n')
print(f'{len(traces)} ensaios gravados em {out}')
