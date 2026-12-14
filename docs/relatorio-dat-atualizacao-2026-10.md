# Atualização do relatório DAT: 16/09 a 15/10/2026

Delta sobre `relatorio-dat.md`. Em um mês, a plataforma mudou mais do que nos nove meses anteriores somados. O resumo em uma frase: **o Device Access Toolkit saiu do Developer Preview, virou 1.0, e entregou de uma vez quase tudo que o relatório de setembro listava como bloqueio para o seu TCC.**

---

## Nota de método

Repositório lido em 15/10/2026. Três limitações, porque elas mudam o quanto você pode confiar em cada parte:

1. **As páginas de listagem do GitHub devolveram conteúdo velho.** A lista de discussões, a categoria Announcements e a lista de issues vieram num estado de cerca de julho de 2026: não mostram nem a #180, que eu já havia lido em setembro. As páginas individuais estão atuais. Por isso enumerei por número, sondando uma a uma.
2. **Não consegui ler tudo.** A ferramenta de leitura aplicou limite de taxa. Ficaram sem leitura as discussões 181, 187, 192, 196, 197, 198, 199, 200, 204, 205, 206, 207, 208, 210, 211, 213 e 214, e não enumerei as issues novas (o índice de issues veio velho e as URLs de issue redirecionam para discussões quando o número não existe como issue). Sei por citação que #177 e #205 existem e tratam de registro e de voice invocation.
3. **A API do GitHub continua bloqueada neste ambiente** e a extensão do navegador não conectou nesta sessão. Tudo veio de leitura de página, como em setembro.

O que está abaixo, portanto, é sólido no que afirma e incompleto no que cobre. A parte que mais importa para você, voz e áudio, está coberta, inclusive pela documentação oficial.

---

## 1. O que aconteceu: DAT 1.0

**#193, "Device Access Toolkit 1.0 out! (Meta Connect Recap)", OscarFalmer (Maintainer), 29/09/2026.** O anúncio lista: invocação por voz "Hey Meta", reconhecimento de fala que converte os pedidos do usuário em texto, captura pela câmera com fotos em resolução total, e sensor de movimento. Para Web Apps: teclado na tela, UI Toolkit e WebMCP. Em developer preview: Meta AI Connectors. E diz que em breve usuários poderão descobrir experiências por uma lista no app Meta AI e por um app Explore no Display, com mais detalhes sobre submissão depois.

A FAQ oficial confirma o status: "Wearables Device Access Toolkit 1.0 is here — a stable, supported release to build on", com rollout a partir de 30/09/2026.

O CHANGELOG do repositório datou a **1.0.0 em 24/09/2026**. Desenvolvedores já relatam **1.0.1** em uso (#209, 12/10) e "DAT SDK 1.0.0.0.0" nos óculos (#212).

### O que a 1.0.0 adicionou, pelo CHANGELOG

| Área | API |
|---|---|
| Voice invocations | `VoiceInvocationsStream`, `ResponseHandle` |
| Fala | módulo `mwdat-speech`: `Speech`, `TranscriptionResult`, exige `Permission.MICROPHONE` |
| Áudio no stream de câmera | `StreamConfiguration.audioCodec`, `Stream.audioStream` |
| Foto | `Camera.photo`, `PhotoCaptureData` |
| Movimento | módulo `mwdat-motion`: `Motion`, `MotionSample` |
| Inputs | módulo `mwdat-inputs`: `Inputs`, `InputEvent` |
| Estado do dispositivo | `Device.batteryLevel`, `chargingState`, `donState`, `hingeState`, `thermalLevel` |
| Outros | `DeviceSession.deviceInfo`, `Wearables.handleIntent(...)`, `DeviceSessionError.INSUFFICIENT_SDK_VERSION`, `DWA_OUT_OF_STU_RANGE` (aviso não bloqueante), `ActionRole.PRIMARY`, suporte a Muse Code |
| Mocks | `MockDisplayKit`, `MockCameraCaptureKit`, `MockInputKit`, `MockMotionKit`, `MockSpeechKit`, `MockVoiceInvocationKit` |
| Removido | `Wearables.getDeviceState(...)` e `DeviceState`, substituídos pelas propriedades de `Device` |

---

## 2. O placar: setembro contra outubro

Esta é a tabela que eu colocaria no TCC, porque ela documenta a velocidade da plataforma e justifica por que a sua revisão bibliográfica precisa ter data.

| Bloqueio no relatório de setembro | Situação em 15/10/2026 |
|---|---|
| Sem palavra de ativação; assistente tinha que ser aberto pelo telefone (#69, #85, #87, issue #153) | **Resolvido.** Voice invocations "Hey Meta, start {app}" na 1.0, com `VoiceInvocationsStream` |
| Sem áudio pelo SDK; áudio só pelos perfis Bluetooth do Android (#8, #4, issue #141) | **Resolvido em parte.** Áudio no stream de câmera via `StreamConfiguration.audioCodec` e `Stream.audioStream`, em beta |
| Sem reconhecimento de fala | **Novo.** Capacidade Speech com ASR nos próprios óculos |
| Sem IMU (#90, "feature request we note for future considerations") | **Resolvido.** `mwdat-motion`, 5 a 60 Hz, sem permissão de usuário |
| Sem acesso a gestos e botão (#52, #135, #21, #26, issue #142) | **Resolvido em parte.** `mwdat-inputs` com Nav, Select, Button, Capture e Drag |
| Sem telemetria de bateria (issue #126) | **Resolvido.** `Device.batteryLevel` e `chargingState` |
| Sem foto em resolução plena (#168) | **Resolvido.** `Camera.photo`, e o anúncio fala de "fotos em resolução total" |
| Estado vestido/não vestido não exposto (issue #119) | **Resolvido.** `Device.donState`. Na issue #119, `jeffxtang` havia dito "SDK support to expose the don/doff support has been implemented and will be available soon in a future release" |
| Publicação de apps não habilitada (#1, #91) | **Em andamento.** #193 anuncia descoberta por lista no app Meta AI e app Explore, com detalhes de submissão "depois" |
| Divergência 8 kHz contra 16 kHz no microfone (#158 contra #130) | **Resolvido pela documentação:** HFP é "mono voz, 16 kHz ou 8 kHz, negociada entre celular e óculos". Os dois estavam certos |
| Full duplex sem resposta oficial (#96) | **Documentado, e a resposta é desconfortável.** Ver seção 3 |
| Wi-Fi como transporte no Android (#127 contra issue #138) | **Não verifiquei nesta rodada.** Continua em aberto no meu material |
| Política térmica e critérios de parada de stream (#139) | **Não verifiquei.** `thermalLevel` agora é propriedade de `Device` |

---

## 3. A documentação oficial, que é a novidade mais útil

Em setembro, metade do relatório era arqueologia em threads porque não havia documentação. Agora há páginas específicas, e elas são a fonte que você deve citar no TCC. Base: `wearables.developer.meta.com/docs/develop/dat/`.

### 3.1 Microfones e alto-falantes

A página traz a tabela de perfis que faltava:

| Perfil | Direção | Qualidade | Uso |
|---|---|---|---|
| A2DP | só saída | alta qualidade, estéreo, 44,1 ou 48 kHz | música, mídia e TTS |
| HFP | bidirecional | voz mono, 16 kHz ou 8 kHz, negociada entre celular e óculos | captura de voz do microfone dos óculos |

E os pontos que decidem a sua arquitetura:

- **Os dois perfis são mutuamente exclusivos.** Ativar o HFP tira os óculos do A2DP, e a saída cai para qualidade de voz mono durante a sessão. Isto é agora uma afirmação da documentação, não dedução de thread.
- Beamforming no HFP isola a voz do usuário e reduz bastante o som ambiente e outras pessoas: "This is expected behavior, not a bug."
- **Áudio dentro do stream de câmera não usa HFP, então a saída permanece em A2DP.** Vem desativado por padrão e liga ao definir um codec de áudio. Formato PCM 16 bits sem compressão, taxa escolhida pelo desenvolvedor: 16.000 Hz para voz e transcrição, 44.100 Hz para gravação geral, 48.000 Hz para maior fidelidade. Sem beamforming, então o som ambiente aparece em nível natural. Os frames vêm com timestamp para sincronizar com o vídeo.
- **Ordem obrigatória com HFP:** a rota HFP precisa estabilizar antes de iniciar o stream da câmera, com cerca de 2 segundos de espera e verificação da rota. Iniciar antes "can cause the audio route to fail silently". É exatamente o que `Asgermolgaard` dizia empiricamente em #136 e #130, agora oficial.
- O exemplo Android é só de captura por HFP, com `AudioManager` em modo de comunicação e `TYPE_BLUETOOTH_SCO`, exigindo API 31 ou superior. **Não há exemplo Android de reprodução por A2DP.**
- A página não menciona latência em nenhum ponto.

### 3.2 Speech

- ASR roda nos óculos e entrega texto ao app. A documentação diz que é possível receber transcrições "without sending audio to your app".
- `TranscriptionResult`: `text` (String), `isFinal` (Boolean), `confidence` (Float de 0.0 a 1.0, ou -1.0 se indisponível). Resultados parciais são substituídos; só acrescente à interface quando `isFinal` for `true`.
- Pré-requisitos: sessão de dispositivo em `STARTED` e permissão de dispositivo `MICROPHONE`, pedida pelo fluxo do app Meta AI antes do `start()`.
- Dependência Android: `mwdat-speech`, junto com `mwdat-core`. Mock: `MockGlasses.services.speech`.
- Ciclo de vida: a capacidade é vinculada à sessão; `SpeechState` e `SpeechError` devem ser tratados separados, porque o estado pode parar por inatividade, timeout ou restrição de desempenho **sem erro**. Rodar só quando necessário, para poupar bateria.
- **"Speech ships in the development and beta release channels only."**
- **A documentação não informa idiomas suportados, nem latência, nem se funciona junto com a câmera.**

### 3.3 Voice invocations

- "Hey Meta, start {NOME DO APP}" faz a Meta AI abrir ou trazer o app para o primeiro plano e enviar uma invocação. **Se o app não estiver rodando, o comando o inicia a frio.**
- É um stream em nível `Wearables`, **não uma capacidade de sessão: não precisa de sessão de dispositivo ativa.**
- O nome do app configurado no Developer Center é a palavra-chave. A documentação recomenda "choose one that is phonetically clear" e, nas boas práticas, **evitar "AI" no nome**.
- Requisitos: app registrado no Meta AI, nome do pacote e nome do app configurados, e **criar uma nova versão depois de salvar**, porque a nova versão inclui a permissão Voice Invocation. Não existe toggle de permissão separado.
- API Android: `Wearables.startVoiceInvocationsStream(...)`, `VoiceInvocationsStream`, `isVoiceInvocationsIntent(intent)`, `LaunchApp`, propriedades `invocations`, `state` e `errors`, `sendSuccess` e `sendFailure` (suspensas, retornam Boolean), `close()`.
- Regra dura: "Answer every invocation exactly once." Não responder deixa a Meta AI esperando e pode mostrar UI de fallback.
- No Android o stream começa sozinho ao ser criado, sem `start()`, e detectar a abertura por voz exige checar `onCreate` **e** `onNewIntent`.
- Um Web App WebMCP em primeiro plano nos óculos tem prioridade sobre o app nativo.
- **A documentação não informa o idioma.**

### 3.4 Motion e Inputs

- Motion: `MotionSample` com `timestampNs`, `accelerometer` (m/s²), `gyroscope` (rad/s), `magnetometer` (µT), `orientation` (quaternion) e `source`, qualquer um podendo ser null. Taxas 5, 10, 15, 24, 30 e 60 Hz, 10 Hz por padrão. "The rate you request is a target, not a guarantee." Buffer de 256 amostras, descartando as mais antigas. "Motion does not require a user-facing permission request." Beta, só em canais de development e beta.
- Inputs: `Nav` (UP, DOWN, LEFT, RIGHT, gerado por swipe), `Select` (double tap), `Back` (existe no SDK mas "the on-glasses delivery path is not wired yet"), `Button` (ACTION), `Capture` (SHORT_PRESS, HOLD, DOUBLE_PRESS) e `Drag`. Fontes: CAPTOUCH, NEURAL_BAND, CAPTURE_BUTTON, ACTION_BUTTON, NEURAL_BAND_DRAG. **Aviso importante: "Do not design an interaction around a single tap or tap and hold on the touchpad"**, porque o toque simples e o toque e segura são reservados para pausar, retomar e parar a sessão, e o app não os recebe. Volume não é exposto. Beta, canais de development e beta. Exige sessão iniciada.

---

## 4. O problema novo, e ele é seu: idioma

Esta é a descoberta mais importante do mês para o seu TCC, e é má notícia.

**#209, "Voice Invocations: 'Hey Meta, start {app}' never reaches the app in Developer Mode"**, aberta em 09/10 por `mkmkmk07-ux`, com um segundo desenvolvedor coreano, `shincent`, e quatro respostas de `alexsinkmeta` (Collaborator). A sequência:

1. Em Developer Mode, a invocação não chega: 7 admissões de wake word, 0 invocações.
2. `alexsinkmeta` orienta usar release channel Beta com Developer Mode desligado, dizer o nome exatamente como configurado, e observa que **nomes com "AI" são reconhecidos com mais confiabilidade** (o que contradiz a recomendação da documentação de evitar "AI"; a documentação é mais recente e mais autoritativa, mas registre a divergência).
3. `shincent` segue o fluxo de release channel e continua sem funcionar em coreano. O mock `LaunchApp` retorna `true`, então a integração está certa.
4. Com **English (US)**, "Hey Meta, open the Electric Secretary app" **abriu o app** e `LaunchApp` retornou `true`. Respostas em coreano **dentro** do app funcionam.
5. Depois de alinhar o nome em Hangul e publicar versão nova no Beta, o comando em coreano recebeu resposta da Meta AI dizendo que o app não pode ser aberto diretamente pelos óculos.
6. `alexsinkmeta`, 13/10: confirma que configuração, canal e integração estão corretos, e diz que **não é possível confirmar o lançamento por nome em coreano, apenas English (US) foi validado**. Encaminhou à equipe de reconhecimento de voz coreano e **pediu para não repetir o teste em coreano por enquanto**. Acrescenta duas coisas decisivas: **handoff de assistente padrão não é suportado**, só o lançamento por nome, e **a capacidade Speech é o caminho para conversas no idioma do usuário**.

Em #186, a mesma `alexsinkmeta` diz que Israel não está entre os países suportados, que as voice invocations dependem da Meta AI rodando nos óculos, e que não foram testadas em regiões sem suporte oficial. O teste rápido que ela sugere é pedir "Hey Meta, what time is it?": se tudo voltar como "I can't do that on your glasses", a Meta AI não está ativa.

**Ninguém no repositório falou de português nem do Brasil, nem em setembro nem agora.** O caso coreano é o seu caso com outro idioma: a invocação por voz provavelmente só funciona em inglês, enquanto a conversa dentro do app pode ser em português. Isso não mata o projeto, mas define a forma dele.

---

## 5. Problemas novos na 1.0

Em ordem de quanto podem te atrasar.

- **#183 (21/09, `yamaguchi171`)**: `START_ERROR_DEVICE_UNAVAILABLE` com o dispositivo reportando COMPATIBLE e CONNECTED. Importante: ele **descartou** a hipótese de HFP/SCO da #130, porque desligou os perfis de áudio Bluetooth no telefone e a falha continuou idêntica. Follow-up em **#190**, onde `alexsinkmeta` confirma que o modelo Adventurer é suportado como `DeviceType.META_GLASSES` e diz, textualmente, que **a lista de dispositivos da documentação ainda está desatualizada**. O procedimento de reset que ela indica: testar o CameraAccess sem modificações com Developer Mode ativo e sem `mwdat_application_id`/`mwdat_client_token` no `local.properties`; conferir se o Developer Mode chegou aos óculos; reinstalar; e, se preciso, `Wearables.startUnregistration()`, forçar parada do Meta AI, reinstalar o app e chamar `startRegistration()` só quando o estado não for REGISTERED.
- **#188 (25/09, `ooHulKoo1973`, fechada)**: `START_ERROR_DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED` sem nada pendente, depois de reinstalar o app com um build novo. O contorno que funcionou: desativar o Developer Mode em Meta AI > Settings > App Info, esperar alguns segundos, reativar, **manter os óculos no rosto** e reabrir o app. Ele registra também que **a permissão de câmera é redefinida a cada reinstalação do app**. Guarde isso: no ciclo de desenvolvimento você vai reinstalar dezenas de vezes por dia.
- **#191 (28/09, `itsdanieltoth-ctrl`, sem resposta)**: o botão Connect da tela de consentimento do Meta AI não faz nada, com DAT 1.0.0 e Meta AI 292.x. Ele investigou a fundo, achou um problema de protobuf no pipeline de build, corrigiu parte, e ainda assim o registro voltou `UNAVAILABLE` com `FAILED_TO_REGISTER`.
- **#212 (11/10, `gifbot510`)**: Ray-Ban Display desconecta do Wi-Fi cerca de 6 segundos depois de conectar, com firmware 129. Não é o seu hardware, mas mostra que o caminho Wi-Fi continua instável.
- **#185 (25/09)**: **existe um Ray-Ban Meta Gen 3** e ele não aparece na lista do SDK, que tem `RAYBAN_META_GEN2`. Dois desenvolvedores perguntaram sobre suporte e prazo, e **a Meta não respondeu até 15/10**. Relevante para você na hora de comprar hardware: o Gen 2 é o suportado hoje.

---

## 6. O que isso muda na arquitetura do seu TCC

O relatório de setembro concluía que o DAT não transportava áudio, que não havia wake word, e que por isso um assistente só de voz não precisava do toolkit. **Essa conclusão está obsoleta.** Agora existe um caminho hands-free de verdade, e existe uma decisão de projeto real a tomar.

### Caminho A, "1.0 nativo"

"Hey Meta, start {app}" acorda o app a frio, a capacidade Speech faz ASR nos óculos e entrega texto, o seu servidor responde, e o TTS do telefone toca por A2DP em estéreo 44,1 ou 48 kHz.

A favor: é hands-free de ponta a ponta, o ciclo todo sem tocar no telefone. Não precisa de sessão de câmera para a invocação. O áudio de saída fica em A2DP com qualidade de música, e não na voz mono do HFP, porque você não abre HFP nenhum. Você não precisa de STT próprio.

Contra: Speech é beta e **só existe nos canais de development e beta**, com API que pode mudar antes da disponibilidade geral. Idioma do ASR não está documentado. A invocação por voz só foi validada em inglês. A permissão `MICROPHONE` e a sessão `STARTED` são exigidas, e `SpeechState` pode parar sozinho por inatividade ou desempenho sem emitir erro.

### Caminho B, "headset Bluetooth"

O que eu descrevi em setembro: HFP para o microfone, STT no seu servidor, TTS de volta pelo HFP.

A favor: funciona hoje, em canal de produção, sem beta. Você controla o idioma inteiramente, inclusive pt-BR. Você escolhe o motor de STT.

Contra: não resolve o arranque hands-free. A saída fica em voz mono de 8 ou 16 kHz, porque HFP e A2DP são mutuamente exclusivos. E com câmera você cai no conflito de coexistência de rádio documentado em setembro.

### Caminho C, híbrido, que é o que eu defenderia

Voice invocation em inglês só para **acordar** o app, e a conversa em português por conta própria depois. Duas variantes para a conversa:

- C1: conversa pela capacidade Speech, se o ASR suportar pt-BR. A validar.
- C2: conversa por HFP com STT próprio em português, aceitando a saída mono. Funciona com certeza, e é o seu plano B que agora ganha um arranque hands-free.

O argumento acadêmico de C é bom: você documenta que o gatilho hands-free e a conversa no idioma do usuário vivem em camadas diferentes da plataforma, e que a segunda pode ser substituída sem perder a primeira. Isso é uma contribuição de arquitetura, não só uma integração. E conversa direto com o que `alexsinkmeta` disse em #209: lançamento por nome só em inglês validado, e "a capacidade Speech é o caminho para conversas no idioma".

### Riscos a assumir por escrito

1. **Idioma.** Invocação por voz validada só em English (US). Idioma do Speech não documentado. Para um assistente veicular em português, isto é o risco número um.
2. **Brasil.** Continua sem resposta e agora com mais evidência de que importa: #186 mostra Israel fora dos países suportados, e a Meta AI precisa estar ativa nos óculos para a invocação funcionar.
3. **Beta em cima de beta.** Speech, Motion, Inputs e áudio no stream são beta e restritos a canais de development e beta. O núcleo do seu projeto fica sobre APIs que podem mudar. Fixe versões e diga isso na metodologia.
4. **Developer Mode não serve para voice invocation no Android.** `alexsinkmeta` orienta release channel com Developer Mode desligado (#186, #209). Isso significa Application ID e client token reais, versão atribuída a canal e convite aceito, ou seja, **você depende do Wearables Developer Center funcionando para a sua conta**, e o Developer Center é justamente o que falha por região.
5. **Ciclo de desenvolvimento áspero.** Permissão de câmera resetando a cada reinstalação (#188), versões que não podem ser editadas depois de criadas (#186), e `START_ERROR_DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED` resolvido só por toggle de Developer Mode.

### O que validar empiricamente, em ordem

1. O DAT funciona no Brasil, com conta brasileira? "Hey Meta, what time is it?" responde nos óculos?
2. Se sim, o Developer Center libera criar app, versão e release channel para a sua conta?
3. "Hey Meta, start {nome}" dispara `LaunchApp` com nome em inglês? E com nome em português?
4. A capacidade Speech transcreve português? Com que acurácia e com que `confidence`?
5. **Speech abre HFP por baixo?** Se não abrir, você tem captura de voz e saída A2DP de qualidade ao mesmo tempo, o que é o equivalente prático de full duplex e seria o melhor resultado possível para o seu projeto. Se abrir, a saída cai para mono e você volta ao trade-off de setembro. **A documentação não responde isso, e é o teste mais valioso que você pode fazer.**
6. Latência ponta a ponta: fala do motorista, transcrição, servidor, resposta audível. Continua sem um único número no repositório.
7. Estabilidade em sessão longa, 30 a 60 minutos, dentro do carro, com ruído de estrada.
8. Consumo de bateria, agora medível de dentro do app por `Device.batteryLevel`.

---

## 7. Lacunas que viraram perguntas melhores

As perguntas do relatório de setembro envelheceram bem: várias foram respondidas pela 1.0. As que sobram, e as novas, são mais específicas e mais fáceis de alguém responder:

1. **Quais idiomas a capacidade Speech suporta, e pt-BR está entre eles?** Ninguém perguntou. É a pergunta mais valiosa que você pode abrir no repositório hoje.
2. **O lançamento por nome funciona em português, ou só em English (US)?** O caso coreano de #209 está aberto e escalado; um caso brasileiro somaria evidência.
3. **A capacidade Speech abre HFP?** Se abre, a saída de áudio cai para mono durante a transcrição. A documentação não diz.
4. **Latência típica da capacidade Speech**, do fim da fala ao `isFinal`. Sem nenhum número público.
5. **O DAT está habilitado para contas e dispositivos no Brasil?** Equivalentes para Coreia (#105) e Israel (#186) foram respondidos.
6. **Suporte ao Ray-Ban Meta Gen 3 e prazo** (#185, sem resposta).
7. **Lista de dispositivos suportados atualizada**, já que `alexsinkmeta` admitiu em #190 que a documentada está desatualizada.
8. Pendências de setembro que não revisitei: Wi-Fi como transporte no Android, política térmica e critérios de parada (#139), e matriz de aparelhos validados para áudio e câmera simultâneos.

---

## Fontes

Discussões e documentação lidas em 15/10/2026. Registros estruturados dos itens novos acrescentados em `dados/discussoes.jsonl` (agora 112 registros, 17 deles com número acima de 180).

Discussões: [#193](https://github.com/facebook/meta-wearables-dat-android/discussions/193), [#209](https://github.com/facebook/meta-wearables-dat-android/discussions/209), [#186](https://github.com/facebook/meta-wearables-dat-android/discussions/186), [#185](https://github.com/facebook/meta-wearables-dat-android/discussions/185), [#183](https://github.com/facebook/meta-wearables-dat-android/discussions/183), [#190](https://github.com/facebook/meta-wearables-dat-android/discussions/190), [#188](https://github.com/facebook/meta-wearables-dat-android/discussions/188), [#191](https://github.com/facebook/meta-wearables-dat-android/discussions/191), [#212](https://github.com/facebook/meta-wearables-dat-android/discussions/212), [#184](https://github.com/facebook/meta-wearables-dat-android/discussions/184), [#182](https://github.com/facebook/meta-wearables-dat-android/discussions/182), [#203](https://github.com/facebook/meta-wearables-dat-android/discussions/203).

Issue: [#119](https://github.com/facebook/meta-wearables-dat-android/issues/119).

Documentação oficial: [Device Access Toolkit](https://wearables.developer.meta.com/docs/develop/dat), [integração Android](https://wearables.developer.meta.com/docs/develop/dat/build-integration-android/), [Speech](https://wearables.developer.meta.com/docs/develop/dat/speech/), [Voice invocations](https://wearables.developer.meta.com/docs/develop/dat/voice-invocations/), [Microphones and speakers](https://wearables.developer.meta.com/docs/develop/dat/microphones-and-speakers/), [Motion](https://wearables.developer.meta.com/docs/develop/dat/motion/), [Inputs](https://wearables.developer.meta.com/docs/develop/dat/inputs/), [FAQ](https://developers.meta.com/wearables/faq), [página do toolkit](https://developers.meta.com/wearables/device-access-toolkit/), [CHANGELOG](https://github.com/facebook/meta-wearables-dat-android/blob/main/CHANGELOG.md).
