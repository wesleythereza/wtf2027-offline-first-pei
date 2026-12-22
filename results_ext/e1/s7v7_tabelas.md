# S7 v7 (bench/runs/s7v7)

Sementes pareadas em todas as linhas: True

| Linha | Queda | Perdidas (recebimento) | Perdidas (estado final) | Conflito falso | Retransmissões | Tentativas de revisão | Resoluções obsoletas | Propagação | Convergência |
|---|---|---|---|---|---|---|---|---|---|
| MV-M | 0% | 0/1081 | 0/849 | 0/200 | 36 | 1.15 | 0/229 | 400/400 | 200/200 |
| MV-M | 30% | 0/1074 | 0/860 | 0/200 | 412 | 1.18 | 0/235 | 400/400 | 200/200 |
| VER-M memo, 1 op | 0% | 0/1393 | 0/849 | 0/200 | 74 | 1.67 | 78/333 | 400/400 | 200/200 |
| VER-M memo, 1 op | 30% | 0/1403 | 0/860 | 0/200 | 739 | 1.76 | 56/353 | 400/400 | 200/200 |
| VER-M memo, lote | 0% | 0/1393 | 0/849 | 0/200 | 34 | 1.15 | 0/229 | 400/400 | 200/200 |
| VER-M memo, lote | 30% | 0/1403 | 0/860 | 0/200 | 395 | 1.18 | 0/235 | 400/400 | 200/200 |
| VER-M sem memo, 1 op | 0% | 0/1393 | 0/849 | 0/200 | 77 | 1.66 | 78/332 | 400/400 | 200/200 |
| VER-M sem memo, 1 op | 30% | 0/1403 | 0/860 | 140/200 | 718 | 2.66 | 149/532 | 242/400 | 200/200 |
| VER-M memo, 1 op, núcleo | 30% | 0/1403 | 0/860 | 0/200 | 668 | 1.71 | 57/341 | 400/400 | 200/200 |
| VER-M memo, lote, núcleo | 30% | 0/1403 | 0/860 | 0/200 | 397 | 1.18 | 0/235 | 400/400 | 200/200 |

## Terceiro passo

| Política | Variante | Queda | Ensaios com conflito aberto | Ensaios editados | Valores perdidos (estado final) | Ensaios com perda | Perdidas (recebimento) | Tentativas de revisão | Abertos no fim |
|---|---|---|---|---|---|---|---|---|---|
| MV | untouched | 30% | 89 | 70 | 105/508 | 70 | 0 | 0.33 | 0 |
| MV | one | 30% | 89 | 75 | 186/518 | 75 | 0 | 0.23 | 0 |
| MV | both | 30% | 89 | 59 | 184/494 | 59 | 0 | 0.47 | 0 |
| VS | untouched | 0% | 169 | 140 | 0/1018 | 0 | 0 | 1.15 | 0 |
| VS | untouched | 30% | 89 | 70 | 0/508 | 0 | 0 | 1.18 | 0 |
| VS | one | 30% | 89 | 75 | 0/518 | 0 | 0 | 1.18 | 0 |
| VS | both | 30% | 89 | 59 | 0/494 | 0 | 0 | 1.18 | 0 |

## H5.4 e pareada (MV − VER-M)

- drop0.0_single: HL 0.00 [-1.00, 0.00], p=0.0000; pares iguais 112, MV menos 88, MV mais 0, média -0.52 [-0.61, -0.43]
- drop0.0_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]
- drop0.3_single: HL -1.00 [-1.00, 0.00], p=0.0000; pares iguais 102, MV menos 98, MV mais 0, média -0.59 [-0.69, -0.50]
- drop0.3_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]
- drop0.3_core_single: HL 0.00 [-1.00, 0.00], p=0.0000; pares iguais 114, MV menos 86, MV mais 0, média -0.53 [-0.63, -0.43]
- drop0.3_core_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]
