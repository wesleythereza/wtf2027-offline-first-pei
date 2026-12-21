# E2b — núcleo compartilhado (core/) sob a bancada

## H2b.1 — integridade

| Cenário | Ensaios | Registros | Perdidos | Duplicatas | Fora de ordem | Encerramentos | Terminou |
|---|---|---|---|---|---|---|---|
| S1 n=300 | 10 | 3000 | 0 | 0 | 0 | 0 | 10/10 |
| S2 n=10 | 10 | 100 | 0 | 0 | 0 | 0 | 10/10 |
| S2 n=100 | 10 | 1000 | 0 | 0 | 0 | 0 | 10/10 |
| S2 n=1000 | 10 | 10000 | 0 | 0 | 0 | 0 | 10/10 |
| S3 n=300 | 10 | 3000 | 0 | 0 | 0 | 0 | 10/10 |
| S4/resp0.1 n=500 | 10 | 5000 | 0 | 0 | 700 | 0 | 10/10 |
| S4/resp0.3 n=500 | 10 | 5000 | 0 | 0 | 600 | 0 | 10/10 |
| S4L/L1 n=500 | 10 | 5000 | 0 | 0 | 200 | 0 | 10/10 |
| S4L/L2 n=500 | 10 | 5000 | 0 | 0 | 400 | 0 | 10/10 |
| S5P/P1 n=1000 | 10 | 10000 | 0 | 0 | 0 | 30 | 10/10 |
| S5P/P2 n=1000 | 10 | 10000 | 0 | 0 | 0 | 30 | 10/10 |
| S5P/P3 n=1000 | 10 | 10000 | 0 | 0 | 0 | 30 | 10/10 |
| S5R n=1000 | 10 | 10000 | 0 | 0 | 0 | 30 | 10/10 |

Total: 130 ensaios, 77100 registros, 0 perdidos, 0 duplicatas, 120 encerramentos forçados. Limite superior (95%): 0.0048% por registro, 2.8% por ensaio.

## H2b.2 — controle (mesmo cliente, servidor sem deduplicação, S5P)

| Ponto | Ensaios com duplicata | Duplicatas |
|---|---|---|
| P1 | 0/10 | 0 |
| P2 | 10/10 | 1500 |
| P3 | 0/10 | 0 |

H2b.2 confirmada: P2 com duplicatas em 10 de 10 ensaios.

## Custos — núcleo (B) × client.js (A), mesma máquina; diferença B − A

| Cenário | Métrica | Mediana A | Mediana B | HL | IC 95% | p | p (Holm) |
|---|---|---|---|---|---|---|---|
| S1 n=300 | latência local p50 (ms) | 0.344 | 0.379 | 0.038 | [0.024; 0.060] | 0.000 | 0.006 |
| S1 n=300 | latência local p95 (ms) | 0.720 | 0.842 | 0.090 | [-0.062; 0.208] | 0.247 | 1.000 |
| S1 n=300 | drenagem (ms) | 6247.500 | 6274.000 | 32.000 | [13.000; 47.000] | 0.005 | 0.118 |
| S1 n=300 | requisições | 300.000 | 300.000 | 0.000 | [0.000; 0.000] | 1.000 | 1.000 |
| S1 n=300 | processamento no servidor por registro (ms) | 0.526 | 0.515 | -0.001 | [-0.042; 0.041] | 0.971 | 1.000 |
| S2 n=10 | latência local p50 (ms) | 0.170 | 0.193 | 0.027 | [-0.014; 0.057] | 0.123 | 1.000 |
| S2 n=10 | latência local p95 (ms) | 0.297 | 0.352 | 0.081 | [-0.022; 0.212] | 0.075 | 1.000 |
| S2 n=10 | drenagem (ms) | 465.000 | 467.000 | 3.500 | [-436.000; 449.000] | 0.912 | 1.000 |
| S2 n=10 | requisições | 1.000 | 1.000 | 0.000 | [0.000; 0.000] | 1.000 | 1.000 |
| S2 n=10 | processamento no servidor por registro (ms) | 0.070 | 0.074 | 0.004 | [-0.009; 0.021] | 0.315 | 1.000 |
| S2 n=100 | latência local p50 (ms) | 0.180 | 0.199 | 0.025 | [-0.004; 0.046] | 0.063 | 1.000 |
| S2 n=100 | latência local p95 (ms) | 0.287 | 0.338 | 0.050 | [-0.026; 0.099] | 0.143 | 1.000 |
| S2 n=100 | drenagem (ms) | 643.000 | 647.000 | 2.000 | [-470.000; 483.000] | 0.971 | 1.000 |
| S2 n=100 | requisições | 2.000 | 2.000 | 0.000 | [0.000; 0.000] | 1.000 | 1.000 |
| S2 n=100 | processamento no servidor por registro (ms) | 0.016 | 0.016 | -0.000 | [-0.002; 0.003] | 0.853 | 1.000 |
| S2 n=1000 | latência local p50 (ms) | 0.075 | 0.097 | 0.023 | [0.011; 0.039] | 0.002 | 0.044 |
| S2 n=1000 | latência local p95 (ms) | 0.209 | 0.271 | 0.058 | [0.027; 0.120] | 0.002 | 0.044 |
| S2 n=1000 | drenagem (ms) | 713.000 | 707.000 | -0.500 | [-443.000; 437.000] | 1.000 | 1.000 |
| S2 n=1000 | requisições | 20.000 | 20.000 | 0.000 | [0.000; 0.000] | 1.000 | 1.000 |
| S2 n=1000 | processamento no servidor por registro (ms) | 0.012 | 0.012 | -0.001 | [-0.002; 0.001] | 0.684 | 1.000 |
| S4/resp0.1 n=500 | latência local p50 (ms) | 0.135 | 0.172 | 0.025 | [-0.006; 0.054] | 0.105 | 1.000 |
| S4/resp0.1 n=500 | latência local p95 (ms) | 0.253 | 0.312 | 0.044 | [-0.018; 0.102] | 0.190 | 1.000 |
| S4/resp0.1 n=500 | drenagem (ms) | 1958.500 | 1942.500 | -8.000 | [-703.000; 690.000] | 0.796 | 1.000 |
| S4/resp0.1 n=500 | requisições | 11.000 | 11.000 | 0.000 | [-1.000; 1.000] | 1.000 | 1.000 |
| S4/resp0.1 n=500 | processamento no servidor por registro (ms) | 0.021 | 0.019 | -0.001 | [-0.004; 0.002] | 0.436 | 1.000 |
| S4/resp0.3 n=500 | latência local p50 (ms) | 0.122 | 0.162 | 0.041 | [0.016; 0.063] | 0.002 | 0.044 |
| S4/resp0.3 n=500 | latência local p95 (ms) | 0.259 | 0.312 | 0.055 | [0.015; 0.096] | 0.009 | 0.223 |
| S4/resp0.3 n=500 | drenagem (ms) | 2310.000 | 2247.500 | -5.500 | [-323.000; 320.000] | 0.971 | 1.000 |
| S4/resp0.3 n=500 | requisições | 13.500 | 13.500 | 0.000 | [-1.000; 1.000] | 1.000 | 1.000 |
| S4/resp0.3 n=500 | processamento no servidor por registro (ms) | 0.017 | 0.017 | -0.001 | [-0.003; 0.001] | 0.218 | 1.000 |

4 de 30 comparações com p < 0,05 após Holm.
