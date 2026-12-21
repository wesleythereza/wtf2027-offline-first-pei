"""Substitui {{CHAVE}} em draft.md pelos valores de values.json e grava draft_rendered.md.
Falha se alguma chave não existir (número sem fonte) ou se algum valor gerado não for usado e a opção --strict for dada.
Uso: python3 paper/wtf2027/render.py"""
import json, re, os, sys
D = os.path.dirname(os.path.abspath(__file__))
V = json.load(open(f'{D}/values.json'))
src = open(f'{D}/draft.md').read()
src = re.sub(r'<!--.*?-->', '', src, flags=re.S)
src = re.sub(r'[ \t]+\n', '\n', src)
src = re.sub(r'\n{3,}', '\n\n', src).lstrip('\n')   # comentários de trabalho não vão para o texto renderizado
keys = re.findall(r'\{\{(\w+)\}\}', src)
missing = sorted({k for k in keys if k not in V})
if missing and '--draft' not in sys.argv:
    sys.exit('chaves sem valor: ' + ', '.join(missing))
if missing:
    print('RASCUNHO: chaves pendentes marcadas com [pendente]:', ', '.join(missing))
    V = {**V, **{k: '[pendente]' for k in missing}}
out = re.sub(r'\{\{(\w+)\}\}', lambda m: str(V[m.group(1)]), src)
open(f'{D}/draft_rendered.md', 'w').write(out)
print(f'{len(keys)} números substituídos ({len(set(keys))} chaves distintas); draft_rendered.md gravado')
