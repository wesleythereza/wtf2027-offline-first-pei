# S7 v9: linhas da v8 (results_ext/e1/s7v8) e MV-F refeito (results_ext/e1/s7v9)

Sementes pareadas em todas as linhas: True

| Linha | Queda | Perdidas (recebimento) | Perdidas (estado final) | Conflito falso (MV-F: por meta) | Retransmissões | Tentativas de revisão | Resoluções obsoletas | Propagação | Convergência |
|---|---|---|---|---|---|---|---|---|---|
| MV-M | 0% | 0/849 | 0/849 | 0/200 | 37 | 1.15 | 0/229 | 400/400 | 200/200 |
| MV-M | 30% | 0/860 | 0/860 | 0/200 | 401 | 1.18 | 0/235 | 400/400 | 200/200 |
<!-- MF_0: episódios por meta 229, ensaios com conflito falso por meta 0 -->
| MV-F (por campo) | 0% | 0/849 | 0/849 | 0/200 | 37 | 1.15 | 0/229 | 400/400 | 200/200 |
<!-- MF_30: episódios por meta 235, ensaios com conflito falso por meta 0 -->
| MV-F (por campo) | 30% | 0/860 | 0/860 | 0/200 | 403 | 1.18 | 0/235 | 400/400 | 200/200 |
| VER-M memo, 1 op | 0% | 0/1393 | 0/849 | 0/200 | 74 | 1.68 | 76/335 | 400/400 | 200/200 |
| VER-M memo, 1 op | 30% | 0/1403 | 0/860 | 0/200 | 734 | 1.81 | 66/362 | 400/400 | 200/200 |
| VER-M memo, lote | 0% | 0/1393 | 0/849 | 0/200 | 34 | 1.15 | 0/229 | 400/400 | 200/200 |
| VER-M memo, lote | 30% | 0/1403 | 0/860 | 0/200 | 390 | 1.18 | 0/235 | 400/400 | 200/200 |
| VER-M sem memo, 1 op | 0% | 0/1393 | 0/849 | 0/200 | 73 | 1.65 | 79/330 | 400/400 | 200/200 |
| VER-M sem memo, 1 op | 30% | 0/1403 | 0/860 | 145/200 | 693 | 2.67 | 159/535 | 242/400 | 200/200 |
| VER-M memo, 1 op, núcleo | 30% | 0/1403 | 0/860 | 0/200 | 660 | 1.73 | 68/345 | 400/400 | 200/200 |
| VER-M memo, lote, núcleo | 30% | 0/1403 | 0/860 | 0/200 | 392 | 1.18 | 0/235 | 400/400 | 200/200 |

## Terceiro passo

| Política | Variante | Queda | Ensaios com conflito aberto | Ensaios editados | Valores perdidos (estado final) | Ensaios com perda | Perdidas (recebimento) | Tentativas de revisão | Abertos no fim |
|---|---|---|---|---|---|---|---|---|---|
| MV | untouched | 30% | 89 | 70 | 105/508 | 70 | 0 | 0.33 | 0 |
| MV | one | 30% | 89 | 75 | 186/518 | 75 | 0 | 0.23 | 0 |
| MV | both | 30% | 89 | 59 | 184/494 | 59 | 0 | 0.47 | 0 |
| MF | untouched | 30% | 89 | 70 | 0/508 | 0 | 0 | 1.18 | 0 |
| MF | one | 30% | 89 | 75 | 95/518 | 75 | 0 | 0.81 | 0 |
| MF | both | 30% | 89 | 59 | 142/494 | 59 | 0 | 0.63 | 0 |
| VS | untouched | 30% | 89 | 70 | 0/508 | 0 | 0 | 1.18 | 0 |
| VS | one | 30% | 89 | 75 | 0/518 | 0 | 0 | 1.18 | 0 |
| VS | both | 30% | 89 | 59 | 0/494 | 0 | 0 | 1.18 | 0 |

## H5.4 e pareada (MV − VER-M)

- drop0.0_single: HL 0.00 [-1.00, 0.00], p=0.0000; pares iguais 111, MV menos 89, MV mais 0, média -0.53 [-0.62, -0.44]
- drop0.0_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]
- drop0.3_single: HL -1.00 [-1.00, 0.00], p=0.0000; pares iguais 99, MV menos 101, MV mais 0, média -0.64 [-0.73, -0.54]
- drop0.3_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]
- drop0.3_core_single: HL 0.00 [-1.00, 0.00], p=0.0000; pares iguais 113, MV menos 87, MV mais 0, média -0.55 [-0.65, -0.46]
- drop0.3_core_batch: HL 0.00 [0.00, 0.00], p=1.0000; pares iguais 200, MV menos 0, MV mais 0, média 0.00 [0.00, 0.00]

## Terceiro passo: decomposição e cargas distintas

- MV_untouched_30: perdidos 105 = alvo 0 + colaterais 105; mantidos no estado 380, vistos em resolução aceita 23, vistos só em tentativa 0; metas em revisão depois da edição: None de 85
- MV_one_30: perdidos 186 = alvo 95 + colaterais 91; mantidos no estado 307, vistos em resolução aceita 25, vistos só em tentativa 0; metas em revisão depois da edição: None de 95
- MV_both_30: perdidos 184 = alvo 142 + colaterais 42; mantidos no estado 310, vistos em resolução aceita 0, vistos só em tentativa 0; metas em revisão depois da edição: None de 71
- MF_untouched_30: perdidos 0 = alvo 0 + colaterais 0; mantidos no estado 431, vistos em resolução aceita 77, vistos só em tentativa 0; metas em revisão depois da edição: 85 de 85
- MF_one_30: perdidos 95 = alvo 95 + colaterais 0; mantidos no estado 346, vistos em resolução aceita 77, vistos só em tentativa 0; metas em revisão depois da edição: 58 de 95
- MF_both_30: perdidos 142 = alvo 142 + colaterais 0; mantidos no estado 346, vistos em resolução aceita 6, vistos só em tentativa 0; metas em revisão depois da edição: 16 de 71
- VS_untouched_30: perdidos 0 = alvo 0 + colaterais 0; mantidos no estado 431, vistos em resolução aceita 77, vistos só em tentativa 0; metas em revisão depois da edição: None de 85
- VS_one_30: perdidos 0 = alvo 0 + colaterais 0; mantidos no estado 346, vistos em resolução aceita 172, vistos só em tentativa 0; metas em revisão depois da edição: None de 95
- VS_both_30: perdidos 0 = alvo 0 + colaterais 0; mantidos no estado 346, vistos em resolução aceita 148, vistos só em tentativa 0; metas em revisão depois da edição: None de 71
- MV_distinct: {'seedsEdited': 89, 'seedsWithConflict': 89}
- MF_distinct: {'seedsEdited': 89, 'seedsWithConflict': 89}
- VS_distinct: {'seedsEdited': 89, 'seedsWithConflict': 89}
