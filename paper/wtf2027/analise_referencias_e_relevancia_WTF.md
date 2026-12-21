# Verificação de referências e relevância para o WTF (21/12/2026)

Fontes: Undermind (workspace "WTF 2027 — sincronização offline-first do PEI", três buscas profundas e consulta por metadados) e os anais do WTF 2022–2026 na SOL, lidos página a página.

## 1. Referências do rascunho

Das 17 referências acadêmicas, 14 foram localizadas no Undermind com título, ano, veículo e DOI conferidos. Os três livros (Hollander et al. 2014, Cooper et al. 2020, Richardson 2018) não estão no índice; Hollander foi conferido em catálogos de biblioteca.

| Referência | Situação | Ação |
|---|---|---|
| Helland 2012 | Citada pela URL da ACM Queue | Citar a versão da CACM 55(5):56–65, DOI 10.1145/2160718.2160734 |
| Kleppmann e Beresford | Preprint de 2016; versão de periódico na TPDS 2017 | Manter TPDS 2017 (já está assim) |
| Go et al. 2015 e Shapiro et al. RR-7506 | Sem DOI | Manter URL (USENIX) e número do relatório (INRIA) |
| Matias e Macêdo 2026 | É resumo estendido de trabalho em andamento (5 páginas) | Citar como tal; não usar como evidência |
| CouchDB, Morango, IETF draft-09 | Documentação e rascunho em andamento | Aceitáveis como referências de engenharia; o rascunho do IETF deve ser marcado "work in progress" |
| Thereza et al. 2026 (ERI-GO) | Anais ainda não publicados na SOL | Completar páginas e DOI quando sair |

Nenhuma referência inexistente ou com metadados errados foi encontrada.

## 2. O que falta citar (trabalhos de 2021 a 2026)

Prioridade 1 (um revisor da área vai cobrar):

- **Schiefer, Litt e Jackson (PaPoC 2022)**, "Merge what you can, fork what you can't" (10.1145/3517209.3524041). Propõe manter edições conflitantes em históricos separados para o usuário reconciliar. É o precedente conceitual mais próximo da preservação de alternativas para revisão.
- **Semenov e Aksenov (PaPoC 2026)**, "Semantic Conflict Model for Collaborative Data Structures" (10.1145/3806077.3806700). Detecta conflitos por dependência semântica entre operações, mesmo em campos diferentes; o exemplo de calendário é o argumento da nossa unidade por meta. Reduz a novidade de "a meta como unidade de reconciliação": ela passa a ser uma instância de uma ideia publicada.
- **Haas et al. (TOPLAS 2023)**, LoRe (10.1145/3633769), e **Köhler et al. (TSE 2025)**, ConLoc (10.1109/TSE.2024.3477723). Alternativa ao que fazemos: coordenar ou bloquear operações que violariam invariantes, em vez de preservá-las para revisão.
- **Stewen e Kleppmann (PaPoC 2024)**, registrador multivalor com desfazer/refazer (10.1145/3642976.3653029). Referência atual para a semântica do MV-M usado como linha de base.
- **Cirstea et al. (SEFM 2024)**, validação de traços de programas distribuídos contra especificações TLA+ (arXiv 2404.16075), e **Howard et al. (NSDI 2024)**, "Smart casual verification" (arXiv 2406.17455). Estado da arte para ligar a especificação ao código, exatamente a lacuna que declaramos ("correspondência feita à mão").
- **Peixoto e Mendizabal (WTF 2025)**, primitivas de comunicação reutilizáveis em TLA+ com enlaces que perdem, duplicam e reordenam (10.5753/wtf.2025.8866), e **Pazin e Dotti (WTF 2025)**, arcabouço Heard-Of em TLA+ (10.5753/wtf.2025.9510). São do próprio WTF e de grupos que provavelmente estarão no comitê.

Prioridade 2:

- **Andreakis (arXiv 2026)**, recuperação de escrita dupla verificada em Isabelle (10.48550/arXiv.2608.00501). Mostra que o outbox só garante efeito único com evidência de aceitação no destino, e que reter essa evidência por tempo finito reabre a duplicação. É preprint: citar como tal.
- **Zhang et al. (JSEP 2022)**, testes de CRDT guiados por model checking (10.1002/smr.2555), e **AMC (PaPoC 2023)**, model checker para aplicações Automerge (10.1145/3578358.3591326).
- **Custódio e Rodrigues (WTF 2026)**, tolerância a falhas em middlewares MQTT com perda e duplicação medidas (10.5753/wtf.2026.22908), e **Pereira e Callou (WTF 2026)**, engenharia do caos com NetEm. Mostram que a avaliação por injeção de falhas com métricas de perda e duplicação é o idioma do evento.
- **D'Angelo, Di Iorio e Zacchiroli (PACM HCI 2018)**, 14 mil documentos do Etherpad (10.1145/3274310), e **Nguyen e Ignat (CollabTech 2020)** (10.1007/978-3-030-58157-2_5). Evidência empírica de que edição simultânea da mesma região é rara. É a única âncora disponível para o parâmetro p da Seção 5.3, mas em outro domínio e outra unidade.

## 3. Relevância para o WTF (2022–2026)

Os cinco anais somam 57 trabalhos (8, 11, 8, 10 e 20). O levantamento das 22 primeiras edições (Rodrigues, WTF 2022) aponta como temas centrais algoritmos distribuídos, detecção e injeção de falhas, e testes de software. Nos cinco anos:

- predominam algoritmos distribuídos e replicação (vCube, Paxos, replicação por máquina de estados, multicast, broadcast bizantino, checkpointing, réplicas no HDFS), detecção de falhas, e avaliação experimental de disponibilidade e resiliência (nuvem privada, microsserviços, MQTT, IoT médico);
- TLA+ apareceu em 2025 com dois trabalhos;
- nenhum trabalho trata de sincronização offline-first, local-first, CRDT ou aplicativos móveis desconectados, e nenhum tem domínio educacional;
- trabalhos guiados por domínio são aceitos quando o foco é confiabilidade (IoT médico multi-cloud e cão-guia robô em 2026; vigilância ambiental com VANTs em 2022);
- artigos completos têm 12 a 14 páginas; os resumos estendidos, 4 ou 5.

Leitura: o tema cabe no escopo (tolerância a falhas na replicação de dados sob perda de mensagens e queda de processos, verificação formal e injeção de falhas) e é novo no evento. Isso favorece a novidade e aumenta o risco de o revisor não conhecer a literatura de local-first, o que torna a Seção 7 decisiva. O domínio (TEA) precisa continuar como motivação de um parágrafo, como está.

## 4. Pontos fortes

1. **Modelo formal e experimento se confirmam.** O contraexemplo de 4 estados do TLC reproduz a falha que a ablação mediu, e o modelo m3 separa o papel da memória (resposta correta ao reenvio) do papel do encadeamento (evitar aplicação dupla). É resultado, não decoração.
2. **Resultados negativos relatados.** Empate com o CRDT, H5.5 refutada numa rodada, crescimento monotônico da H8.1 refutado, correção da frase da ERI-GO e da estatística. Com registro prévio e desvios datados, isso é raro no evento e defende o artigo de acusações de seleção de resultados.
3. **Controles de sensibilidade.** A ablação da memória e o cliente contra servidor sem deduplicação mostram que os testes conseguem falhar.
4. **Achado de confusão experimental.** A diferença em rodadas de revisão vinha da granularidade das mensagens, e o lote inteiro a elimina. É o tipo de achado que revisores de avaliação experimental valorizam.
5. **Separação explícita entre propriedades garantidas por construção e resultados empíricos.**
6. **Artefato reproduzível**, com números do texto gerados por script.

## 5. Pontos fracos, do mais grave ao menos grave

1. **Novidade do protocolo.** Os mecanismos são conhecidos e o CRDT empata em segurança. Schiefer et al. (2022) e Semenov e Aksenov (2026) já defendem que a unidade de conflito siga as dependências semânticas. A contribuição sobrevivente é analítica: papel da memória, confusão de granularidade e custo de revisão. Se o texto vender o protocolo, a revisão rejeita; se vender a análise, defende-se.
2. **Lacuna entre modelo e código.** Uma meta, até 3 dispositivos ou 3 edições, valores abstraídos, uma operação por requisição (o lote, que a Seção 5.2 mostra ser decisivo, fica fora), perdas modeladas à mão e correspondência manual. Duas das seis invariantes valem por construção. Autores de TLA+ do próprio WTF vão notar. Correção possível agora: validação de traços da bancada contra `SyncPEI.tla` (como em Cirstea et al.) e o lote no modelo.
3. **Retenção da memória e da deduplicação.** O protocolo e o modelo supõem memória sem limite. Nenhum sistema real retém para sempre, e Andreakis (2026) mostra que retenção finita reabre a duplicação para reenvios atrasados. Um revisor de tolerância a falhas vai perguntar. Correção: declarar a hipótese, propor uma regra de coleta (por exemplo, descartar o memo de um opId depois que o dispositivo confirma por pull que recebeu o resultado) e verificá-la no modelo.
4. **Só segurança, nenhuma vivacidade.** O TLC verificou invariantes, não propriedades temporais (toda edição é confirmada; todo conflito aberto é resolvido sob perdas limitadas). Os trabalhos de TLA+ do WTF 2025 verificam ambas. Correção: equidade fraca nas ações e duas propriedades de vivacidade.
5. **O número central depende de um parâmetro sem medida.** Os 9,77% supõem p = 0,05, profissionais independentes, campos uniformes, duas metas e q = √p. A literatura empírica mede outras unidades em outros domínios. Sem estimativa de campo, a Seção 5.3 é análise de sensibilidade e deve ser apresentada assim.
6. **Campo pendente.** Sem o aparelho, a rede da escola e o corte de energia, a limitação principal da ERI-GO continua. A E2b mostra que o núcleo TypeScript está correto em Node, não no Android.
7. **"Custo de revisão" é contagem de sincronizações, não esforço humano.** O revisor é um agente automático; tempo, erro e contexto do humano não foram medidos (a literatura de conflitos de merge mostra que isso varia muito).
8. **Servidor único.** A disponibilidade offline está coberta, mas a resolução de conflitos depende do servidor, e só a recuperação após reinício foi testada.
9. **Sobreposição com a ERI-GO.** A Seção 2 resume o protocolo publicado e a revisão é simples-cega (autores visíveis). É preciso citar a ERI-GO de forma explícita e manter a sobreposição de texto baixa.

## 6. O que fazer, em ordem

1. Incluir as referências de prioridade 1 e reescrever a Seção 7 com elas, posicionando o trabalho entre "preservar para revisão" (Schiefer et al., Semenov e Aksenov), "coordenar" (LoRe, ConLoc) e "convergir" (CRDT).
2. Reescrever as contribuições como análise, não como protocolo novo.
3. No TLA+: validação de traços da bancada, operações em lote, coleta da memória e vivacidade. Tudo isso é executável aqui, sem campo.
4. Declarar a retenção da memória como hipótese do modelo de sistema.
5. Apresentar a Seção 5.3 como análise de sensibilidade em p e k, ancorada em D'Angelo et al. (2018) como referência de outro domínio.
6. Campo, conforme `field/ROTEIRO.md`.

## 7. Situação em 21/12/2026, à tarde

Feito, sem depender do campo:

- Itens 1 e 2: Seção 7 reescrita com as referências de prioridade 1 e os trabalhos do WTF; contribuições reapresentadas como análise; os trabalhos de prioridade 2 sobre teste de CRDT (Zhang et al. 2022; Jeffery e Mortier 2023) ficaram de fora para caber nas páginas.
- Item 3: `spec/SyncPEIx.tla` com requisições em lote, cópias atrasadas, coleta da memória e vivacidade com equidade; validação de traços do servidor contra a especificação (`spec/trace/`), com controles de mutação e de servidor sem memória.
- Item 4: a retenção da memória virou hipótese explícita do modelo de sistema; a coleta com cerca por marca d'água foi verificada no modelo e implementada como opção do servidor de referência, com traços aceitos e memória viva limitada. A cerca não chegou a ser acionada na bancada, porque nenhuma cópia atrasada chegou ao servidor.
- Item 5: a Seção 5.3 é apresentada como análise de sensibilidade, com D'Angelo et al. (2018) como única âncora, de outro domínio.

Continua dependendo do campo: item 6 e a estimativa de p.
