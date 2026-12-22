# Resultados das extensões contra o registro prévio

Atualizado em 21/12/2026. Cada linha remete ao arquivo que gera o número. Tabelas completas: `e0/e0_tabelas.md`, `e1/e1_tabelas.md`, `e6/e6_tabela.md`, `../spec/README.md`.

## Atualização de 22/12/2026 (artigo v7)

O S7 foi refeito (`bench/runs/s7v7/`, análise `bench/e1_s7v7.py`, tabelas `e1/s7v7_tabelas.md`): mesma carga por ensaio em todas as linhas (a linha sem memória da ERI-GO usava outra semente), critério de estado final além do de recebimento, cliente do PEI do núcleo (`CLIENT=core`) e um terceiro passo com edição ordinária sobre meta em conflito. Com 30% de respostas perdidas: nenhuma linha perdeu edição por nenhum dos critérios (0/860 valores finais); VER-M sem memória teve conflito falso em 140/200 ensaios; o cliente do núcleo teve 1,71 tentativas de revisão por ensaio contra 1,76 do cliente de referência; H5.4 continua não refutada pelo critério registrado (HL −1,00, IC [−1,00; 0,00]) e, pareada, o MV-M precisou de menos tentativas em 98 de 200 ensaios e de mais em 0. Terceiro passo: o MV-M descartou sem revisão 475 valores concorrentes, em todos os 204 ensaios em que houve a edição ordinária; a VER-M não descartou nenhum. Os números da tabela abaixo para H5.1, H5.3 e H5.4 são da rodada anterior e foram substituídos no artigo por estes. Modelo: invariante `NoSilentOverwrite` e m9/m10 (`../spec/README.md`).

## Veredito por hipótese

| Hipótese | Veredito | Evidência |
|---|---|---|
| H5.1 preservação no MV-M | Confirmada | S6: 0% de descarte silencioso com e sem defasagem; S7: 0 de 1.081 e 0 de 1.072 edições finais perdidas (sem e com 30% de respostas perdidas) |
| H5.2 coerência da meta | Confirmada, por construção | 0% de metas incoerentes no MV-M e na VER-M; vale pelas definições, relatada como verificação |
| H5.3 reenvio sem memória no MV-M | Confirmada | Com 30% de respostas perdidas: MV-M sem nenhuma memória de operações, 0 de 200 ensaios com conflito falso; VER-M sem memória, 143 de 200 |
| H5.4 rodadas de revisão iguais | Confirmada na comparação justa | Com o lote inteiro por requisição, a VER-M e o MV-M têm a mesma média de tentativas (1,15 e 1,18) e 0 resoluções obsoletas. Com uma operação por requisição (ERI-GO), a VER-M precisa de mais tentativas (1,64 e 1,75; p < 0,001). A diferença vem da granularidade das mensagens, não da política |
| H5.5 MV-M com mais metadados | Refutada numa rodada; confirmada em regime contínuo | Primeira rodada: MV-M 9,0 e VER-M 14,3 bytes por edição. Após 30 rodadas (p = 0,05): MV-M 23,2 / 31,2 / 38,5 bytes para 2 / 3 / 4 profissionais, contra 18,0 da VER-M. São dezenas de bytes, sem efeito prático na banda |
| H7.1 invariantes com memória | Confirmada nos limites verificados | TLC: até 3 dispositivos ou 3 edições, 8,7 milhões de estados, nenhuma violação |
| H7.2 contraexemplo sem memória | Confirmada | TLC: conflito falso em 4 passos, o mesmo caminho do achado A1 |
| H8.1 VER-M acima da VER-C, diferença crescente com p | Primeira parte confirmada; segunda refutada | VER-M acima da VER-C nos 15 pontos. A diferença cresce até p ≈ 0,1–0,2 e depois cai por saturação (k = 4: 4,2 → 17,7 → 4,3 pontos percentuais) |
| H8.2 VER-M abaixo de 10% com p ≤ 0,05 e k = 2 | Confirmada, por margem estreita | p = 0,05, k = 2: 9,77% [9,59; 9,95]. Com k = 3 já são 24,1%, e com k = 4, 38,9% |
| H2b.1 núcleo sem perda nem duplicata na bancada | Confirmada | 130 ensaios, 77.100 registros, 120 encerramentos forçados: 0 perdas, 0 duplicatas (limite superior 0,005% por registro) |
| H2b.2 controle de sensibilidade | Confirmada | Mesmo cliente com servidor sem deduplicação: duplicatas em 10 de 10 ensaios de S5P/P2 (150 por ensaio), 0 em P1 e P3 |
| Custos E2b (descritivos) | — | 4 de 30 comparações diferem após Holm, todas de latência local: o núcleo grava 0,023–0,058 ms mais devagar que o client.js na mesma máquina |
| H6.x (Android, rede real, energia) | Não testadas ainda | Campo com o Bel (`field/ROTEIRO.md`) |

O simulador da E6 foi conferido contra a probabilidade exata, calculada por enumeração: 1 das 30 verificações (15 pontos para a VER-C e 15 para a VER-M; o MV-M coincide com a VER-M) ficou fora do IC 95%; o esperado ao acaso seria 1,5.

## O que isso muda na tese do artigo

1. **A proposta não é mais segura que o CRDT.** Sob a mesma carga, o registrador multivalor por meta preserva as mesmas edições, abre as mesmas revisões e dispensa a memória de operações, porque a junção é idempotente. O registro prévio já previa isso. A vantagem da proposta que sobra é de engenharia: histórico de operações auditável no servidor, cliente sem vetores de versão e metadados por edição constantes com o número de profissionais. Nenhuma delas é de segurança.
2. **A memória de opId evita o conflito falso, não a duplicação.** O TLC (modelo m3) mostra que, sem a memória, o encadeamento já impede a aplicação dupla. O artigo da ERI-GO não separa esses dois papéis, e o texto novo precisa separá-los.
3. **A unidade por meta só é defensável com coedição rara e equipe pequena.** Com 2 profissionais e 5% de coedição por par, 1 em cada 10 sincronizações exige revisão humana. Com 3 profissionais, 1 em cada 4. Isso precisa estar na discussão, com a curva, e é o motivo de estimar a taxa real de coedição nas escolas.
4. **A vantagem do MV-M em rodadas de revisão sumiu quando a granularidade foi igualada.** Isso também se aplica ao artigo da ERI-GO: parte das resoluções obsoletas da Tabela 5 (76 de 328) é efeito de enviar uma operação por requisição.

5. **O núcleo compartilhado reproduz a integridade da bancada, e os testes acharam um defeito.** Com dois drenadores concorrentes, o `drain` girava sem ceder quando todos os pendentes estavam em voo no outro. O app usa um drenador e não era afetado, mas a correção entrou com teste de regressão.
