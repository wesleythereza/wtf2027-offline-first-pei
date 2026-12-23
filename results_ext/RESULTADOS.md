# Resultados das extensões contra o registro prévio

Atualizado em 21/12/2026. Cada linha remete ao arquivo que gera o número. Tabelas completas: `e0/e0_tabelas.md`, `e1/e1_tabelas.md`, `e6/e6_tabela.md`, `../spec/README.md`.

## Atualização de 23/12/2026 (artigo v10, pareceres da v9)

Sem dados novos. Conclusão de custo reescrita pelos limites de p da fórmula exata (maior p com revisão abaixo de 10%: 0,051 com k=2 e G=2; 0,019 / 0,0098 com k=3 / 4 e G=2; 0,010 / 0,0036 / 0,0019 com G=10), em vez de "só para dois profissionais com duas metas". Afirmações sobre o registrador por meta e por campo separadas (o MV-M substitui valores também em edições de campo intocado: 105). Agregador `e1_s7v9.py` com pasta de saída, conferência de cardinalidade e conflito falso por meta na tabela do MV-F; roteiros com espera por PID e aspas.

## Atualização de 23/12/2026 (artigo v9, pareceres da v8)

- **MV-F refeito** (`bench/s7v9_mvf.sh`, dados em `e1/s7v9/`, análise `bench/e1_s7v9.py`, tabelas `e1/s7v9_tabelas.md`; as demais linhas são as da v8): o servidor passou a registrar a entrada de cada meta em revisão. Conflito falso por meta no MV-F: 0 de 200 ensaios (0% e 30% de respostas perdidas); 235 episódios por meta com 30%. Integridade, tentativas (1,18) e retransmissões (403) iguais às da v8, a menos da variação de tempo.
- **Terceiro passo, metas que continuaram em revisão depois da edição** (251 edições): MV-M 0 (a escrita domina todos os irmãos, por construção); MV-F 159 (85/85 em campo intocado, 58/95 em campo editado por um dispositivo, 16/71 por ambos); VER-M 251 (a edição vira alternativa, por construção). Substituídos sem revisão registrada: MV-M 475 de 1.520 (237 no campo reescrito, 238 em outros), MV-F 237 (0 colaterais), VER-M 0. Os valores substituídos estavam na réplica do editor: são perda só se a interface não os mostrar.
- **Critério de recebimento**: por valor nos registradores (0/860) e por identidade de operação na VER-M (0/1.403); o de estado final é comum.
- **VER-M sem memória**: 45 valores vistos só em tentativas respondidas como obsoletas; nessa linha, 168 resoluções foram reenviadas depois de aplicadas.

## Atualização de 22/12/2026 (artigo v8)

Esta seção substitui as atualizações anteriores; a tabela "Veredito por hipótese" abaixo foi atualizada para a v8.

- **S7** refeito em `bench/runs/s7v8/` (cópia em `e1/s7v8/`, análise `bench/e1_s7v8.py`, tabelas `e1/s7v8_tabelas.md`): mesma carga por ensaio em todas as linhas; recebimento e estado final sobre os mesmos valores; classificação dos valores mantidos; controle MV-F (registrador por campo com revisão por meta). Nenhuma linha perdeu valor por nenhum critério. Com 30% de respostas perdidas, a VER-M sem memória teve conflito falso em 145/200 ensaios, e 45 valores só foram vistos em resoluções respondidas como obsoletas (sem memória de resoluções, o reenvio de uma resolução já aplicada é respondido como obsoleto).
- **Terceiro passo** (edição ordinária sobre meta em conflito; 100 ensaios por variante, as mesmas 89 cargas com conflito): o MV-M descartou sem revisão 475 valores (237 no campo reescrito, 238 em outros campos), em todos os 204 ensaios-variante com a edição; o MV-F, 237 (todos no campo reescrito, nenhum colateral); a VER-M, nenhum.
- **Android**: o roteiro religava a rede no início de todo ensaio. Os 30 ensaios do S2 da r2 rodaram sem queda e, provavelmente, os 30 ensaios S5D sem disparo da r3 também; contam só como integridade com rede. S2 e S5D refeitos na r4 com o roteiro corrigido.

## Veredito por hipótese

| Hipótese | Veredito | Evidência |
|---|---|---|
| H5.1 preservação no MV-M | Confirmada nas cargas registradas; violada no terceiro passo (adicionado depois, exploratório) | S6: 0% de descarte silencioso; S7 v8: 0/849 e 0/860 valores perdidos (sem e com 30% de respostas perdidas). Terceiro passo: 475 de 1.520 valores substituídos sem revisão registrada (238 fora do campo reescrito); o MV-F, 237 (só no campo reescrito), mantendo a meta em revisão em 159 de 251 edições |
| H5.2 coerência da meta | Confirmada, por construção | 0% de metas incoerentes no MV-M e na VER-M; vale pelas definições, relatada como verificação |
| H5.3 reenvio sem memória no MV-M | Confirmada | Com 30% de respostas perdidas: MV-M sem memória de operações, 0 de 200 ensaios com conflito falso; VER-M sem memória, 145 de 200 (S7 v8) |
| H5.4 rodadas de revisão iguais | Não refutada pelo critério registrado; iguais na comparação justa | Com lote inteiro por requisição, 200/200 ensaios pareados com o mesmo número de tentativas e 0 resoluções obsoletas. Com uma operação por requisição, a VER-M precisa de mais tentativas (1,81 contra 1,18 com 30% de perda; HL −1,00, IC [−1,00; 0,00]); pareado, o MV-M precisa de menos em 101 de 200 e de mais em 0 (S7 v8) |
| H5.5 MV-M com mais metadados | Refutada numa rodada; confirmada em regime contínuo | Primeira rodada: MV-M 9,0 e VER-M 14,3 bytes por edição. Após 30 rodadas (p = 0,05): MV-M 23,2 / 31,2 / 38,5 bytes para 2 / 3 / 4 profissionais, contra 18,0 da VER-M. São dezenas de bytes, sem efeito prático na banda |
| H7.1 invariantes com memória | Confirmada nos limites verificados | TLC: até 3 dispositivos ou 3 edições, 8,7 milhões de estados, nenhuma violação |
| H7.2 contraexemplo sem memória | Confirmada | TLC: conflito falso em 4 passos, o mesmo caminho do achado A1 |
| H8.1 VER-M acima da VER-C, diferença crescente com p | Parcialmente confirmada | VER-M acima da VER-C nos 15 pontos. A diferença cresce com p só para k = 2; para k = 3 e 4 cai por saturação |
| H8.2 VER-M abaixo de 10% com p ≤ 0,05 e k = 2 | Confirmada, por margem estreita | p = 0,05, k = 2, duas metas: 9,75% exato (9,77% simulado, IC [9,59; 9,95]); entre rodadas com edição, 15,3%. Com k = 3, 23,9%; com k = 4, 38,9% |
| H2b.1 núcleo sem perda nem duplicata na bancada | Confirmada | 130 ensaios, 77.100 registros, 120 encerramentos forçados: 0 perdas, 0 duplicatas (limites superiores unilaterais de 95%: 2,3% por ensaio e, nominalmente, 0,0039% por registro) |
| H2b.2 controle de sensibilidade | Confirmada | Mesmo cliente com servidor sem deduplicação: duplicatas em 10 de 10 ensaios de S5P/P2 (150 por ensaio), 0 em P1 e P3 |
| Custos E2b (descritivos) | — | 4 de 30 comparações diferem após Holm, todas de latência local: o núcleo grava 0,023–0,058 ms mais devagar que o client.js na mesma máquina |
| H6.x (Android, rede real, energia) | Não executadas; trabalho futuro | Emulador relatado à parte (desvios do PREREG); roteiro de campo em `field/ROTEIRO.md` |

O simulador da E6 foi conferido contra a probabilidade exata, calculada por enumeração: 1 das 30 verificações (15 pontos para a VER-C e 15 para a VER-M; o MV-M coincide com a VER-M) ficou fora do IC 95%; o esperado ao acaso seria 1,5.

## O que isso muda na tese do artigo

1. **A proposta não é mais segura que o CRDT.** Sob a mesma carga, o registrador multivalor por meta preserva as mesmas edições, abre as mesmas revisões e dispensa a memória de operações, porque a junção é idempotente. O registro prévio já previa isso. A vantagem da proposta que sobra é de engenharia: histórico de operações auditável no servidor, cliente sem vetores de versão e metadados por edição constantes com o número de profissionais. Nenhuma delas é de segurança.
2. **A memória de opId evita o conflito falso, não a duplicação.** O TLC (modelo m3) mostra que, sem a memória, o encadeamento já impede a aplicação dupla. O artigo da ERI-GO não separa esses dois papéis, e o texto novo precisa separá-los.
3. **A unidade por meta só é defensável com coedição rara e equipe pequena.** Com 2 profissionais e 5% de coedição por par, 1 em cada 10 sincronizações exige revisão humana. Com 3 profissionais, 1 em cada 4. Isso precisa estar na discussão, com a curva, e é o motivo de estimar a taxa real de coedição nas escolas.
4. **A vantagem do MV-M em rodadas de revisão sumiu quando a granularidade foi igualada.** Isso também se aplica ao artigo da ERI-GO: parte das resoluções obsoletas da Tabela 5 (76 de 328) é efeito de enviar uma operação por requisição.

5. **O núcleo compartilhado reproduz a integridade da bancada, e os testes acharam um defeito.** Com dois drenadores concorrentes, o `drain` girava sem ceder quando todos os pendentes estavam em voo no outro. O app usa um drenador e não era afetado, mas a correção entrou com teste de regressão.
