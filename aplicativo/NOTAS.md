# Aplicativo Android: regras desta pasta

O `NOTAS.md` da raiz continua valendo inteiro (commits, datas em horário de
Natal, nada de chave no repositório, teste que precisa saber falhar). Aqui ficam
só as regras que nascem do Android e do DAT da Meta.

## O aplicativo não conhece domínio (ADR 6)

- Nenhum nome de domínio, página do manual ou regra de roteamento no código.
  `dominio` e `fonte` chegam do servidor como texto e a tela só mostra.
- É isso que sustenta o protocolo de congelamento (raiz, seção 7): o binário da
  tag roda contra o servidor com um domínio novo **sem recompilar**. Se uma
  mudança no servidor exigir mudar código aqui para um domínio funcionar, a
  abstração falhou, e isso é resultado a registrar, não a esconder.
- Texto de tela pode falar do carro (as perguntas de exemplo, as boas-vindas):
  é cópia, não decide nada. Nenhum `if` sobre o conteúdo da resposta.

## Portas, para os óculos entrarem sem mexer no resto

- `voz/EntradaDeVoz`: `ReconhecedorAndroid` (SpeechRecognizer pt-BR) ou
  `FalaDosOculos` (Speech do DAT), escolhido em Ajustes (`OrigemDaVoz`). A
  tradução das transcrições para o `Ouvinte` fica em `voz/LeitorDaFala`, que
  roda no teste de JVM. `oculos/SessaoDosOculos` abre a sessão do DAT, de
  verdade ou com o MockDeviceKit.
- Teste no emulador contra o DAT de verdade: `./gradlew connectedDebugAndroidTest`
  com o AVD `farol` ligado.
- `voz/SaidaDeVoz`: `Locutor`, uma fila só para TTS do aparelho e PCM do
  servidor, em ordem. Nos óculos o áudio sai pelo Bluetooth (HFP) pela mesma
  fila.
- `rede/ClienteDialogo`: protocolo v1 do README do servidor. Confere
  `protocolo` em `GET /saude` antes de abrir o WebSocket.
- `turno/Conversa`: função pura das mensagens; é o que o teste de JVM cobre.

## Armadilhas do DAT 1.0 (levantamento em `docs/discussoes-dat-1.0.md`)

- **A final do Speech não encerra a escuta** (medido em 06/11): o estado fica
  em STARTED e outro `start()` volta `INVALID_STATE`. Pare o Speech ao fim de
  cada escuta. E `transcriptions` é StateFlow: quem coleta de novo recebe a
  final antiga, então pule o valor atual (`drop(1)`).
- **Declare `BLUETOOTH_SCAN`** (declarada desde 06/11): a falta dela é a causa
  número um de sessão que falha em silêncio com tudo "saudável".
- **Developer Mode e release channel são mutuamente exclusivos.** Developer
  Mode dá as capacidades, mas não o lançamento por voz.
- **Speech e Inputs são beta**, só nos canais development e Beta.
- O gatilho por voz só foi validado em inglês (ADR 10). Em português, o toque
  no orbe (ou o botão dos óculos) é o gatilho.
- DAT 1.0.1 está no Maven Central: nenhum repositório com token em
  `settings.gradle.kts`.
- **Um lançamento por voz chega duas vezes**: o `LaunchApp` do stream de
  invocações e o Intent, com cerca de 50 ms entre si (#209). O
  `PortaoDoLancamento` (`oculos/Lancamento.kt`) junta os dois numa escuta só (janela de 1,5 s,
  contada da última chegada). A `MainActivity` é `singleTop` e trata o Intent
  em `onCreate` (a frio) e em `onNewIntent` (a quente); cada `LaunchApp` é
  respondido com `sendSuccess` uma vez. Teste: `InvocacaoPorVozTest`, que
  reprova por asserção (2 pedidos em vez de 1) sem o portão.
- **Credenciais do registro** entram por `manifestPlaceholders`, lidas do
  `local.properties` (`mwdat_application_id` e `mwdat_client_token`, as duas
  ou nenhuma). Sem elas o build usa `0`, que é o Developer Mode. O token é
  segredo e não entra no repositório.

## Construir e instalar

```
# PowerShell, nesta pasta; JDK 17
$env:JAVA_HOME = 'C:\Program Files\Java\jdk-17'
.\gradlew.bat testDebugUnitTest assembleDebug
adb install -r app\build\outputs\apk\debug\app-debug.apk
adb reverse tcp:8787 tcp:8787      # pelo cabo; o app usa ws://localhost:8787
```

`local.properties` (fora do git) aponta o SDK. Pela rede, o servidor precisa de
`API_TOKEN` e o token vai nos ajustes do app (aviso do token em texto claro no
README do servidor, "Quem pode acessar").

## Medida

O app manda `telemetria` com marcos do relógio dele, em ms desde a base do
turno (início da fala, ou o envio quando digitada): `fim_de_fala_ms`,
`comando_reconhecido_ms`, `pergunta_enviada_ms`, `primeira_parcial_ms`,
`primeiro_som_ms`, `silencio_ms`, `ultima_voz_ms`, `parar_pedido_ms` (o
aplicativo pediu ao reconhecedor para parar, hoje o toque no orbe) e `falado`
(1 ou 0).

`ultima_voz_ms` (`FimDaVoz`) é o último instante com nível de voz no
microfone. A diferença para `fim_de_fala_ms` é o silêncio que o reconhecedor
espera antes de declarar o fim da fala: demora que o motorista sente e que
nenhum outro marco vê.

O reconhecedor do Google ignora o pedido de silêncio menor. Medido em 29/10 no
Poco, 8 perguntas faladas de cada lado: sem os extras
`EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS` e
`..._POSSIBLY_COMPLETE_...`, mediana de 1015 ms da última voz ao fim da fala;
com os dois em 600 ms, 1028 ms. Por isso eles não estão no código. Encurtar
essa espera exige o aplicativo decidir o fim sozinho.

O TTFA tem três origens, todas até `primeiro_som_ms` (`MarcosDoApp`, ADR 7b):

- **fim da fala:** o número de produto, o que o motorista sente;
- **comando reconhecido:** o de comparação, a origem do Glasses2Car, pareado
  com os 440 e 390 ms dele;
- **pergunta enviada:** diagnóstico, e o único que a pergunta digitada tem.

A `pergunta` falada leva `fim_de_fala_ms` (duração até o envio), e o servidor
mede o `ttfa_percebido_ms` dele a partir desse marco.
