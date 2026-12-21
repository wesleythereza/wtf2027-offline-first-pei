# Roteiro de campo (Bel)

Ordem pensada para o recesso e a volta às aulas. Cada etapa diz o que é preciso, quanto tempo leva, o que entregar e o que fazer se falhar. Os dados brutos vão para `field/runs/` no repositório; eu analiso e escrevo a Seção 6 a partir deles.

## 0. Material

| Item | Para quê | Observação |
|---|---|---|
| Computador com Node 22 e `adb` (Android Platform-Tools) | E2 | O Android Studio só é necessário se não usar o EAS |
| 1 ou 2 celulares Android com depuração USB | E2 | De preferência um de entrada (2–3 GB de RAM). Um basta; dois fortalecem |
| Conta Expo gratuita | build do APK pelo EAS | Dispensa Android SDK no computador |
| Raspberry Pi (3 ou 4) com cartão SD, ou um Android velho com Termux | E3 (sonda) e E4 (energia) | A mesma placa serve para as duas, em momentos diferentes |
| Tomada inteligente com controle por HTTP na rede local (por exemplo, Sonoff com Tasmota) ou módulo relé USB | E4 | Sem ela, a E4 sai do artigo e vira limitação declarada |

## 1. E2 — app no aparelho (pode ser feito no recesso; 1 a 2 dias)

1. `cd app && npm install && npx eas-cli@latest build -p android --profile preview` e instale o APK com `adb install`. Alternativa local: `npx expo run:android --variant release` (exige Android Studio).
2. Verificação rápida de `app/README.md` (10 registros chegam ao servidor).
3. Celular no carregador, otimização de bateria desligada para o app, Wi-Fi na mesma rede do computador.
4. `node field/android_harness.js --host=IP_DO_PC --scenarios=S2,S3,S4,S5K --reps=10 --out=field/runs/<modelo>-<data>/raw.jsonl` (≈ 1 h por aparelho).
5. Entregar: o `raw.jsonl`, modelo, versão do Android, RAM, e se algo travou.

Se falhar: anote o erro e o passo; não altere código. Um aparelho com resultado completo vale mais que dois pela metade.

## 2. E3 — rede da escola (depois da autorização da direção; 5 dias letivos)

1. Na placa: Node 22 e `node probe.js --url=http://connectivitycheck.gstatic.com/generate_204 --interval=30 --out=escola-A.csv`, rodando como serviço (systemd) para voltar sozinho se a placa reiniciar.
2. Deixe no ponto em que o professor usaria o tablet, ligada na rede que o tablet usaria (Wi-Fi da escola ou o roteador 4G, o que for real).
3. Entregar: o CSV e uma linha por escola com tipo de conexão (fibra, rádio, 4G), urbana ou rural, e onde a sonda ficou.
4. A sonda não coleta dados de pessoas; precisa da autorização da direção, não do CEP.

Uma escola basta para o artigo. Se houver duas (uma urbana e uma rural), melhor.

## 3. E4 — corte de energia (em casa ou no laboratório; 1 dia, quase todo sem supervisão)

1. Placa com `field/power/check.js` e `field/power/writer.js` iniciando no boot, nessa ordem (systemd).
2. No computador: `RELAY_ON="curl -s 'http://IP_DA_TOMADA/cm?cmnd=Power%20On'" RELAY_OFF="curl -s 'http://IP_DA_TOMADA/cm?cmnd=Power%20Off'" node field/power/monitor.js --port=15000 --cycles=100 --out=field/runs/e4/e4.jsonl` (comandos para tomada com Tasmota; ajuste para o seu relé).
3. Entregar: `e4.jsonl`, marca e modelo do cartão SD, modelo da placa.

Se algum ciclo falhar, não descarte: repita com outro cartão e entregue os dois. Uma falha aqui mede o cartão, não o protocolo, e isso também é resultado.

## 4. Coedição real (opcional, mas é o número que decide a Seção 5.3)

Perguntar às coordenações com que frequência dois profissionais alteram a mesma meta do PEI entre duas reuniões. Se for questionário formal, consulte o CEP antes (estava no plano).

## Prazos

E2 até 15/02. E3 com pelo menos uma escola até 01/03. E4 até 22/02 ou sai. Congelamento dos dados em 08/03.
