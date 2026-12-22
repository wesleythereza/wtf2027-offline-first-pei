# Registro prévio de hipóteses e análise — extensão para o WTF 2027

Registrado em 21/12/2026, **antes** de qualquer execução das extensões E1 (CRDT), E2 (Android), E3 (rede real), E5 (modelo) e E6 (curva de custo). O histórico do git é a prova da data. Qualquer mudança posterior vai para a seção *Desvios*, com data e motivo, e o texto original fica onde está.

O artigo de base é o da ERI-GO 2026 (ramo congelado `erigo-2026`, pasta `bench/`). As questões QA1–QA4 dele são reaproveitadas como linha de base. As hipóteses abaixo tratam só do que é novo.

## Políticas comparadas

| Código | Política | Origem |
|---|---|---|
| LWW-D | Último a escrever vence, por documento | ERI-GO |
| LWW-C | Último a escrever vence, por campo | ERI-GO |
| VER-C | Versão por campo, encadeamento por opId, conflito explícito | ERI-GO |
| VER-M | Versão por meta, encadeamento por opId, conflito explícito (proposta) | ERI-GO |
| MV-M | Registrador multivalor por meta: o valor é a tupla (objetivo, estratégia, critério), com vetor de versão por dispositivo e junção por estado | **E1, novo** |

## Hipóteses

Cada hipótese diz o resultado esperado e o que a refuta. Um resultado que refuta a hipótese é relatado como refutação; a tese do artigo se ajusta ao dado, não o contrário.

### QA5 — CRDT (E1)

- **H5.1 Preservação.** MV-M descarta 0 edições concorrentes sem aviso nos cenários S6 e S7, como VER-M. *Refuta:* qualquer descarte silencioso em MV-M.
- **H5.2 Coerência da meta.** MV-M tem 0% de metas com combinação não revisada, como VER-M. Esta propriedade vale **por construção** nas duas políticas e será relatada como verificação, não como achado.
- **H5.3 Reenvio sem memória.** Sob 30% de respostas perdidas, MV-M não gera conflito falso **sem** memória de opId, porque a junção por estado é idempotente. VER-M precisa da memória para o mesmo resultado (ablação de S7). *Refuta:* conflito falso em MV-M sob reenvio.
- **H5.4 Resolução concorrente.** Quando uma alternativa chega depois de uma resolução que não a viu, VER-M rejeita a resolução como obsoleta e MV-M mantém a alternativa como valor irmão. Nos dois casos, a meta volta à revisão. Espera-se o **mesmo número de rodadas de revisão** por ensaio (diferença de Hodges–Lehmann com IC 95% contendo 0). *Refuta:* IC que exclui 0.
- **H5.5 Metadados.** MV-M carrega mais bytes de metadados por operação do que VER-M, e a diferença cresce com o número de dispositivos (2, 3, 4), porque o vetor de versão tem uma entrada por dispositivo. *Refuta:* MV-M com metadados iguais ou menores.

**Consequência combinada.** Se H5.1–H5.4 se confirmarem, VER-M **não é mais segura** que MV-M. A contribuição passa a ser a comparação de custos (metadados, histórico auditável no servidor, cliente sem vetores) e a unidade derivada do domínio. Essa reformulação está prevista aqui, antes dos dados.

### QA6 — Fora da bancada (E2, E3, E4)

- **H6.1 Integridade em Android.** A V3 tem 0 perdas e 0 duplicatas em S2, S3, S4 e S5P em cada aparelho, com 10 repetições. Relatar o limite superior de Clopper–Pearson (95%) por registro.
- **H6.2 Latência local.** O p95 da gravação local na outbox fica abaixo de 100 ms no aparelho de entrada, o limiar de resposta percebida como imediata. *Refuta:* p95 ≥ 100 ms em qualquer cenário.
- **H6.3 Rede real.** Com os traços medidos nas escolas reproduzidos via `tc netem`, a V3 mantém H6.1, e a V1 perde ações em proporção ao tempo sem rede do traço. Relatar a correlação de Spearman entre a fração de tempo sem rede e a fração de ações perdidas da V1.
- **H6.4 Energia.** Em ≥ 100 cortes de alimentação durante a gravação, `PRAGMA integrity_check` retorna `ok` e nenhum registro cujo `COMMIT` local foi confirmado se perde. Se a E4 for cortada, esta hipótese não é testada e isso é declarado.

### QA7 — Verificação de modelo (E5)

- **H7.1** Com memória de opId e de resoluções, o TLC não encontra violação de NoLostEdit, NoDoubleApply, NoFalseConflict e StaleResolutionRejected no modelo limitado (2 dispositivos, 1 meta, até 3 edições por dispositivo, canal com perda de resposta e reenvio, revisor).
- **H7.2** Sem a memória de opId, o TLC encontra um contraexemplo de NoFalseConflict, e o caminho do contraexemplo é o mesmo observado na ablação de S7: a primeira avaliação aplica a edição, a resposta se perde e o reenvio abre um conflito contra a própria escrita do dispositivo.
- Os limites do modelo e o número de estados distintos são relatados. Uma propriedade verificada no modelo limitado não é apresentada como prova para qualquer número de dispositivos.

### QA8 — Custo da revisão (E6)

- Grade: probabilidade de dois profissionais editarem a mesma meta no mesmo intervalo offline p ∈ {0,01; 0,05; 0,10; 0,20; 0,50}; profissionais k ∈ {2, 3, 4}; políticas VER-C, VER-M e MV-M.
- **H8.1** A fração de ensaios com revisão de VER-M é maior que a de VER-C em todos os pontos da grade, e a diferença cresce com p.
- **H8.2** Para p ≤ 0,05 e k = 2, a fração de ensaios com revisão de VER-M é menor que 10%. *Refuta:* ≥ 10%. Esse é o regime em que a proposta é defensável na prática, e o número decide como a seção de discussão é escrita.
- A curva simulada é comparada com a expressão analítica da probabilidade de coedição da mesma meta. Uma divergência acima do IC da simulação indica erro no simulador e é investigada antes de qualquer relato.

## Plano de análise

- **Comparações de custo:** 30 execuções por configuração. Diferença estimada por Hodges–Lehmann com IC 95% exato, coerente com o teste de Mann–Whitney bilateral. Correção de Holm dentro de cada família (uma família por QA).
- **Proporções e zeros:** IC de Clopper–Pearson (95%). Um zero é relatado com o seu limite superior, nunca sozinho.
- **Sementes:** derivadas com `hashSeed` dos parâmetros, como na ERI-GO, gravadas em cada registro.
- **Exclusões:** nenhuma. Execuções que atingem o tempo-limite entram nas tabelas e são contadas à parte.
- **Propriedades por construção** (UNIQUE no servidor, ordem por sequência gerada, colunas iii–v do S6, H5.2) ficam numa tabela própria de verificações, separada dos resultados empíricos.
- **Tabelas e números do texto** saem de script (`values.json`), nunca digitados.


## E2b — núcleo compartilhado sob a bancada completa (registrado em 21/12/2026, antes da execução)

O app e a bancada passam a compartilhar `core/`. A E2b roda o núcleo (`bench/client_core.js`, mesmo protocolo de `client.js`) sob `harness.js`, em S1, S2, S3, S4, S4L, S5R e S5P, com 10 repetições e as mesmas sementes da ERI-GO, só na variante proposta.

- **H2b.1** 0 perdas e 0 duplicatas em todos os ensaios. Relatar o limite superior de Clopper–Pearson (95%) por registro e por ensaio. *Refuta:* qualquer perda ou duplicata.
- **H2b.2** Controle de sensibilidade: o mesmo cliente contra o servidor sem deduplicação (`VARIANTS=queue-naive`) produz duplicatas em S5P/P2 em pelo menos 8 de 10 ensaios. *Se falhar:* os pontos de corte não estão onde se supõe, e H2b.1 não vale como evidência.
- **Custos** (latência local p50/p95, drenagem, requisições) são descritivos, comparados com a V3 publicada por Hodges–Lehmann com Holm, sem hipótese direcional.

## Desvios

- 21/12/2026, antes de qualquer experimento: a referência à tag `erigo-2026` foi trocada pelo ramo congelado de mesmo nome, porque o envio de tags não está disponível. Nenhuma hipótese ou análise mudou.
- 21/12/2026, E6 (definida no código antes da execução e registrada aqui depois dela): a probabilidade p da grade foi operacionalizada assim: cada profissional toca cada meta com probabilidade q = √p, de modo que um par toca a mesma meta com probabilidade p. Ao tocar, faz 1 ou 2 edições em campos sorteados da meta.
- 21/12/2026, durante a análise: para amostras grandes (n·m > 2.500) ou com empates, o IC de Hodges–Lehmann usa a aproximação normal de U, e o p usa a aproximação normal com correção de empates. A distribuição exata só vale sem empates e não cabe em memória para 200 × 200. A conclusão da E0 (2 de 28 após Holm) não mudou.
- 21/12/2026, durante a análise da E1: a primeira comparação de H5.4 estava confundida pela granularidade das mensagens. A VER-M do S7 envia uma operação por requisição; o MV-M envia o estado da meta inteiro. Foi acrescentada uma rodada da VER-M com o lote inteiro por requisição (`pei_harness_batch.js`), que é a comparação justa. As duas são relatadas.
- 21/12/2026, durante a análise da E1: H5.5 foi medida em dois regimes, primeira rodada e 30 rodadas, porque o vetor de versão acumula entradas ao longo do uso. Uma única rodada favorece o MV-M.
- 21/12/2026, antes da execução da E2 (registrado ao escrever o harness): no aparelho, os pontos de corte P1–P3 do S5P não são controláveis de fora do processo. H6.1 passa a usar o S5K: `am force-stop` em três instantes aleatórios durante a drenagem, seguido de retomada (equivalente ao S5R da bancada). O S5P continua coberto pela bancada em Node, que usa o mesmo núcleo (`core/`).
- 21/12/2026, antes da execução da E3: o app implementa só a V3. Em H6.3, a V1 sob o traço reproduzido roda com o cliente da bancada (`bench/client.js`) no computador, atrás da mesma interface com `tc netem`; a V3 roda no aparelho. A correlação de Spearman é calculada sobre a V1 da bancada.
- 21/12/2026, durante a execução da E2b e antes de qualquer análise de custo: a V3 publicada rodou em outra máquina (`bench/results/env.json`, Node 22.22, setembro de 2026). Custos de submilissegundo entre máquinas medem a máquina. A comparação de custos da E2b passa a ser com o `client.js` original rodado na mesma máquina, logo depois, em S1, S2 e S4 (os cenários de custo da E0), com 10 repetições. A integridade (H2b.1) continua sobre todos os cenários.
- 21/12/2026, depois da revisão de literatura (Undermind) e antes de executar: acrescentados o modelo estendido `spec/SyncPEIx.tla` (requisições em lote, cópias atrasadas, coleta da memória por confirmação e por marca d'água, vivacidade com equidade fraca) e a validação de traços do servidor (`spec/trace/`), com controles (mutação de um evento; servidor sem memória contra as duas especificações). Não são hipóteses registradas: entram no artigo como resultados de verificação. A regra de coleta por marca d'água é verificada no modelo, mas não foi implementada no servidor de referência, que mantém a memória sem limite.
- 21/12/2026, complemento do item anterior: a coleta por marca d'água foi implementada como opção do servidor de referência (`pei_server.js --gc=watermark`; o harness informa a marca com `GC=watermark`). O comportamento padrão não mudou (traços sem a opção continuam aceitos pelo validador). Os ensaios com a opção são de verificação, não de hipótese registrada.
- 21/12/2026, durante a E2 e antes de qualquer análise dos resultados: sem aparelho Android disponível no momento, a E2 roda primeiro num emulador (Android 14, API 34, imagem Google APIs x86_64, perfil Pixel 8, no Windows do autor). Essa rodada (`field/runs/emulador-pixel8-api34-r2/`) é relatada separadamente e **não** conta para H6.1 e H6.2, que continuam exigindo aparelho físico. O que ela pode sustentar, e só isso: (a) integridade (0 perdidos, 0 duplicatas, 0 pendentes) do app real — o mesmo APK, `expo-sqlite`, o ciclo de vida do Android e o encerramento por `am force-stop` — sob o modelo de falha de *encerramento do processo* e de rede, que não depende do armazenamento físico; (b) limites superiores de Clopper–Pearson por registro e por encerramento. Não sustenta: latência (disco virtual do hospedeiro), corte de energia, Doze e encerramentos agressivos de fabricantes. A rodada anterior (`emulador-pixel8-api34/`) foi interrompida por um defeito do app (comando descartado quando chegava antes do fim do anterior) e é descartada; o defeito foi corrigido antes da rodada r2 (o roteiro espera 1,5 s após cada resultado; o app passou a enfileirar comandos).
- 21/12/2026, durante a E2, com a rodada r2 em andamento: o roteiro passou a registrar, por ensaio, as falhas efetivamente injetadas pelo proxy, os registros reentregues ao servidor e absorvidos pela deduplicação (controle positivo: sem a chave `UNIQUE` cada um seria uma duplicata) e quantos registros já estavam no servidor no instante de cada encerramento do S5K. A sequência de falhas do proxy não mudou (mesmo gerador, mesma ordem de sorteios). Uma segunda rodada no emulador, com essa instrumentação e mais repetições de S4 e S5K, é planejada para estreitar os limites superiores; ela também não substitui o aparelho físico.
- 21/12/2026, na análise da rodada r2 do emulador: o S5K não testou o que pretendia. Os três encerramentos caem 150–600 ms depois do comando, isto é, durante a gravação local das 1000 ações (que leva segundos), e não durante a drenagem: em cada ensaio o app gravou só de 41 a 115 ações antes do primeiro encerramento, e os dois seguintes encontraram o processo já morto. O resultado vale como *morte durante a gravação local* (10 encerramentos efetivos; 0 perdas entre as ações confirmadas), e é relatado assim (S5W). Para a morte durante a drenagem, o roteiro ganhou o S5D: grava offline, religa a rede e encerra o app assim que o servidor começa a receber; relança com `resume` e repete; registra se o processo estava vivo e quantos registros já estavam no servidor em cada encerramento. O S5D foi testado contra um simulador do app (mesmo código do `runner.ts` em Node, `adb` falso) antes de ir ao emulador. A rodada r3 usa S4 e S5D.
- 22/12/2026, depois dos pareceres pré-submissão e antes de qualquer nova coleta: os experimentos de campo (aparelhos físicos, H6.1 e H6.2; redes das escolas, H6.3; cortes de energia, H6.4) **não foram executados** e saem do artigo como trabalho futuro. Motivo: falta de aparelho Android e de autorização das escolas no prazo da submissão. As hipóteses continuam registradas como estavam; nenhuma é dada como confirmada. A rodada no emulador continua relatada à parte, como desvio exploratório (item de 21/12), e não substitui H6.1/H6.2.
- 22/12/2026, na auditoria dos dados do emulador: dos 200 ensaios S5D planejados, 199 produziram linha de resultado; a repetição 82 não deixou linha, e a causa não foi determinada (o roteiro só escrevia no stderr em caso de erro). Em 30 dos 199 o detector não viu novo registro distinto em 20 s e não disparou nenhum encerramento; isso não prova que a drenagem não começou, porque a linha de base era lida depois da reconexão. Em 169 houve três encerramentos com o processo vivo (507). O campo `effectiveKills` dos dados brutos conta errado nos 30 ensaios sem disparo (contava processos vivos, não encerramentos); os dados brutos não foram alterados, e a análise recalcula a partir de `killAt` e `killAlive`. O roteiro foi corrigido para as próximas rodadas (linha de base antes da reconexão, registro de cada tentativa e linha de resultado também em caso de falha). A rodada-piloto descartada (`emulador-pixel8-api34-descartada/`, 1 ensaio) fica fora da análise.
- 22/12/2026, H5.4: o critério registrado (refutar se o IC de Hodges–Lehmann excluir 0) não refutou H5.4 nem na comparação com uma operação por requisição (IC [−1,00; 0,00]). Como MV-M e VER-M usam as mesmas sementes por ensaio, acrescentou-se a análise pareada (`bench/e1_paired.py`): diferenças por par, fração de pares iguais e IC da média por bootstrap de pares. É análise adicional, não substitui o critério registrado.
- 22/12/2026, E6: o simulador embaralhava a ordem de sincronização com `sort(() => rand() - 0.5)`, que não é uniforme; trocado por Fisher–Yates e a varredura refeita (k=2 não muda; k=3 e 4 mudam dentro do IC). Acrescentados o número de metas G como terceiro eixo (cálculo exato, `bench/e6_goals.py`) e a taxa condicional às rodadas com alguma edição. O limiar registrado (10% com p ≤ 0,05 e dois profissionais) continua avaliado como estava, com duas metas.
- 22/12/2026, verificação: acrescentadas as ablações m6–m8 do `SyncPEI.tla` (só encadeamento; só versão-base), o teste A/B/C da cerca no servidor (`bench/test_fence.js`, com mutante de coleta sem cerca), o envio da marca d'água pelo cliente do PEI do núcleo (com teste) e o teste da diferença semântica entre o registrador multivalor e o protocolo (`bench/test_mv_semantics.js`). São resultados de verificação, não hipóteses registradas.
- Nota sobre datas: o pré-registro e a maior parte dos experimentos novos são de 21/12/2026; a ordem entre registro e execução é comprovada apenas pelo histórico do git do repositório.
