# Discussões e issues do DAT, de 29/10 a 26/11/2026

Varredura de 26/11/2026 pela API do GitHub: 129 discussões de
`facebook/meta-wearables-dat-android`, 220 de `facebook/meta-wearables-dat-ios`
e as issues dos dois repositórios atualizadas desde 29/10. Corpo e comentários
lidos em cerca de 65 threads. Complementa `discussoes-dat-1.0.md`. "Meta"
abaixo é quase sempre `alexsinkmeta`. "And" é o repositório Android.

## Correção ao levantamento anterior

`discussoes-dat-1.0.md` diz que ninguém tinha mencionado português nem o
Brasil. Está errado: And issue #210 (10/10) e iOS #353 (21/10) já mencionavam.

## O que mudou na plataforma

**DAT 1.1.0, de 20/11/2026** (And #246, CHANGELOG): `DeviceSession.pause()` e
`resume()`; `DeviceSessionError.NOT_REGISTERED`; `RegistrationError.UNAUTHORIZED`;
`createSession` passa a falhar quando o app não está registrado; desregistrar
encerra toda sessão ativa; `StreamError` novo para dobradiça fechada, calor,
bateria e pico de potência; `MockDeviceKitConfig.isDevMode`; MockDevice MCP.
Obsoletos: `simulateRegistrationOutcome` e `hasConnectedApps()`. Removido:
`CRASH_REPORTING_OPT_OUT`. Nada muda em voice invocation nem em Speech, e não
há guia de migração.

## Tabela das threads que tocam o Farol

| N.º | Data | Assunto | O que diz de novo | Quem afirma | Impacto no Farol |
|---|---|---|---|---|---|
| And issue #253 | 26/11 | Voice invocation não entregue, conta do Brasil | Gen 3, DAT 1.1.0, canal Beta, Developer Mode desligado; o Meta AI mostra "Hey Meta, abra o netask"; falha em inglês e em português; logcat com `OOD_FALLTHROUGH` | comunidade, sem resposta da Meta | É o caso do Farol. Acompanhar. |
| And #256 | 26/11 | Permissão Voice Invocation não aparece no Developer Center | Stream em STARTED, "Something went wrong", `CHANNEL_ERROR (SERVICE_LOST)`, nenhum `LaunchApp`; inglês e francês | comunidade, sem resposta da Meta | Mesmo sintoma esperado no Farol |
| And issue #245 | 22 a 26/11 | Beta não marcado como conectado | Falhava com Meta AI 299; com Meta AI 300 e registro refeito passou de ponta a ponta (`LaunchApp` 114 ms depois de `PartnerAppLauncher`) | comunidade mediu; Meta pediu logs | Receita: atualizar o Meta AI, desregistrar e registrar de novo |
| And issue #228 | 30/10 a 12/11 | "start Mimir" em francês | Só funcionou com o idioma do assistente em inglês; tabela de diagnóstico pela resposta do Meta AI | Meta, com confirmação do autor | O gatilho só em inglês continua valendo |
| iOS issues #355, #344, #345 | 20/10 a 18/11 | Voice launch no Japão; Developer Mode | Sem restrição por região da conta; sem aprovação separada; preferir "open the X app" | Meta | Checklist do B3 |
| iOS issue #377 | 12/11 | Documentação contra Developer Center | A aba Permissions só tem Camera e Microphone; voice invocation entra ao criar a versão | Meta | Explica a "permissão que não aparece" da #256 |
| iOS #389 | 24/11 | "open Tell" inicia o Live AI | DAT 1.1.0, Developer Mode, "Something went wrong" | comunidade, sem resposta da Meta | Nome curto e comum falha |
| And issue #210 | 10/10 a 19/11 | HFP derruba a sessão no Display | Autor brasileiro: os pacotes do Speech "don't support Brazilian Portuguese", `locale` vazio; pt-BR funcionou com `BluetoothHeadset.startVoiceRecognition()` mais o SpeechRecognizer do Android | comunidade; a Meta não respondeu sobre o pt-BR | Reforça a perna HFP com STT próprio (ADR 10) |
| iOS #353 | 22/10 | Assistente de voz no Brasil | O TTS toca nos alto-falantes dos óculos; Speech "in beta, not sure about language support" | Meta | Primeira menção da Meta ao Brasil |
| And #130, issue #206, iOS #380 | 17 e 18/11 | HFP encerra a sessão | Corrigido por software dos óculos acima de 129.0.0.197.378; receita de rota HFP | Meta | Adotar a receita |
| And #82, #158, issue #159; iOS #250, #104 | 17 e 18/11 | Áudio dentro do stream de câmera | `StreamConfiguration.audioCodec` PCM a 16, 44,1 ou 48 kHz, sem beamforming, exige a câmera ligada | Meta | Alternativa de 16 kHz ao HFP, mas liga o LED |
| And issue #244 | 21 a 26/11 | Alto-falantes mudos com áudio no stream | A reprodução A2DP fica muda durante a captura no stream | comunidade, sem resposta da Meta | Inviabiliza o TTS junto com essa captura |
| iOS #343, issue #360 | 29/10 | Speech sempre ligado | Bateria de 94% para 79% em 18 min; o Speech para sozinho em cerca de 1 min, sem erro | comunidade mediu; Meta confirmou a parada | Rearme, e Speech só durante a pergunta (o Farol já para o Speech a cada escuta) |
| And issue #237 | 17/11 | MockDeviceKit preso em STARTING | Defeito de tempo confirmado, só no mock | Meta | Timeout e sessão nova nos testes |
| And #241, #248, #236; iOS #380, #374 | 12 a 24/11 | Publicação | Continua fechada, sem data; limite de testadores na aba Users | Meta | Limitação declarada |

## Voice invocation: o que a Meta disse, literal

- Aprovação: "no separate approval is needed right now, even though one of our
  repository guides mentions requesting approval" (iOS #355).
- Idioma: "voice launch has been validated with the assistant language set to
  English" (And #228).
- Região: "we're not aware of any account-region restriction on voice launch.
  What matters is the assistant language on the glasses" (iOS #355).
- Stream em STARTED não prova nada: "The voice invocation stream reaching
  STARTED doesn't establish that voice launch can reach the app" (And #245).
- Frase: "the 'start ...' form isn't a reliable way to launch apps"; usar "Hey
  Meta, open the X app" (iOS #355). Mudanças de nome levam "up to an hour"
  (And #228).
- Developer Mode: "not a supported way to test voice launch" (iOS #345).
- As #253 e #256 não têm resposta da Meta. Na #253, com conta brasileira, o
  inglês também falhou; a causa está em aberto.

## Speech, áudio, bateria e latência

- Português no Speech: nenhuma confirmação da Meta. O único dado é o relato da
  And #210 (sem pt-BR, `locale` vazio).
- HFP: "mono voice-quality audio (16 kHz or 8 kHz, negotiated between the phone
  and glasses)" (iOS #104). Vale medir, com os óculos, se o telefone do Farol
  negocia 16 kHz: a bancada de banda estreita assumiu 8 kHz, o pior caso.
- Receita de HFP (And #130): `setCommunicationDevice()` com
  `MODE_IN_COMMUNICATION`, e não `startBluetoothSco()`.
- Saída: o TTS toca nos alto-falantes dos óculos (iOS #353).
- Bateria: cerca de 50% por hora com Speech contínuo, numa corrida só
  (iOS #343, comunidade).
- Latência: nenhum número novo de Speech. O único tempo novo é o do lançamento
  (114 ms, And #245).

## Projetos da comunidade parecidos

| Projeto | Onde | O que mede | O que não mede |
|---|---|---|---|
| AgentWearLink | github.com/JDeun/AgentWearLink, iOS #343 | bateria, taxa de eventos | latência, acerto |
| netask | And #253 | só logs | tudo o mais |
| Dashhound | github.com/jsala1/dashhound, iOS #322 | quadros, reconexão em 8 s, 4/4 toques | voz |
| MyPOV | And #159 | fps por fonte de áudio, 30 min ao vivo | voz, acerto |
| Yet Another Voice Assistant; Where Was It | iOS #60; iOS #213 | nada publicado | latência, acerto |
| FindIt | findit.cam, iOS #374 | relata o atrito de instalar pelo canal Beta | medidas |

Nenhum faz recuperação em documento, usa manual de veículo ou avalia a resposta
contra gabarito. Nesse recorte o Farol continua sem par público.

## O que isso muda no Farol

Feito ou a fazer sem óculos:
- Tratar `NOT_REGISTERED` e `UNAUTHORIZED` e esperar `REGISTERED` antes de
  `createSession` (vira obrigatório na 1.1.0).
- Um `LaunchApp` respondido uma vez, com log em `onCreate` e `onNewIntent`
  (já feito em 06/11, `PortaoDoLancamento`).
- Speech só durante a pergunta (já é assim desde o achado do B2).
- Migrar para a 1.1.0: risco de API baixo, mas a And #251 relata câmera presa
  depois de reiniciar o telefone na 1.1.0, e o aplicativo dos óculos precisa
  acompanhar. Fazer em branch e antes de qualquer coleta com óculos, nunca no
  meio.

Limitações a declarar no texto:
- Gatilho por voz validado pela Meta só com o assistente em inglês; com conta
  brasileira há relato de falha também em inglês (And #253, sem resposta).
- Português no Speech não confirmado; um relato diz que não há.
- Capacidades experimentais: o aplicativo não pode ser publicado, só
  distribuído por canal de teste.

Perguntas que vale postar no repositório:
- Comentar na And #253 com o caso do Farol quando os óculos estiverem no circuito.
- O Speech suporta pt-BR com o Meta AI em português? O que significa `locale` vazio?
- O Speech abre HFP por baixo? Qual a latência típica até `isFinal`?
- O que o `pause()` faz com o Speech e com o stream de voice invocation?

## Não lido ou não confirmado

- A documentação em wearables.developer.meta.com e a lista de países não foram
  reabertas nesta varredura.
- Anexos: o gist de logs da And #245 e os vídeos.
- A busca por palavra-chave na API voltou vazia; "português" e "Brasil" foram
  procurados nos títulos e nas threads baixadas, não no corpo das 349.
- Threads de iOS sobre Wi-Fi, MFi, Display e criptografia: só os títulos.
