# E1 — VER-M × MV-M

## S6 (10.000 ensaios por defasagem, carga pareada)

| Política | Defasagem (s) | (i) perda de campo de autor único | (iii) descarte silencioso | (iv) preservação | (v) meta incoerente | Ensaios com revisão | Bytes de metadados por edição (1 rodada) |
|---|---|---|---|---|---|---|---|
| LWW-D | 0 | 44,3% | 100,0% | 0,0% | 0,0% | 0,0% | — |
| LWW-C | 0 | 0,0% | 100,0% | 0,0% | 100,0% | 0,0% | — |
| VER-C | 0 | 0,0% | 0,0% | 100,0% | 92,6% | 47,0% | 14,1 |
| VER-M | 0 | 0,0% | 0,0% | 100,0% | 0,0% | 82,9% | 14,3 |
| MV-M | 0 | 0,0% | 0,0% | 100,0% | 0,0% | 82,9% | 9,0 |
| LWW-D | -600 | 45,5% | 100,0% | 0,0% | 0,0% | 0,0% | — |
| LWW-C | -600 | 0,0% | 100,0% | 0,0% | 100,0% | 0,0% | — |
| VER-C | -600 | 0,0% | 0,0% | 100,0% | 92,9% | 47,9% | 14,1 |
| VER-M | -600 | 0,0% | 0,0% | 100,0% | 0,0% | 83,3% | 14,3 |
| MV-M | -600 | 0,0% | 0,0% | 100,0% | 0,0% | 83,3% | 9,0 |
| LWW-D | 600 | 45,3% | 100,0% | 0,0% | 0,0% | 0,0% | — |
| LWW-C | 600 | 0,0% | 100,0% | 0,0% | 100,0% | 0,0% | — |
| VER-C | 600 | 0,0% | 0,0% | 100,0% | 93,2% | 47,0% | 14,1 |
| VER-M | 600 | 0,0% | 0,0% | 100,0% | 0,0% | 82,8% | 14,3 |
| MV-M | 600 | 0,0% | 0,0% | 100,0% | 0,0% | 82,8% | 9,0 |

## S7 (200 ensaios por configuração, 5% de requisições perdidas, atraso 0–30 ms)

| Política | Respostas perdidas | Edições finais perdidas | Ensaios com conflito falso | Retransmissões de edição | Tentativas de revisão por ensaio (média) | Resoluções que não fecharam a meta | Propagação aplicada | Convergência |
|---|---|---|---|---|---|---|---|---|
| MV-M | 0% | 0/1081 | 0/200 | 37 | 1,15 | 0/229 | 400/400 | 200/200 |
| VER-M com memória, 1 operação por requisição (ERI-GO) | 0% | 0/1393 (operações) | 0/200 | 70 | 1,64 | 76/328 | 400/400 | 200/200 |
| VER-M com memória, lote inteiro por requisição | 0% | 0/1393 (operações) | 0/200 | 35 | 1,15 | 0/229 | 400/400 | 200/200 |
| VER-M sem memória, 1 operação por requisição (ERI-GO) | 0% | 0/1386 (operações) | 0/200 | 70 | 1,52 | 71/304 | 400/400 | 200/200 |
| MV-M | 30% | 0/1072 | 0/200 | 396 | 1,18 | 0/235 | 400/400 | 200/200 |
| VER-M com memória, 1 operação por requisição (ERI-GO) | 30% | 0/1403 (operações) | 0/200 | 682 | 1,75 | 60/351 | 400/400 | 200/200 |
| VER-M com memória, lote inteiro por requisição | 30% | 0/1403 (operações) | 0/200 | 407 | 1,18 | 0/235 | 400/400 | 200/200 |
| VER-M sem memória, 1 operação por requisição (ERI-GO) | 30% | 0/1391 (operações) | 143/200 | 713 | 2,88 | 155/575 | 254/400 | 200/200 |

## H5.4 — tentativas de revisão por ensaio, MV-M − VER-M (com memória)

A comparação justa é com a VER-M em lote inteiro: o MV-M envia o estado da meta numa só mensagem.

- 0% de respostas perdidas, VER-M 1 operação por requisição: média VER-M 1,64, MV-M 1,15; Hodges–Lehmann 0,00, IC [-1,00; 0,00], p = 0,000
- 0% de respostas perdidas, VER-M lote inteiro: média VER-M 1,15, MV-M 1,15; Hodges–Lehmann 0,00, IC [0,00; 0,00], p = 1,000
- 30% de respostas perdidas, VER-M 1 operação por requisição: média VER-M 1,75, MV-M 1,18; Hodges–Lehmann -1,00, IC [-1,00; 0,00], p = 0,000
- 30% de respostas perdidas, VER-M lote inteiro: média VER-M 1,18, MV-M 1,18; Hodges–Lehmann 0,00, IC [0,00; 0,00], p = 1,000

## H5.5 — bytes de metadados por edição ao longo das rodadas (p = 0,05; 1.000 ensaios)

| Profissionais | Rodada 1 VER-M | Rodada 1 MV-M | Rodada 10 VER-M | Rodada 10 MV-M | Rodada 30 VER-M | Rodada 30 MV-M |
|---|---|---|---|---|---|---|
| 2 | 15,6 | 9,4 | 16,0 | 18,0 | 18,0 | 23,2 |
| 3 | 15,7 | 9,2 | 16,2 | 26,7 | 18,0 | 31,2 |
| 4 | 15,7 | 9,3 | 16,5 | 33,5 | 18,0 | 38,5 |
