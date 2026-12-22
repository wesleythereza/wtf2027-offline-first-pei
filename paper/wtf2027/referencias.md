# Referências do artigo do WTF 2027

Todas as referências abaixo tiveram DOI ou URL conferidos em 21/12/2026. As marcadas **(ERI-GO)** já estavam no artigo anterior. Referências da monografia que não puderam ser localizadas não entram.

## Replicação otimista, CRDT e vetores de versão

- Parker, D. S., Popek, G. J., Rudisin, G., Stoughton, A., Walker, B. J., Walton, E., Chow, J. M., Edwards, D., Kiser, S. e Kline, C. (1983). Detection of mutual inconsistency in distributed systems. *IEEE Transactions on Software Engineering*, SE-9(3):240–247. DOI: 10.1109/TSE.1983.236733.
- Terry, D. B. et al. (1995). Managing update conflicts in Bayou, a weakly connected replicated storage system. *SOSP*. DOI: 10.1145/224056.224070. **(ERI-GO)**
- Shapiro, M., Preguiça, N., Baquero, C. e Zawirski, M. (2011). Conflict-free replicated data types. *SSS 2011*, LNCS 6976, p. 386–400. DOI: 10.1007/978-3-642-24550-3_29. **(ERI-GO)**
- Shapiro, M. et al. (2011). *A comprehensive study of Convergent and Commutative Replicated Data Types*. Relatório RR-7506, INRIA. **(ERI-GO)** — define o registrador multivalor usado na E1.
- Kleppmann, M. e Beresford, A. R. (2017). A conflict-free replicated JSON datatype. *IEEE Transactions on Parallel and Distributed Systems*, 28(10):2733–2746. DOI: 10.1109/TPDS.2017.2697382.
- Kleppmann, M., Wiggins, A., van Hardenberg, P. e McGranaghan, M. (2019). Local-first software. *Onward! 2019*. DOI: 10.1145/3359591.3359737. **(ERI-GO)**
- Herrera, N. I., Gómez-Torres, E. R., González, E. E., Toasa, R. M. e Baldeón, P. (2026). CAMS F Edge DTN: context-aware offline-first synchronization and local reasoning using CRDTs and MQTT-SN. *Future Internet*, 18(4):180. DOI: 10.3390/fi18040180. **(ERI-GO)**
- Lamport, L. (1978). Time, clocks, and the ordering of events in a distributed system. *CACM*, 21(7):558–565. **(ERI-GO)**

## Sincronização móvel e sistemas para baixa conectividade

- Apache CouchDB. *Replication and conflict model* (documentação, versão 3.5.1). https://docs.couchdb.org/en/3.5.1/replication/conflicts.html — árvore de revisões, `_conflicts`, vencedor determinístico, resolução pela aplicação.
- Perkins, D., Agrawal, N., Aranya, A., Yu, C., Go, Y., Madhyastha, H. V. e Ungureanu, C. (2015). Simba: tunable end-to-end data consistency for mobile apps. *EuroSys 2015*. DOI: 10.1145/2741948.2741974.
- Go, Y., Agrawal, N., Aranya, A. e Ungureanu, C. (2015). Reliable, consistent, and efficient data sync for mobile apps. *USENIX FAST 15*. https://www.usenix.org/conference/fast15/technical-sessions/presentation/go
- Hartung, C., Lerer, A., Anokwa, Y., Tseng, C., Brunette, W. e Borriello, G. (2010). Open Data Kit: tools to build information services for developing regions. *ICTD 2010*. DOI: 10.1145/2369220.2369236.
- Learning Equality. *Morango developer documentation* (motor de sincronização do Kolibri). https://morango.readthedocs.io/ — sincronização ponto a ponto de dados de instituições educacionais; conflitos detectados pelo histórico de versões do registro; a estratégia de resolução fica com a aplicação.

- Matias, J. A. e Macêdo, R. J. A. (2026). Resilient IIoT communication via edge-based store-and-forward and SLO monitoring. *Anais do XXVII WTF*, p. 242–246. DOI: 10.5753/wtf.2026.24074. Resumo estendido no próprio WTF; store-and-forward na borda sob instabilidade de WAN.

## Idempotência e chaves de operação

- Helland, P. (2012). Idempotence is not a medical condition. *ACM Queue*, 10(4). https://queue.acm.org/detail.cfm?id=2187821 (também em *CACM* 55(5):56–65).
- Jena, J., Dalal, S. e Tishkin, D. (2026). *The Idempotency-Key HTTP Header Field*. Internet-Draft draft-ietf-httpapi-idempotency-key-header-09, IETF (trabalho em andamento). https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/
- Richardson, C. (2018). *Microservices Patterns*. Manning. **(ERI-GO)** — padrão outbox transacional.

## Métodos formais

- Newcombe, C., Rath, T., Zhang, F., Munteanu, B., Brooker, M. e Deardeuff, M. (2015). How Amazon Web Services uses formal methods. *CACM*, 58(4):66–73. DOI: 10.1145/2699417.
- Lamport, L. (2002). *Specifying Systems: The TLA+ Language and Tools for Hardware and Software Engineers*. Addison-Wesley. (a conferir a edição citada)

## Estatística

- Hollander, M., Wolfe, D. A. e Chicken, E. (2014). *Nonparametric Statistical Methods*. 3. ed. Wiley, Hoboken. Conferido em 21/12/2026 (catálogos UPenn e TAMU). — estimador de Hodges–Lehmann e intervalo associado ao teste de Mann–Whitney.

## Domínio (mantidas da ERI-GO, uso reduzido)

- Cooper, J. O., Heron, T. E. e Heward, W. L. (2020). *Applied Behavior Analysis*. 3. ed. Pearson. **(ERI-GO)**
- Cunha, M. X. C. e Carvalho, L. T. (2024). ABC Autismo Frutas. *SBIE 2024*, p. 937–950. DOI: 10.5753/sbie.2024.242598. **(ERI-GO)**
- CGI.br (2026). *TIC Educação 2025: principais resultados*. NIC.br. **(ERI-GO)** — conectividade das escolas brasileiras.

## Atualização de 22/12/2026 (pareceres pré-submissão)

- **Lee, C., Park, S. J., Kejriwal, A., Matsushita, S. e Ousterhout, J. (2015).** Implementing linearizability at large scale and low latency. SOSP 2015, pp. 71–86. DOI 10.1145/2815400.2815416 — conferido (dblp, ACM). RIFL: mesma regra de coleta por marca (menor sequência sem resposta) e recusa de retransmissões antigas.
- **Andreakis (2026)**: título corrigido para "...from a Commit Log" (conferido no arXiv).
- **Herrera et al. (2026)**: retirado do artigo; o DOI 10.3390/fi18040180 não foi confirmado nesta conferência.
- **Köhler et al. (2025)**: ConLoc confirmado como artigo de periódico apresentado no FSE 2025 (journal-first); DOI da TSE mantido como estava.

## Atualização de 22/12/2026 (v7)

- Kleppmann e Beresford (2017), CRDT para JSON, deixou de ser citado (corte de espaço; era periférico à comparação com o registrador multivalor). A referência continua verificada acima.
- Thereza, Bastos e Coelho (2026): anais da ERI-GO ainda sem páginas e DOI na SOL em 22/12/2026; citado como "to appear". Completar quando os anais forem publicados.
