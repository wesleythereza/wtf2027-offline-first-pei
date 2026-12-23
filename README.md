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
| `core/` | Núcleo de sincronização em TypeScript, compartilhado pela bancada e pelo app (`npm test`: 7 testes) | Concluído |
| `app/` | Cliente de avaliação em React Native (Expo, `expo-sqlite`); só o caminho de registros (outbox) | Concluído; rodado no emulador |
| `spec/` | Especificação TLA+ do protocolo (m1–m10, x1–x9; x7 parcial) e validação de traços | Concluído |
| `field/` | Roteiro do app (`android_harness.js`), análise (`e2_analysis.py`), rodadas do emulador (`runs/`), sonda de rede e bancada de energia | Emulador concluído; campo (aparelhos, escolas, energia) não executado: trabalho futuro |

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

## Reprodução (resumo)

- Node.js ≥ 22.5 (usa `node:sqlite`), Python 3.10 com SciPy, Java 17+ e `tla2tools.jar` (TLC 2026.12.16, SHA-256 em `spec/results/tla2tools.sha256`).
- Modelos: `cd spec && TLA2TOOLS=/caminho/tla2tools.jar ./run_tlc.sh` (m1–m10) e `./run_tlcx.sh` (x1–x9; x7 foi interrompido após 40 min).
- Núcleo: `cd core && npm install && npm test` (registro da execução de 22/12/2026 em `results_ext/core/npm_test.log`). Cerca: `node bench/test_fence.js`. Semântica do MV: `node bench/test_mv_semantics.js`.
- S7 da v8 (mesma carga em todas as linhas, recebimento e estado final sobre os mesmos valores, cliente do núcleo, terceiro passo e controle MV-F): `bench/s7v8_run.sh [pasta_de_saida]` (≈ 45 min; compila `core/` com `npm ci && npm run build` se `core/dist` faltar; grava em `bench/runs/s7v8_rerun` por padrão e nunca sobrescreve os dados do artigo, versionados em `results_ext/e1/s7v8/`; o tempo das mensagens não é semeado, então os números variam um pouco). Linhas do MV-F refeitas na v9 com os episódios de revisão por meta: `bench/s7v9_mvf.sh [pasta]` (≈ 20 min; dados em `results_ext/e1/s7v9/`). Análise usada no artigo: `cd bench && python3 e1_s7v9.py [pasta_v8] [pasta_v9] [pasta_de_saida]` (padrões: `results_ext/e1/s7v8`, `s7v9` e `results_ext/e1`; confere 200 ensaios por linha e 100 por variante e falha se faltar o conflito falso por meta do MV-F. Os roteiros esperam cada fila pelo seu PID e conferem o número de linhas de cada arquivo; dicionário dos campos em `results_ext/e1/s7v8/README.md`). A rodada da v7 continua em `results_ext/e1/s7v7/` (`python3 e1_s7v7.py`).
- Android: `node field/android_harness.js --host=10.0.2.2 --scenarios=S2,S5D --reps=S2:10,S5D:50 --out=field/runs/<id>/raw.jsonl`; sem emulador, o roteiro pode ser testado com o simulador (`field/README.md`).
- Análises: `python3 bench/e1_paired.py` (em `bench/`; análise da v6, substituída no artigo pela de `e1_s7v9.py`), `python3 bench/e6_goals.py` (em `bench/`), `python3 field/e2_analysis.py field/runs/emulador-pixel8-api34-r2/raw.jsonl field/runs/emulador-pixel8-api34-r3/raw.jsonl field/runs/emulador-pixel8-api34-r4/raw.jsonl` (as três rodadas do artigo; a r4 é a refeita com o roteiro corrigido).
- Números do artigo: `python3 paper/wtf2027/build_values.py && python3 paper/wtf2027/render.py && python3 paper/wtf2027/sbc/build_docx.py vN`.
- App: `cd app && npm install && npx eas-cli@latest build -p android --profile preview`; roteiro em `field/README.md` e `app/README.md`.

## Licença

Código sob MIT e dados e textos sob CC BY 4.0 (ver `LICENSE`); `app/` mantém a licença do modelo do Expo.
