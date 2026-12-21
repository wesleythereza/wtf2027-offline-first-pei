# Auditoria do artefato da ERI-GO 2026 (20/12/2026)

Objeto: `bench/` no ramo congelado `erigo-2026` (commit 98ed7e5). Ambiente da auditoria: Linux, Node.js com `node:sqlite`, Python 3 com SciPy 1.18.

## O que foi reproduzido

| Verificação | Comando (a partir de `bench/`) | Resultado |
|---|---|---|
| Integridade dos dados | `cd results && sha256sum -c MANIFEST.sha256` | 8 de 8 OK |
| Reanálise | `python3 analysis.py runs/re && python3 pei_analysis.py runs/re && python3 values.py runs/re`, com os brutos de `results/` copiados para `runs/re` | `values.json` idêntico ao publicado |
| S6 | `node pei_sim.js runs/re/pei.json` | `pei.json` idêntico byte a byte |
| Reinício dos servidores | `node restart_test.js runs/re/restart_test.json` | 22 de 22 aprovadas |
| S5P e S4 reduzidos | `REPS=2 node harness.js S5P,S4 runs/re/raw.jsonl` | V3: 0 perdas e 0 duplicatas. V2: 150 duplicatas em S5P/P2 (publicado: 150) e 150 em S4/30% (publicado: 150–350). V1 em S4/30%: 371 ações iniciadas (publicado: 371) |

## Achados

**A1. Frase incorreta na ablação de S7** (artigo, parágrafo da Tabela 5: "menos de dois terços das novas edições foram aplicadas após a propagação").
A métrica `propApplied` conta a resposta **recebida pelo cliente**, que é sobrescrita a cada reenvio, e não a aplicação no servidor. Na execução instrumentada (`pei_propagation_check.js`, 40 ensaios, unidade meta, 30% de respostas perdidas, arquivo `pei_propagation_check_20261220.jsonl`), sem memória de opId:

| Primeira avaliação no servidor | Resposta vista pelo cliente | Edições |
|---|---|---|
| aplicada | aplicada | 45 |
| aplicada | conflito (reenvio abriu conflito falso) | 24 |
| conflito (meta já em revisão) | conflito | 11 |

Com a memória de opId, as 80 de 80 foram aplicadas e confirmadas. Redação correta: o cliente recebeu confirmação de aplicação para menos de dois terços das novas edições; na maioria dos demais casos a edição já estava aplicada e o reenvio abriu uma revisão desnecessária.

**A2. Teste e intervalo divergem em 2 de 28 comparações** (`analysis.py`, função `compare`). O Mann–Whitney testa dominância estocástica; o IC por bootstrap é da diferença de medianas. S1/processamento: p = 0,017 com IC que cruza 0. S4L/L1: IC que exclui 0 com p = 0,076. Correção: estimador de Hodges–Lehmann com IC exato coerente com o teste e correção de Holm.

**A3. p = NaN com SciPy recente.** Quando os dois grupos são idênticos (S1 e S2, `requests`), `mannwhitneyu` devolve NaN no SciPy 1.18 e 1,0 na versão usada originalmente. O `values.json` não muda, mas o `summary.json` difere nesses dois campos.

**A4. Resultados garantidos por construção apresentados como achados.**
- O zero de duplicatas da V3 decorre de `UNIQUE` em `server.js`.
- A verificação de ordem (`orderVerified`) ordena por uma sequência que o cliente já gera crescente; ela verifica a implementação, não uma propriedade emergente.
- No S6, as colunas (iii), (iv) e (v) decorrem das definições das políticas.

Esses itens devem aparecer como verificações de propriedades, separados dos resultados empíricos.

## O que não foi reproduzido

A execução completa (≈ 3 h, 332 execuções e 1.600 ensaios HTTP) não foi refeita: o ambiente da auditoria limita comandos a 10 minutos. Ela fica para o congelamento da E8, na máquina do Pedro.
