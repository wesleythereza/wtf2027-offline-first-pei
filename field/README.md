# Experimentos de campo (E2, E3, E4)

Scripts para ensaios fora da bancada simulada. Nenhum deles foi executado em campo ainda; todos foram testados localmente quanto à lógica, como descrito abaixo.

| Script | Experimento | Onde roda | Testado aqui |
|---|---|---|---|
| `android_harness.js` | E2 — app no aparelho (S2, S3, S4, S5K) | seu computador, aparelho por `adb` | sintaxe; depende do APK |
| `probe.js` | E3 — sonda de conectividade na escola | Raspberry Pi ou Android/Termux deixado na escola | sim: queda de 5 s detectada |
| `trace_to_netem.py` | E3 — converte o traço em roteiro e resume o traço | qualquer máquina | sim |
| `netem_replay.sh` | E3 — reproduz o traço com `tc netem` | servidor Linux, como root | sintaxe |
| `power/writer.js`, `power/check.js`, `power/monitor.js` | E4 — corte de energia | placa Linux com cartão SD + computador com relé | sim, com `kill -9` no lugar do relé: 5/5 ciclos ok |

## E2 — aparelhos

Ver `app/README.md`. Os ensaios do aparelho usam só a V3. Para a V1 de H6.3, rode `bench/harness.js` no computador atrás da mesma interface com netem (desvio registrado no PREREG).

## E3 — rede real das escolas

1. Combine com a escola deixar a sonda ligada por pelo menos 5 dias letivos, no ponto em que o professor usaria o tablet. A sonda registra apenas horário, sucesso e tempo de resposta; não toca em dados de alunos e não precisa do CEP, mas precisa da autorização da direção.
2. `node probe.js --url=http://connectivitycheck.gstatic.com/generate_204 --interval=30 --out=escola-A.csv`. Não precisa de servidor próprio: o endereço é o que o Android usa para testar a conexão. Qualquer resposta 2xx conta como rede disponível.
3. No laboratório: `python3 trace_to_netem.py escola-A.csv escola-A.plan.csv` imprime fração sem rede, número e duração das quedas e RTT. Esses números vão para o artigo como caracterização do ambiente.
4. `sudo ./netem_replay.sh IFACE escola-A.plan.csv` enquanto `android_harness.js` roda o cenário S3 com o proxy sem falhas (o netem faz o papel do proxy). Use uma interface dedicada.

Limitação a declarar: a sonda mede um ponto a cada 30 s. Quedas mais curtas que isso não aparecem, e a reprodução trata cada intervalo como homogêneo.

## E4 — corte de energia

Montagem: placa Linux (Raspberry Pi 3/4) com cartão SD, alimentada por uma tomada ou relé controlável pelo computador. Na placa, um serviço systemd roda `check.js` e depois `writer.js` a cada boot. O `monitor.js` no computador liga a placa, espera o relatório do `check.js`, deixa o `writer` gravar por 8–16 s e corta a energia.

```bash
# no computador; exemplo com relé USB controlado por usbrelay
RELAY_ON="usbrelay R1_1=1" RELAY_OFF="usbrelay R1_1=0" node power/monitor.js --port=15000 --cycles=100 --out=e4.jsonl
```

Critério (H6.4): em todos os ciclos, `integrity_check = ok`, sequência contígua e nenhum registro confirmado antes do corte ausente depois do religamento. O teste local com `kill -9` valida a lógica do monitor, mas **não** testa o que interessa (cache de escrita do cartão SD); por isso a bancada física é necessária. Cartões SD baratos podem mentir sobre `fsync`; se houver falha, registre a marca e o modelo do cartão e repita com outro, porque isso mede o hardware e não o protocolo.

## Correção de 22/12/2026 (parecer da v7, A1) e simulador

O roteiro enviava `{ down: false }` ao proxy no início de todo ensaio (o laço de ciclos do S3 rodava em todos os cenários).
No S2, que começa offline, a rede voltava antes do comando: os 30 ensaios do S2 da rodada r2 rodaram com a rede ligada
(drenagem de 0,5 a 1,5 s, espera após religar = 0). No S5D a mesma chamada podia chegar depois do `{ down: true }` e
anular a queda: nos 30 ensaios sem disparo da r3, nenhuma requisição foi recusada e todos os registros chegaram em lotes
de 20, o tamanho do comando de gravação (os demais ensaios entregam em lotes de 40 a 50, os da retomada).
Correção: o laço só existe com ciclos; cada ensaio com queda grava `outage` (proxy em queda, requisições recusadas e
registros já entregues no instante de religar, tempo até a primeira entrega) e `outageValid`, que só é verdadeiro se o
proxy recusou requisições e nada foi entregue antes de religar.

`sim/adb` e `sim/app_sim.js` simulam o app (mesmo núcleo, `node:sqlite`) para testar o roteiro sem emulador:
`PATH=$PWD/field/sim:$PATH node field/android_harness.js --host=127.0.0.1 --scenarios=S2,S5D --reps=S2:1,S5D:2 --record-wait=6000 --out=/tmp/t.jsonl`.
Com o roteiro antigo, o simulador reproduz o defeito (S2 com 0 recusas); com o novo, todos os ensaios têm `outageValid: true`.
