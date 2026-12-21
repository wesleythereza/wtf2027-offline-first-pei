# Sincronização offline-first para registros pedagógicos — extensão para o WTF 2027

Repositório de trabalho da extensão do artigo *Registros pedagógicos sob conectividade intermitente* (ERI-GO 2026) para o Workshop de Testes e Tolerância a Falhas (WTF 2027, SBRC).

Equipe: Wesley Barbosa Thereza, Pedro Antônio Carvalho Bastos, Ubirajara Martin Coelho (UNEMAT).

## Estrutura

| Pasta | Conteúdo | Estado |
|---|---|---|
| `bench/` | Bancada da ERI-GO: cliente e servidor de referência, injeção de falhas, cenários S1–S7, análise | Ramo congelado `erigo-2026` = artefato publicado, sem alterações |
| `audit/` | Auditoria do artefato (20/12/2026) e script instrumentado de S7 | Concluída |
| `PREREG.md` | Hipóteses e plano de análise das extensões, registrados antes dos experimentos | Registrado em 21/12/2026 |
| `paper/erigo2026/` | Versão final do artigo da ERI-GO (.docx), base do texto novo | Referência |
| `core/` | Núcleo de sincronização em TypeScript, compartilhado pela bancada e pelo app | A fazer (E1, E2) |
| `app/` | Cliente de avaliação em React Native (Expo, `expo-sqlite`) | A fazer (E2) |
| `spec/` | Especificação TLA+ do protocolo | A fazer (E5) |
| `field/` | Sonda de rede e reprodução de traços com `tc netem` | A fazer (E3) |

## Plano

O plano de extensão (E0–E8), com responsáveis e cronograma, está no documento compartilhado do projeto. Resumo das extensões:

- **E0** correções do artigo-base (ver `audit/AUDIT.md`);
- **E1** linha de base CRDT (registrador multivalor por meta);
- **E2** cliente Android;
- **E3** traços reais de conectividade em escolas;
- **E4** cortes de energia;
- **E5** verificação de modelo em TLA+;
- **E6** curva de custo da revisão humana;
- **E7** trabalhos relacionados;
- **E8** artefato arquivável com DOI.

## Reproduzir a linha de base

```bash
cd bench
RUN_ID=$(date +%Y%m%d-%H%M) ./runall.sh   # ≈ 3 h; ver bench/README.md
```

Requer Node.js 22.5+ (`node:sqlite`) e Python 3 com NumPy, SciPy e Matplotlib.
