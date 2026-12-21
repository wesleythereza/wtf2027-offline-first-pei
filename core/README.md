# core — núcleo de sincronização compartilhado

Código TypeScript sem dependência de plataforma, usado pela bancada (Node.js) e pelo app (React Native/Expo):

- `src/outbox.ts`: outbox de eventos de atividade. Grava antes de enviar, envia em lote, recua com jitter completo e apaga só o que foi confirmado (semântica da V3 da ERI-GO).
- `src/pei.ts`: cliente do PEI. Edições encadeadas por opId sobre a versão puxada, fila persistente, reenvio do mesmo opId até haver resposta. Lote unitário ou inteiro.
- `src/types.ts`: interfaces de armazenamento (`SqlDb`) e transporte (`Transport`), as duas fronteiras com a plataforma.
- `src/node.ts`: adaptadores `node:sqlite` e `http` (só Node).

## Testes

```bash
npm install && npm test   # ≈ 15 s; sobe bench/server.js, bench/pei_server.js e bench/proxy.js
```

Os testes cobrem:
1. 300 eventos sob perda de 30% das respostas e 5% das requisições, sem perda nem duplicata;
2. retomada da outbox depois de reinício;
3. 20 ensaios do PEI com memória de opId, sem perda, sem aplicação dupla e sem conflito falso;
4. um controle de sensibilidade: sem a memória, o mesmo teste precisa encontrar conflitos falsos, senão falha.
