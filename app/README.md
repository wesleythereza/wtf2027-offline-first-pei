# App de avaliação (E2)

App Android mínimo (Expo SDK 58, React Native 0.88) que roda o **mesmo núcleo** de `core/src` usado nos testes em Node, com o SQLite do aparelho (`expo-sqlite`, WAL, `synchronous=FULL`). Não tem interface de uso: recebe comandos por *deep link* (`offlinefirst://run?...`), executa o cenário, grava a verdade de referência (`gt`) na mesma transação do registro e envia o resultado ao coletor do computador.

O app foi verificado aqui só até o empacotamento JavaScript (`npx tsc --noEmit` e `npx expo export --platform android`, 648 módulos). **O APK não foi gerado neste ambiente** (sem acesso ao Android SDK/Maven). O primeiro build é feito no campo, abaixo; o caminho mais curto é o EAS, que compila na nuvem e dispensa o Android Studio.

## Preparação (uma vez)

1. Node 22 LTS, JDK 17 e Android Studio (SDK Platform 36, Build-Tools, Platform-Tools). Defina `ANDROID_HOME` e ponha `platform-tools` no `PATH` (para o `adb`).
2. No aparelho: Opções do desenvolvedor → Depuração USB ligada. Conecte e confirme com `adb devices`.
3. Desative a otimização de bateria para o app depois de instalado (Configurações → Apps → Avaliação offline-first → Bateria → Sem restrições). Registre no caderno de campo se não foi possível em algum modelo.

## Build e instalação

```bash
cd app
npm install
npx expo prebuild --platform android      # gera android/ (não versionado)
npx expo run:android --variant release    # compila e instala no aparelho conectado
```

Se `run:android` falhar por memória do Gradle, acrescente `org.gradle.jvmargs=-Xmx4g` em `android/gradle.properties`. Alternativa sem Android Studio: na pasta `app/`, `npm install` e depois `npx eas-cli@latest build -p android --profile preview` (requer conta Expo; o perfil `preview` de `eas.json` gera APK, não AAB, para instalar com `adb install`). O EAS envia o repositório inteiro, o que inclui `../core`, de que o app depende.

Verificação rápida, com o computador e o aparelho na mesma rede:

```bash
node ../bench/server.js --port=14000 --db=/tmp/t.db --mode=dedup &
adb shell am start -a android.intent.action.VIEW -d "'offlinefirst://run?scenario=burst&n=10&batch=10&server=http://IP_DO_PC:14000&collector=http://IP_DO_PC:13100&runId=teste'" br.unemat.iris.offlinefirst.avaliacao
```

O app deve mostrar no log da tela `resultado enviado (burst, 10 gravados, pendentes 0)`. (Sem coletor rodando, o envio do resultado falha, mas os registros chegam ao servidor: `curl http://localhost:14000/ids`.)

## Execução dos ensaios

```bash
node field/android_harness.js --host=IP_DO_PC --scenarios=S2,S3,S4,S5K --reps=10 --out=field/runs/<modelo>-<data>/raw.jsonl
```

- Rode em **dois aparelhos**: um de entrada (2–3 GB de RAM) e um intermediário. Anote modelo, versão do Android e se o carregador estava ligado.
- O firewall do computador deve aceitar conexões nas portas 13100 (coletor) e 14000–17000 (servidor e proxy).
- `S5K` encerra o app com `am force-stop` três vezes durante a drenagem e depois retoma. É o equivalente em campo do S5R da bancada; os pontos de corte P1–P3 do S5P não são controláveis por fora e não são repetidos aqui.
- Cada linha de `raw.jsonl` tem: gravados, perdidos (comparando `gtIds` do app com `/ids` do servidor), duplicatas, fora de ordem, pendentes ao final, latência local de gravação p50/p95/p99 e tempo de drenagem.

Critérios do PREREG (H6.1–H6.3): zero perdidos e zero duplicatas em todos os ensaios; latência p95 de gravação local relatada por modelo; nenhum pendente ao final.
