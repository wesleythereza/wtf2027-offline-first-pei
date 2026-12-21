"""E3: converte o CSV da sonda (probe.js) num roteiro de reprodução com tc netem e resume o traço.

Cada intervalo entre duas sondagens vira um passo: sem resposta -> perda de 100% (rede fora);
com resposta -> atraso igual a metade do RTT medido (aplicado na saída do servidor) e perda 0%.
Uso: python3 trace_to_netem.py sonda.csv roteiro.csv [--speedup 1]
Saída: roteiro.csv (duração_ms, perda_%, atraso_ms) e um resumo do traço no terminal.
"""
import sys, csv, statistics

src, dst = sys.argv[1], sys.argv[2]
speed = float(sys.argv[sys.argv.index('--speedup') + 1]) if '--speedup' in sys.argv else 1.0
rows = [r for r in csv.DictReader(open(src))]
rows.sort(key=lambda r: int(r['ts_ms']))
steps = []
for a, b in zip(rows, rows[1:]):
    dur = (int(b['ts_ms']) - int(a['ts_ms'])) / speed
    if a['ok'] == '1':
        steps.append((round(dur), 0, round(float(a['rtt_ms']) / 2)))
    else:
        steps.append((round(dur), 100, 0))
with open(dst, 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['dur_ms', 'loss_pct', 'delay_ms']); w.writerows(steps)
total = sum(s[0] for s in steps)
down = sum(s[0] for s in steps if s[1] == 100)
outages, cur = [], 0
for s in steps:
    if s[1] == 100: cur += s[0]
    elif cur: outages.append(cur); cur = 0
if cur: outages.append(cur)
rtts = [float(r['rtt_ms']) for r in rows if r['ok'] == '1']
print(f'sondagens: {len(rows)}; duração: {total / 3.6e6:.1f} h; fração sem rede: {100 * down / max(total, 1):.1f}%')
if outages: print(f'quedas: {len(outages)}; mediana {statistics.median(outages) / 1000:.0f} s; máxima {max(outages) / 1000:.0f} s')
if rtts: print(f'RTT: mediana {statistics.median(rtts):.0f} ms; p95 {sorted(rtts)[int(0.95 * (len(rtts) - 1))]:.0f} ms')
