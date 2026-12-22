"""Gera o artigo no formato da SBC (.docx) a partir de draft_rendered.md.
Regras do template (sbc_template.doc): A4, coluna única, margens 3,5 (sup.), 2,5 (inf.) e 3,0 cm (laterais), sem cabeçalho,
rodapé nem número de página; Times 12 com 6 pt antes do parágrafo; primeira linha recuada 1,27 cm, exceto o primeiro
parágrafo da seção; título 16 pt negrito centralizado; autores 12 pt negrito; endereço 12 pt; e-mail Courier New 10;
abstract recuado 0,8 cm dos dois lados; seção 13 pt negrito; subseção 12 pt negrito; legendas Helvetica 10 negrito,
tabela com legenda acima e figura com legenda abaixo; referências com 6 pt antes e recuo deslocado de 0,5 cm.
Uso (na raiz do repositório): python3 paper/wtf2027/sbc/build_docx.py <versão>   (ex.: v3)
Cada versão sai com nome próprio (WTF2027_offline-first_PEI_<versão>.docx) e o script se recusa a sobrescrever uma versão
existente: as versões anteriores ficam intactas. Sem nome de versão = WTF2027_offline-first_PEI.docx (v1, intocada).
"""
import re, os, sys, subprocess, copy
from docx import Document
from docx.shared import Pt, Cm
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

D = os.path.dirname(os.path.abspath(__file__))
if len(sys.argv) < 2: sys.exit('informe a versão nova, por exemplo: build_docx.py v3')
VER = sys.argv[1]
OUTNAME = f'WTF2027_offline-first_PEI_{VER}.docx'
if os.path.exists(f'{D}/{OUTNAME}'): sys.exit(f'{OUTNAME} já existe; escolha outro nome de versão (as anteriores ficam intactas)')
W = os.path.dirname(D)
src = open(f'{W}/draft_rendered.md').read()

# ---- 1. markdown para o pandoc ----
lines = src.split('\n')
i0 = next(i for i, l in enumerate(lines) if l.startswith('# '))
title = lines[i0][2:].strip()
rest = [l for l in lines[i0 + 1:i0 + 6] if l.strip()]
authors, address = rest[0].strip(), rest[1].strip()
body = '\n'.join(lines[lines.index(rest[1], i0) + 1:])
m = re.search(r'\*\*Abstract\.\*\* (.*?)\n', body)
abstract = m.group(1); body = body.replace(m.group(0), '', 1)
# figura: PNG com a legenda do parágrafo em itálico seguinte
body = re.sub(r'!\[Figure 1\]\(figs/fig_sync_core\.pdf\)\n\n\*(Figure 1\..*?)\*\n',
              lambda mm: f'![{mm.group(1)}](../figs/fig_sync_core.png){{width=100%}}\n', body, flags=re.S)
# tabelas: legenda "*Table N. ...*" antes da tabela vira "Table: ..." do pandoc
body = re.sub(r'\*(Table \d+\..*?)\*\n\n((?:\|.*\n)+)', lambda mm: f'{mm.group(2)}\nTable: {mm.group(1)}\n', body)
body = body.replace('## References', '## References {.unnumbered}')
md = f'---\ntitle: "{title}"\n---\n\n::: {{custom-style="Author"}}\n{authors}\n:::\n\n::: {{custom-style="Address"}}\n{address}\n:::\n\n::: {{custom-style="Email"}}\n{{wesley,pedro.bastos,ubirajara}}@unemat.br\n:::\n\n::: {{custom-style="Abstract"}}\n**Abstract.** {abstract}\n:::\n\n{body}'
open(f'{D}/paper_sbc.md', 'w').write(md)
subprocess.run(['pandoc', 'paper_sbc.md', '-f', 'markdown', '-o', 'paper_raw.docx', '--resource-path', D], cwd=D, check=True)

# ---- 2. estilos e página conforme o template ----
doc = Document(f'{D}/paper_raw.docx')
sec = doc.sections[0]
sec.page_width, sec.page_height = Cm(21.0), Cm(29.7)
sec.top_margin, sec.bottom_margin, sec.left_margin, sec.right_margin = Cm(3.5), Cm(2.5), Cm(3.0), Cm(3.0)
sec.header_distance = sec.footer_distance = Cm(1.25)

def font(st, name, size, bold=None, italic=None):
    st.font.name = name; st.font.size = Pt(size)
    rpr = st.element.get_or_add_rPr(); rf = rpr.find(qn('w:rFonts'))
    if rf is None: rf = OxmlElement('w:rFonts'); rpr.append(rf)
    for a in ('w:ascii', 'w:hAnsi', 'w:cs', 'w:eastAsia'): rf.set(qn(a), name)
    for a in ('w:asciiTheme', 'w:hAnsiTheme', 'w:cstheme', 'w:eastAsiaTheme'):
        if rf.get(qn(a)) is not None: del rf.attrib[qn(a)]
    if bold is not None: st.font.bold = bold
    if italic is not None: st.font.italic = italic
    st.font.color.rgb = None

def para(st, before=0, after=0, align=None, first=None, left=None, right=None, keep=False):
    pf = st.paragraph_format; pf.space_before = Pt(before); pf.space_after = Pt(after); pf.line_spacing = 1.0
    if align is not None: pf.alignment = align
    if first is not None: pf.first_line_indent = first
    if left is not None: pf.left_indent = left
    if right is not None: pf.right_indent = right
    pf.keep_with_next = keep

S = doc.styles
def style(name):
    for st in S:
        if st.name == name: return st
    return S.add_style(name, 1)
J = WD_ALIGN_PARAGRAPH.JUSTIFY; C = WD_ALIGN_PARAGRAPH.CENTER; L = WD_ALIGN_PARAGRAPH.LEFT
for n in ('Normal', 'Body Text', 'Compact'):
    font(style(n), 'Times New Roman', 12); para(style(n), 6, 0, J, Cm(1.27))
font(style('First Paragraph'), 'Times New Roman', 12); para(style('First Paragraph'), 6, 0, J, Cm(0))
font(style('Title'), 'Times New Roman', 16, bold=True); para(style('Title'), 12, 0, C, Cm(0))
font(style('Author'), 'Times New Roman', 12, bold=True); para(style('Author'), 12, 0, C, Cm(0))
font(style('Address'), 'Times New Roman', 12); para(style('Address'), 12, 0, C, Cm(0))
font(style('Email'), 'Courier New', 10); para(style('Email'), 6, 6, C, Cm(0))
font(style('Abstract'), 'Times New Roman', 12, italic=False); para(style('Abstract'), 12, 0, J, Cm(0), Cm(0.8), Cm(0.8))
font(style('Heading 2'), 'Times New Roman', 13, bold=True, italic=False); para(style('Heading 2'), 12, 0, L, Cm(0), keep=True)
font(style('Heading 3'), 'Times New Roman', 12, bold=True, italic=False); para(style('Heading 3'), 12, 0, L, Cm(0), keep=True)
for n in ('Image Caption', 'Table Caption', 'Caption'):
    font(style(n), 'Helvetica', 10, bold=True, italic=False); para(style(n), 6, 6, J, Cm(0), Cm(0.8), Cm(0.8))
para(style('Table Caption'), 6, 6, J, Cm(0), Cm(0.8), Cm(0.8), keep=True)
font(style('Captioned Figure'), 'Times New Roman', 12); para(style('Captioned Figure'), 6, 0, C, Cm(0), keep=True)
font(style('Source Code'), 'Courier New', 10)
vc = style('Verbatim Char'); vc.font.name = 'Courier New'; vc.font.size = Pt(11)

# referências: 6 pt antes, recuo deslocado de 0,5 cm, sem recuo de primeira linha
in_refs = False
for p in doc.paragraphs:
    if p.style.name.startswith('Heading') and p.text.strip() == 'References': in_refs = True; continue
    if in_refs:
        pf = p.paragraph_format; pf.first_line_indent = Cm(-0.5); pf.left_indent = Cm(0.5); pf.space_before = Pt(6)
        p.alignment = L
# tabelas: fonte 10 pt (como nos anais da SBC), sem sombreamento, centralizadas
for t in doc.tables:
    t.alignment = 1
    for ri, row in enumerate(t.rows):
        trpr = row._tr.get_or_add_trPr(); cs = OxmlElement('w:cantSplit'); trpr.append(cs)
        for cell in row.cells:
            for p in cell.paragraphs:
                p.paragraph_format.first_line_indent = Cm(0); p.paragraph_format.space_before = Pt(1); p.paragraph_format.space_after = Pt(1)
                p.alignment = L
                p.paragraph_format.keep_with_next = ri < len(t.rows) - 1   # a tabela fica inteira numa página
                for r in p.runs: r.font.size = Pt(10); r.font.name = 'Times New Roman'
                if ri == 0:
                    for r in p.runs: r.font.bold = True
# larguras de coluna proporcionais à palavra mais longa (evita quebrar palavras nos cabeçalhos)
from PIL import ImageFont
_F = {True: ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf', 100),
      False: ImageFont.truetype('/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf', 100)}
wcm = lambda w, bold: _F[bold].getlength(w) / 10 / 28.35   # 10 pt, em cm
TOTAL = Cm(15.0)
for t in doc.tables:
    ncol = len(t.columns)
    # v7: cada coluna recebe no mínimo a largura da sua palavra mais longa (negrito no cabeçalho), para não quebrar
    # palavras ("Retransmitte/d", "VER-/M" na v6); a sobra vai para as colunas de texto mais longo.
    # largura real das palavras em Times 10 pt (Liberation Serif tem as mesmas métricas), mais as margens da célula
    mins, avgs = [], []
    for ci in range(ncol):
        head = max((wcm(w, True) for w in t.rows[0].cells[ci].text.split()), default=0)
        body = max((wcm(w, False) for r in t.rows[1:] for w in r.cells[ci].text.split()), default=0)
        mins.append(max(head, body) + 0.5)
        avgs.append(sum(len(r.cells[ci].text) for r in t.rows) / len(t.rows))
    # largura desejada: a célula mais longa numa linha só; se não couber, a sobra (15 cm − mínimos) vai para as colunas
    # na proporção do que lhes falta para não quebrar linha
    wants = [max(max(wcm(r.cells[ci].text, ri == 0) for ri, r in enumerate(t.rows)) + 0.5, mins[ci]) for ci in range(ncol)]
    if sum(mins) > 15.0:
        print(f'aviso: tabela com {ncol} colunas: mínimo {sum(mins):.1f} cm, reduzido a 15 cm')
        widths_cm = [m * 15.0 / sum(mins) for m in mins]
    elif sum(wants) <= 15.0:
        widths_cm = [w + (15.0 - sum(wants)) / ncol for w in wants]
    else:
        gap = [w - m for w, m in zip(wants, mins)]
        widths_cm = [m + (15.0 - sum(mins)) * g / sum(gap) for m, g in zip(mins, gap)]
    widths = [Cm(x) for x in widths_cm]
    TOTAL = Cm(15.0)
    tbl = t._tbl
    tblPr = tbl.tblPr
    for el in tblPr.findall(qn('w:tblW')): tblPr.remove(el)
    tw = OxmlElement('w:tblW'); tw.set(qn('w:w'), str(int(TOTAL.twips if hasattr(TOTAL, 'twips') else TOTAL / 635))); tw.set(qn('w:type'), 'dxa'); tblPr.append(tw)
    lay = OxmlElement('w:tblLayout'); lay.set(qn('w:type'), 'fixed'); tblPr.append(lay)
    grid = tbl.tblGrid
    for gc, w in zip(grid.findall(qn('w:gridCol')), widths): gc.set(qn('w:w'), str(int(w / 635)))
    for r in t.rows:
        for ci, c in enumerate(r.cells): c.width = widths[ci]
doc.save(f'{D}/{OUTNAME}')
print(OUTNAME)
print('ok')
