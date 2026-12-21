# E5 — Verificação de modelo do protocolo de reconciliação do PEI

`SyncPEI.tla` modela uma unidade do PEI (uma meta) como implementada em `bench/reconcile.js` e `bench/pei_server.js`:

- encadeamento por opId e versão-base;
- conflito explícito com alternativas preservadas;
- revisor que lê `(id, rev)` e só tem a resolução aceita se o conflito não mudou;
- perda de respostas com reenvio da mesma operação ou resolução;
- memória de opId e de resolutionId ligada ou desligada (`Memo`).

## Resultados (21/12/2026)

TLC2 versão 2026.12.16 (rev 7c00e6c). SHA-256 do `tla2tools.jar` em `results/tla2tools.sha256`. Busca exaustiva em largura; registros completos em `results/`.

| Modelo | Dispositivos | Edições por dispositivo | Perdas | Leituras do revisor | Memória | Resultado | Estados distintos | Profundidade |
|---|---|---|---|---|---|---|---|---|
| m1 | 2 | 2 | 2 | 2 | sim | todas as invariantes valem | 21.850 | 18 |
| m2 | 2 | 2 | 2 | 2 | não | **NoFalseConflict violada** (contraexemplo em 4 passos) | — | 5 |
| m3 | 2 | 2 | 2 | 2 | não | as demais invariantes valem (sem NoFalseConflict) | 166.567 | 20 |
| m4 | 2 | 3 | 3 | 3 | sim | todas as invariantes valem | 1.097.947 | 26 |
| m5 | 3 | 2 | 2 | 2 | sim | todas as invariantes valem | 8.695.431 | 25 |

**Contraexemplo de m2** (`results/m2_sem_memoria_d2e2.log`):

1. `prof` cria uma edição.
2. O servidor aplica a edição (versão 1), mas a resposta se perde.
3. `prof` reenvia a mesma edição. O encadeamento não confere mais, porque o `lastOp` agora é a própria edição, e o servidor abre um conflito contra a escrita do próprio dispositivo.

É o mesmo caminho medido na ablação de S7 (`audit/AUDIT.md`, achado A1). Confirma H7.2 do `PREREG.md`.

**m3** mostra que, sem a memória, a aplicação dupla continua impedida: o encadeamento rejeita o reenvio. O custo da falta de memória é o conflito falso, não a duplicação.

## O que estes resultados não afirmam

- **Limites.** A verificação vale para os limites da tabela. Não é prova para qualquer número de dispositivos, edições ou perdas.
- **Invariantes que decorrem do modelo.** Duas invariantes valem quase por construção. NoLostEdit vale porque uma edição só é confirmada ao dispositivo depois de avaliada. StaleResolutionRejected vale porque `rev` cresce a cada nova alternativa. No artigo, elas entram como verificação de consistência do modelo. As propriedades informativas são NoDoubleApply com e sem memória, e NoFalseConflict, que vale com memória e é violada sem ela.
- **Correspondência com o código.** A correspondência entre o modelo e `pei_server.js` foi feita à mão; nenhuma ferramenta a verifica. Ficaram fora do modelo:
  - os valores dos campos;
  - a granularidade (uma meta só);
  - lotes com mais de uma operação por requisição (o S7 envia uma por vez);
  - a perda de requisições (equivale a não agir).

## Reproduzir

```bash
TLA2TOOLS=/caminho/tla2tools.jar ./run_tlc.sh   # ≈ 4 min; m5 domina o tempo
```
