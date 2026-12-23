# S7 v8: dados brutos (22/12/2026)

Uma linha JSON por ensaio. Gerados por `bench/s7v8_run.sh` (a cópia `run.sh` desta pasta é só arquivo) e analisados por
`bench/e1_s7v9.py` (a v9 troca só as linhas do MV-F pelas de `../s7v9/`). Sementes: `hashSeed("S7|1|meta|<queda>|<ensaio>")`,
iguais em todas as linhas; elas fixam as edições da fase offline, não o tempo das mensagens.

## Arquivos

| Arquivo | Política | Ensaios |
|---|---|---|
| `ver_ref_one_memo` / `ver_ref_one_nomemo` / `ver_ref_all_memo` | VER-M, cliente de referência; memória on/off; uma operação ou lote por requisição | 200 × (0%, 30%) |
| `ver_core_one_memo_d30` / `ver_core_all_memo_d30` | VER-M com o cliente PEI do núcleo (`core/`) | 200 × 30% |
| `mv` / `mvf` | MV-M (por meta) / MV-F (por campo, revisão por meta) | 200 × (0%, 30%) |
| `*_third_{untouched,one,both}` | terceiro passo: um terceiro profissional edita um campo de cada meta em conflito, campo que nenhuma, uma ou as duas edições concorrentes tocaram | 100 × 30% |

## Campos comuns

- `respDrop`, `trial`, `seed`: perda de respostas, índice e semente do ensaio.
- `finalLost`: valores (o último de cada dispositivo para cada campo, mais o do terceiro profissional) que não estão no estado do
  servidor antes da propagação, nem como valor atual nem como alternativa aberta, nem foram vistos pelo revisor numa tentativa.
- `keptState` / `keptSeenAcc` / `keptSeenAttempt`: classificação dos valores mantidos (no estado; vistos numa resolução que chegou
  ao servidor; vistos só em tentativas sem resposta positiva). "Visto" mede exposição ao revisor automático, não persistência
  nem percepção humana.
- `lostTarget` / `lostCollateral`: perdas no campo que o terceiro profissional reescreveu e nos outros campos da mesma meta.
- `falseConflicts`: VER-M, conflitos cujos dois lados vieram do mesmo dispositivo; MV, episódios em que só um dispositivo
  escreveu os irmãos. No MV-F desta pasta (v8) o episódio é por campo; a v9 (`../s7v9/`) registra também por meta.
- `reviewAttempts`: decisões do revisor automático (inclui as rejeitadas). Não mede tempo humano.
- `editRetransmissions`: mensagens reenviadas (cada uma leva uma operação, um lote ou o estado de uma meta ou de campos).
- `propApplied`/`propTried`, `devicesConverged`/`devices`: propagação de uma edição nova e convergência após o pull final.
- `thirdMetas`, `thirdEdits`, `coordField`: metas em conflito vistas pelo terceiro profissional, edições feitas e campo editado.
- `openAtEnd`: metas em revisão no fim do ensaio.

## Só VER-M

- `generated`, `opMissing`: operações geradas e não recebidas. O recebimento da VER-M é por identidade de operação; o dos
  registradores é por valor (`recvLost`/`finalsAll`). O critério de estado final (`finalLost`/`finals`) é comum.
- `resolutionIds`, `resGenuineStale`, `resResentAfterApplied`: resoluções distintas, rejeitadas como obsoletas por mudança real
  do conflito, e reenviadas depois de já aplicadas (sem memória de resoluções, essas são respondidas como obsoletas).
- `doubleApplied`, `versionGaps`, `opViolations`: invariantes do servidor.

## Só MV-M / MV-F

- `recvLost`/`finalsAll`: valores do mesmo retrato do critério de estado final que o servidor nunca recebeu.
- `lostEdits`/`finals`: critério antigo (v7), mantido para comparação.
- `resolutionsLeftOpen`: resoluções após as quais a meta continuou em conflito (alternativa chegou depois da leitura).
- `episodes`, `dotClash`, `metaBytes`.
