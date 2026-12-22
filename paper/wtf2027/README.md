# Artigo do WTF 2027

- `draft.md`: rascunho em inglês. Os números aparecem como `{{CHAVE}}`; nada é digitado à mão.
- `build_values.py`: lê `results_ext/`, `bench/results/values.json` e `spec/results/` e grava `values.json`.
- `render.py`: substitui as chaves e grava `draft_rendered.md`. Falha se faltar alguma chave.
- `referencias.md`: referências com DOI/URL conferidos; `secao_trabalhos_relacionados.md`: versão em português da Seção 7.

```bash
python3 paper/wtf2027/build_values.py && python3 paper/wtf2027/render.py
python3 paper/wtf2027/sbc/build_docx.py v3   # nova versão com nome próprio (WTF2027_offline-first_PEI_v3.docx); recusa sobrescrever versões existentes
# v1 = WTF2027_offline-first_PEI.docx (11 p., intacta); v2 = _v2 (13 p.); v3 = _v3 (13 p., com a E2 no emulador); v4 = _v4 (14 p., Conclusão ampliada); v5 = _v5 (14 p., declaração de uso de IA); v6 = _v6 (14 p., revisão pelos pareceres pré-submissão; campo como trabalho futuro)
```

- `sbc/WTF2027_offline-first_PEI.docx` e `.pdf`: versão no template, 11 páginas sem a Seção 6.1 preenchida (limite: 14).
- `figs/fig_sync_core.svg|pdf|png`: Figura 1, redesenhada a partir da image11 da monografia, só com o que foi implementado.

Formato (chamadas de 2021 a 2025; a de 2026 não abriu para leitura automática): até 14 páginas com referências, português ou inglês, modelo da SBC; artigo em inglês leva só o abstract (até 10 linhas, na primeira página).

Pendências antes da submissão: Seção 6 (campo); passar para o template da SBC (LaTeX) e conferir o limite de páginas da chamada de 2027; conferir Lamport 2002 e Hollander et al. 2014; título completo de Herrera et al. 2026; ano do CGI.br; páginas/DOI do artigo da ERI-GO; verificar na chamada a regra sobre versão estendida de artigo publicado em evento regional e declará-la no formulário.
