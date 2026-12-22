| Cenário | n | Ensaios | Registros | Perdidos | Duplicatas | Pendentes | Reentregues (absorvidos) | Encerramentos efetivos | p95 grav. (mediana, ms) | Drenagem (mediana, s) |
|---|---|---|---|---|---|---|---|---|---|---|
| S2 | 10 | 10 | 100 | 0 | 0 | 0 | 0 | 0 | 13.7 | 10.74 |
| S2 | 100 | 10 | 1000 | 0 | 0 | 0 | 0 | 0 | 9.6 | 10.99 |
| S2 | 1000 | 10 | 10000 | 0 | 0 | 0 | 0 | 0 | 8.5 | 5.95 |
| S5D | 1000 | 50 | 50000 | 0 | 0 | 0 | 11300 | 150 | — | 3.83 |

Total: 80 ensaios, 61100 registros, 0 perdidos, 0 duplicatas, 0 pendentes, 150 encerramentos efetivos.
Limite superior (95%) da probabilidade de perda por registro: 4.90e-05
Limite superior (95%) da probabilidade de duplicata por registro: 4.90e-05
Limite superior (95%) da probabilidade de falha por encerramento efetivo: 1.98%
Fração já entregue no instante do encerramento: mín 0.02, mediana 0.05, máx 0.40 (n=150)
Ensaios com queda verificada (requisições recusadas e nada entregue antes de religar): 80 de 80; recusadas por ensaio 2–23; primeira entrega após religar: mediana 0.8 s
Aparelhos: [('sdk_gphone64_x86_64', 'android 14')]
