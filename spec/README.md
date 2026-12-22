# E5 — Verificação de modelo do protocolo de reconciliação do PEI

`SyncPEI.tla` modela uma unidade do PEI (uma meta) como implementada em `bench/reconcile.js` e `bench/pei_server.js`:

- encadeamento por opId e versão-base;
- conflito explícito com alternativas preservadas;
- revisor que lê `(id, rev)` e só tem a resolução aceita se o conflito não mudou;
- perda de respostas com reenvio da mesma operação ou resolução;
- memória de opId e de resolutionId ligada ou desligada (`Memo`).

## Resultados (21/12/2026; m9, m10 e `NoSilentOverwrite` em 22/12/2026)

TLC2 versão 2026.12.16 (rev 7c00e6c). SHA-256 do `tla2tools.jar` em `results/tla2tools.sha256`. Busca exaustiva em largura; registros completos em `results/`.

| Modelo | Dispositivos | Edições por dispositivo | Perdas | Leituras do revisor | Memória | Resultado | Estados distintos | Profundidade |
|---|---|---|---|---|---|---|---|---|
| m1 | 2 | 2 | 2 | 2 | sim | todas as invariantes valem | 21.850 | 18 |
| m2 | 2 | 2 | 2 | 2 | não | **NoFalseConflict violada** (contraexemplo em 4 passos) | — | 5 |
| m3 | 2 | 2 | 2 | 2 | não | as demais invariantes valem (sem NoFalseConflict) | 166.567 | 20 |
| m4 | 2 | 3 | 3 | 3 | sim | todas as invariantes valem | 1.097.947 | 26 |
| m5 | 3 | 2 | 2 | 2 | sim | todas as invariantes valem | 8.695.431 | 25 |
| m6 | 2 | 2 | 2 | 2 | não; regra só de encadeamento (`Check = "chain"`) | **NoDoubleApply violada** (4 estados) | — | — |
| m7 | 2 | 2 | 2 | 2 | não; regra só de versão-base (`Check = "base"`) | **NoSelfConflict violada** (5 estados) | — | — |
| m8 | 2 | 2 | 2 | 2 | como m7, sem `NoSelfConflict` | `NoDoubleApply` vale | 192.376 | 20 |
| m9 | 2 | 2 | 2 | 2 | sim; regra só de encadeamento | **NoSilentOverwrite violada** (5 estados) | — | — |
| m10 | 2 | 2 | 2 | 2 | como m9, sem `NoSilentOverwrite` | todas as demais valem, inclusive `NoDoubleApply` | 6.581 | 18 |

Ablação (22/12/2026, pedida no parecer pré-submissão): sem a memória, quem impede a aplicação dupla é a verificação da versão-base no início da cadeia; o encadeamento evita que a segunda edição offline de um dispositivo conflite com a primeira (`NoSelfConflict`). As edições encadeadas herdam a proteção da primeira da cadeia.

Invariante `NoSilentOverwrite` e m9/m10 (22/12/2026, segundo parecer pré-submissão): com a memória ligada, só o encadeamento já impede a aplicação dupla (m10: todas as invariantes anteriores valem), porque o reenvio recebe o resultado memorizado. Memória e versão-base são defesas redundantes contra a aplicação dupla. O que só a versão-base faz é detectar edições concorrentes: sem ela, a primeira edição de cada cadeia é aplicada sem conferir nada, e a edição de um dispositivo sobrescreve, sem conflito, a do outro, que ela não viu (m9, 5 estados: dois dispositivos editam offline e o servidor aplica as duas). As invariantes anteriores não viam isso, porque `NoLostEdit` conta a edição sobrescrita como aplicada. `NoSilentOverwrite`: nenhuma edição é aplicada, sem conflito, sobre a escrita de outro autor (dispositivo ou revisor) quando não continua a cadeia do próprio dispositivo nem parte da versão atual. m1–m8 foram reexecutados com ela e deram os mesmos números de estados.

**Contraexemplo de m2** (`results/m2_sem_memoria_d2e2.log`):

1. `prof` cria uma edição.
2. O servidor aplica a edição (versão 1), mas a resposta se perde.
3. `prof` reenvia a mesma edição. Ela é a primeira da cadeia (sem `prevOpId`) e leva a versão-base 0, que não confere mais com a versão 1, e o servidor abre um conflito contra a escrita do próprio dispositivo. (Correção de 22/12/2026: a versão anterior deste texto atribuía a recusa ao encadeamento.)

É o mesmo caminho medido na ablação de S7 (`audit/AUDIT.md`, achado A1). Confirma H7.2 do `PREREG.md`.

**m3** mostra que, sem a memória, a aplicação dupla continua impedida: a versão-base rejeita o reenvio da primeira edição da cadeia (correção de 22/12/2026: a versão anterior atribuía isso ao encadeamento). O custo da falta de memória é o conflito falso, não a duplicação.

## O que estes resultados não afirmam

- **Limites.** A verificação vale para os limites da tabela. Não é prova para qualquer número de dispositivos, edições ou perdas.
- **Invariantes que decorrem do modelo.** Duas invariantes valem quase por construção. NoLostEdit vale porque uma edição só é confirmada ao dispositivo depois de avaliada. StaleResolutionRejected vale porque `rev` cresce a cada nova alternativa. No artigo, elas entram como verificação de consistência do modelo. As propriedades informativas são NoDoubleApply com e sem memória, e NoFalseConflict, que vale com memória e é violada sem ela. `NoSilentOverwrite` também vale por construção com a regra do servidor (aplicar exige continuar a cadeia ou partir da versão atual); ela é informativa nas ablações, onde mostra o que a versão-base acrescenta (m9).
- **Correspondência com o código.** A correspondência entre o modelo e `pei_server.js` foi feita à mão; nenhuma ferramenta a verifica. Ficaram fora do modelo:
  - os valores dos campos;
  - a granularidade (uma meta só);
  - lotes com mais de uma operação por requisição (o S7 envia uma por vez);
  - a perda de requisições (equivale a não agir).

## Reproduzir

```bash
TLA2TOOLS=/caminho/tla2tools.jar ./run_tlc.sh   # ≈ 5 min; m5 domina o tempo
```

## Modelo estendido (`SyncPEIx.tla`, 21/12/2026)

`SyncPEI.tla` ganhou em 22/12/2026 a constante `Check` (regra de aplicação) e a invariante `NoSelfConflict`; m1–m5 foram reexecutados com `Check = "both"` e deram os mesmos números de estados. `SyncPEIx.tla` separa envio, processamento e resposta; admite requisições com uma operação ou com a fila inteira (`Batch`); perda de requisição; cópias atrasadas de requisições (`MaxDup`); e coleta da memória de opIds (`Gc`): `none` (sem limite), `ack` (apaga o memo abaixo da marca d'água informada pelo dispositivo) e `watermark` (apaga e passa a descartar, sem avaliar, operações abaixo da marca). `FairSpec` acrescenta equidade fraca para verificar vivacidade (`Drained`, `AllAcked`, `ConflictsClose`).

```bash
TLA2TOOLS=/caminho/tla2tools.jar ./run_tlcx.sh            # todos os modelos de cfgx/
```

| Modelo | O que verifica | Resultado esperado |
|---|---|---|
| x1, x2 | segurança com uma operação e com lote, cópia atrasada, memória sem limite | sem violação |
| x3 | coleta só por confirmação | viola `NoFalseConflict` (cópia atrasada reavaliada) |
| x4 | coleta com cerca por marca d'água | sem violação; `MemoBounded` |
| x5 | lote sem memória | viola `NoFalseConflict` |
| x6 | vivacidade com equidade | sem violação |
| x7 | x4 com 3 dispositivos (uma perda) | **parcial**: interrompido após 40 min explorando a profundidade 26; nenhuma violação nos 123.332.154 estados distintos explorados |
| x8 | x4 com 3 edições por dispositivo (uma perda) | sem violação (68.290.557 estados) |
| x9 | controle de vivacidade: uma só leitura do revisor | viola `ConflictsClose` |

## Validação de traços (`trace/`)

`bench/pei_server.js --trace=arquivo` grava cada decisão do servidor. `trace/traces_to_tla.py` converte os traços em `TraceData.tla`, e `trace/validate.sh` verifica com o TLC se cada evento é o passo permitido por `SyncPEITrace.tla` (lógica de servidor de `SyncPEI`, duas metas). Divergência = deadlock.

```bash
cd bench && TRACE_DIR=runs/trace/memo TRIALS=50 IDEMS=1 UNITS=meta node pei_harness.js runs/trace/memo/pei.jsonl
cd ../spec/trace && TLA2TOOLS=... ./validate.sh memo ../../bench/runs/trace/memo TRUE NoFalseConflict
```

Os traços usados no artigo estão em `results_ext/trace/` (memória, lote, sem memória e o traço mutado do controle).
