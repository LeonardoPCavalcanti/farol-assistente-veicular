# O que mudou no Device Access Toolkit com a 1.0, e o que a comunidade vem relatando

Repositório `facebook/meta-wearables-dat-android`. Consolidado de três varreduras: 16/09/2026, 15/10/2026 e 16/10/2026.

Documento de consulta. A seção 4 é um catálogo de problemas e contornos para você abrir enquanto implementa.

---

## 0. Nota de cobertura, para você saber onde confiar

**Lido integralmente:** as 95 discussões existentes até 16/09/2026; o CHANGELOG completo do SDK; as páginas oficiais de Speech, Voice invocations, Microphones and speakers, Motion, Inputs, integração Android e FAQ; e, do período da 1.0, as discussões #182, #183, #184, #185, #186, #188, #189, #190, #191, #193, #194, #195, #201, #202, #203, #209, #211 e #212, mais a issue #119.

**Não lido:** as discussões 181, 187, 192, 196 a 200, 204 a 208, 210, 213 e 214, e as issues abertas depois de #163. O GitHub passou a recusar as leituras de página a partir de certo volume, e as páginas de listagem do repositório devolvem conteúdo em cache de cerca de julho de 2026, o que obriga a sondar número por número. A API do GitHub continua bloqueada neste ambiente.

**O que isso significa na prática:** o que está afirmado aqui é sólido. O que pode faltar são relatos individuais de problemas, não mudanças de plataforma, porque anúncios, changelog e documentação oficial foram lidos por inteiro. As duas discussões não lidas que eu sei que existem e que importam são a **#205**, citada na #209 como caso de voice invocation por release channel, e a **#177**, citada na #190 sobre registro repetido.

---

## 1. A 1.0 em uma página

**Anúncio:** discussão #193, "Device Access Toolkit 1.0 out! (Meta Connect Recap)", por `OscarFalmer` com selo Maintainer, em 29/09/2026. **CHANGELOG:** 1.0.0 datada de 24/09/2026. **FAQ oficial:** "Wearables Device Access Toolkit 1.0 is here, a stable, supported release to build on", com rollout a partir de 30/09/2026. Desenvolvedores já relatam **1.0.1** em uso.

Saiu do Developer Preview. Em um mês a plataforma entregou mais do que nos nove meses anteriores somados.

### O que a 1.0.0 acrescentou

| Área | API |
|---|---|
| Invocação por voz | `VoiceInvocationsStream`, `ResponseHandle`, `LaunchApp`, `isVoiceInvocationsIntent` |
| Reconhecimento de fala | módulo `mwdat-speech`: `Speech`, `TranscriptionResult`, exige `Permission.MICROPHONE` |
| Áudio no stream de câmera | `StreamConfiguration.audioCodec`, `Stream.audioStream` |
| Foto | `Camera.photo`, `PhotoCaptureData`, com resolução total |
| Movimento | módulo `mwdat-motion`: `Motion`, `MotionSample` |
| Inputs | módulo `mwdat-inputs`: `Inputs`, `InputEvent` |
| Estado do dispositivo | `Device.batteryLevel`, `chargingState`, `donState`, `hingeState`, `thermalLevel` |
| Outros | `DeviceSession.deviceInfo`, `Wearables.handleIntent(...)`, `DeviceSessionError.INSUFFICIENT_SDK_VERSION`, `DWA_OUT_OF_STU_RANGE` (aviso não bloqueante), `ActionRole.PRIMARY`, suporte a Muse Code |
| Mocks | `MockDisplayKit`, `MockCameraCaptureKit`, `MockInputKit`, `MockMotionKit`, `MockSpeechKit`, `MockVoiceInvocationKit` |
| Removido | `Wearables.getDeviceState(...)` e `DeviceState`, substituídos por propriedades de `Device` |

### O placar contra o que estava bloqueado em setembro

| Bloqueio em setembro | Hoje |
|---|---|
| Sem palavra de ativação (#69, #85, #87) | **resolvido**, voice invocation nativa |
| Sem áudio pelo SDK (issue #141) | **resolvido em parte**, áudio no stream de câmera, em beta |
| Sem reconhecimento de fala | **novo**, ASR nos próprios óculos |
| Sem IMU (#90) | **resolvido**, 5 a 60 Hz, sem permissão de usuário |
| Sem gestos (#52, #135, issue #142) | **resolvido em parte**, Nav, Select, Button, Capture, Drag |
| Sem bateria (issue #126) | **resolvido**, `batteryLevel` e `chargingState` |
| Sem foto em resolução plena (#168) | **resolvido** |
| Vestido ou não exposto (issue #119) | **resolvido**, `donState`. `jeffxtang` havia prometido na própria issue |
| Publicação de apps | **ainda não**, ver seção 5 |
| Divergência 8 contra 16 kHz | **resolvida pela documentação**: é negociado, os dois estavam certos |

---

## 2. O que a documentação oficial passou a responder

Esta é a novidade mais útil para quem implementa. Em setembro, metade do conhecimento era arqueologia em threads. Agora há páginas específicas, e elas são a fonte que você deve citar.

### 2.1 Microfones e alto-falantes

| Perfil | Direção | Qualidade | Uso |
|---|---|---|---|
| A2DP | só saída | estéreo, 44,1 ou 48 kHz | música, mídia e TTS |
| HFP | bidirecional | voz mono, 16 kHz ou 8 kHz negociada | captura do microfone dos óculos |

- **Os dois são mutuamente exclusivos.** Ativar HFP tira os óculos do A2DP e a saída cai para voz mono durante a sessão.
- Beamforming isola a voz de quem usa e reduz bastante som ambiente e outras pessoas: "This is expected behavior, not a bug."
- **Áudio dentro do stream de câmera não usa HFP**, então a saída permanece em A2DP. Desativado por padrão, liga ao definir codec. PCM 16 bits sem compressão, com taxa à escolha: 16.000 Hz para voz e transcrição, 44.100 Hz para gravação geral, 48.000 Hz para maior fidelidade. **Sem beamforming**, então ruído ambiente entra em nível natural. Frames com timestamp para sincronizar com o vídeo.
- **Ordem obrigatória com HFP:** a rota precisa estabilizar antes de iniciar o stream, com cerca de 2 segundos de espera e verificação. Iniciar antes "can cause the audio route to fail silently". É a versão oficial do que a comunidade descobriu na mão em #136 e #130.
- O exemplo Android é só de captura por HFP, com `AudioManager` em modo de comunicação e `TYPE_BLUETOOTH_SCO`, exigindo API 31 ou superior. **Não há exemplo Android de reprodução por A2DP.**
- A página **não menciona latência** em ponto nenhum.

### 2.2 Speech

- ASR roda nos óculos e entrega texto: dá para receber transcrições "without sending audio to your app".
- `TranscriptionResult`: `text`, `isFinal`, `confidence` de 0.0 a 1.0 ou **-1.0 quando indisponível**. Parciais são substituídos; só use como entrada definitiva quando `isFinal` for `true`.
- Exige sessão em `STARTED` e permissão de dispositivo `MICROPHONE`, pedida pelo fluxo do app Meta AI antes do `start()`.
- **Armadilha de ciclo de vida:** o estado pode parar por inatividade, timeout ou restrição de desempenho **sem emitir erro**. Observe `SpeechState` e `SpeechError` separados e preveja rearme automático.
- "Speech ships in the development and beta release channels only."
- **Não informa idiomas suportados, nem latência, nem se funciona junto com a câmera.**

### 2.3 Voice invocations

- "Hey Meta, start {NOME DO APP}" abre ou traz o app para frente. **Se não estiver rodando, inicia a frio.**
- É um stream de nível `Wearables`, **não uma capacidade de sessão: não precisa de sessão ativa**.
- O nome do app no Developer Center é a palavra-chave. A documentação recomenda escolher um "phonetically clear" e, nas boas práticas, **evitar "AI" no nome**.
- A permissão entra automaticamente ao **criar uma nova versão**. Não existe toggle separado.
- "Answer every invocation exactly once." Não responder deixa a Meta AI esperando e pode mostrar UI de fallback. Responder duas vezes é inofensivo.
- No Android o stream começa sozinho ao ser criado, sem `start()`, e detectar abertura por voz exige checar `onCreate` **e** `onNewIntent`.
- Um Web App WebMCP em primeiro plano nos óculos **tem prioridade** sobre o app nativo.
- **Não informa o idioma.**

### 2.4 Motion e Inputs

- **Motion:** `MotionSample` com `timestampNs`, `accelerometer` em m/s², `gyroscope` em rad/s, `magnetometer` em µT, `orientation` em quaternion e `source`, qualquer um podendo vir null. Taxas 5, 10, 15, 24, 30 e 60 Hz, com 10 Hz por padrão. "The rate you request is a target, not a guarantee." Buffer de 256 amostras. "Motion does not require a user-facing permission request." Beta.
- **Inputs:** `Nav` por swipe, `Select` por double tap, `Back` que "exists in the SDK, but the on-glasses delivery path is not wired yet", `Button` de ação, `Capture` com short press, hold e double press, e `Drag` da pulseira. **Aviso que muda desenho de interface: "Do not design an interaction around a single tap or tap and hold on the touchpad"**, porque os dois são reservados pelo sistema para pausar, retomar e parar a sessão, e o app não os recebe. Volume não é exposto. Beta. Exige sessão iniciada.

---

## 3. O problema novo que a 1.0 criou: idioma

**#209**, aberta em 09/10/2026 por `mkmkmk07-ux`, com um segundo desenvolvedor coreano, `shincent`, e quatro respostas de `alexsinkmeta`, que tem selo Collaborator. É a thread mais importante do período.

A sequência, que vale ler como estudo de caso:

1. Em Developer Mode a invocação não chega: **7 admissões de wake word, 0 invocações**. Essa é a métrica certa, porque separa "a Meta AI ouviu" de "o app foi chamado".
2. `alexsinkmeta` orienta release channel Beta com Developer Mode desligado, nome exato, e observa que **nomes com "AI" são reconhecidos com mais confiabilidade**, o que contradiz a recomendação da documentação de evitar "AI". Registre a divergência.
3. `shincent` segue o fluxo e continua sem funcionar em coreano. O mock de `LaunchApp` retorna `true`, provando que a integração está certa.
4. Com **English (US)**, "Hey Meta, open the Electric Secretary app" **abriu o app**. Respostas em coreano **dentro** do app funcionam normalmente.
5. Depois de alinhar o nome em Hangul e publicar versão nova no Beta, o comando em coreano recebeu da Meta AI a resposta de que o app não pode ser aberto diretamente pelos óculos.
6. `alexsinkmeta`, em 13/10: configuração, canal e integração estão corretos; **não é possível confirmar lançamento por nome em coreano, apenas English (US) foi validado**; o comando não chega ao app porque não é reconhecido antes; a questão foi encaminhada à equipe de reconhecimento de voz coreano; e **pediu para não repetir o teste em coreano por enquanto**. Acrescentou duas coisas decisivas: **handoff de assistente padrão não é suportado**, só o lançamento por nome, e **a capacidade Speech é o caminho para conversas no idioma do usuário**.

Em **#186**, a mesma pessoa diz que Israel não está entre os países suportados, que as voice invocations dependem da Meta AI rodando nos óculos, e que não foram testadas em regiões sem suporte oficial. O diagnóstico rápido que ela sugere: pedir "Hey Meta, what time is it?". Se tudo voltar como "I can't do that on your glasses", a Meta AI não está ativa.

**Ninguém no repositório mencionou português nem o Brasil, nem antes nem depois da 1.0.**

---

## 4. Catálogo de problemas e contornos

Consolidado de setembro e outubro. Abra isto enquanto implementa.

### 4.1 Sessão não inicia ou morre

Família dominante. `SESSION_ENDED_BY_DEVICE`, `NO_ELIGIBLE_DEVICE`, `START_ERROR_DEVICE_UNAVAILABLE`, link `DISCONNECTED`. A queixa transversal é que **o enum não distingue causas**: a mesma frase serve para par dobrado, permissão faltando, rota de áudio concorrente, bond duplicado e falha de plataforma.

| Causa | Como confirmar | Contorno | Fonte |
|---|---|---|---|
| Óculos fora do rosto | `Device.donState`, novo na 1.0 | vestir. Par dobrado transmite frames verdes com sessão dizendo STREAMING | #81, #130 |
| `BLUETOOTH_SCAN` ausente | `dumpsys package <pkg>` | declarar **e** conceder. Sem ela a detecção falha em silêncio e tudo o mais reporta saudável | #130, atribuído a engenheiro da Meta na issue #144 |
| `BLUETOOTH_CONNECT` concedida depois de `initialize()` | revisão de código | conceder antes. `alexsinkmeta` admite que o guia e o sample se contradizem | #92 |
| Rota SCO aberta em `createSession` ou `addStream` | `dumpsys audio \| grep -i sco` | derrubar SCO de forma síncrona antes, com espera de assentamento. Crítico em MediaTek | #130 |
| `startRegistration()` com estado já REGISTERED | ler `registrationState` antes | só chamar quando não for REGISTERED | #177, citada em #190 |
| Bond duplicado | `dumpsys bluetooth_manager \| grep -i "RB Meta"` | remover o par antigo | #130 |
| Provisionamento no servidor, `registeredSNApps: []` | logcat | **fora do seu alcance**. Em #148 a Meta confirmou "a temporary glitch in our systems" | issues #115, #137, #144 |
| Build sideload com atestação incompatível | | remover os elementos Meta DAT do manifesto em builds de debug | #81 |
| Dependências de lifecycle ausentes | | `androidx.lifecycle:lifecycle-service` e `lifecycle-runtime-ktx` | #42 |
| Em Flutter, `FlutterActivity` | | estender `FlutterFragmentActivity` | issue #129 |

**Roteiro completo de ordem assíncrona**, de `alexsinkmeta` em #176, que é a resposta tecnicamente mais densa do repositório: `initialize()` depois dos grants, e `ALREADY_INITIALIZED` significa pronto; `startRegistration()` é fire and forget, conferir REGISTERED; esperar o seletor resolver com timeout de 10.000 ms; `session.start()` assíncrono com timeout de 15.000 ms, aceitando STARTED ou STOPPED; liberar `camera.close()` e `session.stop()` antes de retry.

**Procedimento de reset**, de #190: testar o CameraAccess sem modificações com Developer Mode ativo e sem credenciais em `local.properties`; conferir se o Developer Mode chegou aos óculos pela linha de versão do DAT em Settings, App info; reinstalar; e, se preciso, `Wearables.startUnregistration()`, forçar parada do Meta AI, reinstalar o app, e só então `startRegistration()`.

### 4.2 Problemas específicos da 1.0

| Problema | Ambiente | Situação | Fonte |
|---|---|---|---|
| `START_ERROR_DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED` sem nada pendente, depois de reinstalar o app | 1.0.0, Gen 2, Developer Mode | **contorno conhecido:** desligar e religar o Developer Mode em Meta AI, Settings, App Info, com os óculos no rosto, e reabrir. O mesmo autor registra que **a permissão de câmera é redefinida a cada reinstalação do app** | #188 |
| Botão Connect da tela de consentimento não faz nada | 1.0.0, Meta AI 292.x | **sem solução**. O autor investigou a fundo, achou protobuf faltando no pipeline, corrigiu parte, e o registro ainda volta `UNAVAILABLE` com `FAILED_TO_REGISTER` | #191 |
| `START_ERROR_DEVICE_UNAVAILABLE` com dispositivo COMPATIBLE e CONNECTED | 0.9.0, modelo Adventurer | **sem causa estabelecida**. O autor **descartou** HFP desligando os perfis de áudio, e a falha continuou idêntica | #183, #190 |
| Ray-Ban Display desconecta do Wi-Fi cerca de 6 s depois de conectar | firmware 129, DAT 1.0.0.0.0 | **sem resposta** | #212 |
| Stream não aparece depois do firmware v128 nos Display | 0.9.0 | **confirmado como bug de firmware em resolução** por `alexsinkmeta`. Diagnóstico: a linha "Updated video RTP clock rate" indica que o vídeo chega ao telefone | #171 |
| Stream picotado com 5 a 15 s de atraso, resolução caindo sozinha de 504x896 para 360x640 | 0.9.0 | parar à força o app Meta AI fez o stream rodar a cerca de 30 fps por 24 s, até o sistema reabrir o app. Log repetido: "Heartbeat timeout (5000ms), DWA unavailable" | issue #162 |
| Modelo Adventurer não aparece na lista de dispositivos | | **é suportado**: `DeviceType.META_GLASSES` desde a 0.8.0. `alexsinkmeta` admite que **a lista da documentação está desatualizada** | #190, #203 |
| Ray-Ban Meta Gen 3 não suportado | 1.0.0 lista `RAYBAN_META_GEN2` | **sem resposta** até 16/10 | #185 |
| Um valor só de assinatura do app, contra três chaves do Play com assinatura quantum-ready | | **sem resposta** | #182 |

### 4.3 Voice invocation não dispara

Checklist consolidado de #186 e #209, na ordem em que vale testar:

1. **Criar uma nova versão** depois de salvar a configuração. A permissão entra aí, e não existe toggle. Versões são **imutáveis** depois de criadas.
2. Conferir o app name em **Product listing**, que é a palavra-chave falada.
3. **Developer Mode desligado** no Android, usando release channel com Application ID e client token reais.
4. Versão atribuída ao canal e convite aceito com a conta Meta.
5. Remover o app em **App connections** no Meta AI e registrar de novo.
6. Confirmar que **"Launch with 'Hey Meta'"** está habilitado para o app no Meta AI.
7. Atualizar firmware dos óculos e app Meta AI, porque o caminho da 1.0 exige versões recentes.
8. Tentar as duas frases. **"Hey Meta, open the X app" funcionou onde "Hey Meta, start X" não funcionava.**
9. Idioma do sistema em **English (US)**.

### 4.4 Áudio degradando o vídeo

Continua valendo da varredura de setembro, agora com respaldo da documentação na regra de ordenação.

| Medida | Condição | Fonte |
|---|---|---|
| menos de 1 s de latência, 24 fps | sem SCO | #82 |
| mais de 5 s de latência, 7 a 8 fps, picos de 4,7 s | com SCO | #82 |
| A2DP silenciado durante a StreamSession, log "tx suspended, discarded frame" | com stream ativo | #82 |
| 15 a 17 fps só vídeo, 3 a 8 com `setCommunicationDevice()`, **1 a 3 com o microfone capturando**, voltando a 15 a 17 após `clearCommunicationDevice()` | 0.8.0 | issue #159 |
| 24 fps caindo para 1 a 3 com qualquer encoder ativo | | #44 |
| 5,5 minutos estáveis com microfone aberto o tempo todo | Galaxy A25, Exynos 1280 | #130 |
| sessão morre em cerca de 200 ms após `addStream` com qualquer rota SCO aberta | Redmi 10, MediaTek | #130 |

**A conclusão da comunidade:** o comportamento depende do aparelho, e o fornecedor do SoC parece ser o primeiro eixo. Dois contornos **opostos** funcionaram em aparelhos diferentes: fixar a rota uma vez pela sessão inteira, contra derrubar o SCO de forma síncrona antes de cada `createSession` e `addStream`. `be-xr` pediu em agosto que a Meta publicasse quais aparelhos foram validados para áudio e câmera simultâneos. **Sem resposta.**

### 4.5 Armadilhas de mudança de versão

Estas quebraram app de gente que só subiu a versão.

| Versão | Mudança | Efeito |
|---|---|---|
| 0.8 | default de `DAM_ENABLED` inverteu: ausente passou de false para true | sonda do DWA falha em hardware sem display e o dispositivo mata a sessão cerca de 10 s depois de STARTED |
| 0.9 | `addStream` virou `addCamera` | quebra de compilação |
| 0.9 | a chave `DAM_ENABLED` passou a ser **ignorada** | o contorno da 0.8 deixou de existir |
| 0.9 | tipos de áudio da 0.8 removidos | `AudioCaptureProfile`, `AudioCodec.PCM` sumiram |
| 0.9 | `DatResult` deixou de ser value class | |
| 0.9 | rebaixamento automático de resolução | issue #162 |
| 1.0 | `Wearables.getDeviceState()` e `DeviceState` removidos | usar propriedades de `Device` |
| 15/09 | saiu do GitHub Packages para o **Maven Central** | o PAT do GitHub deixou de ser necessário; remova o bloco de credenciais do `settings.gradle.kts` |

---

## 5. Publicação: ainda não, e isso é recente

**#211**, "DAT 1.0: public Android distribution without Developer Mode, Integration Review, and beta-only Inputs", aberta por `jestempablo` em 10/10/2026, respondida por `alexsinkmeta` com selo Collaborator em **15/10/2026**, que é o relato mais recente que consegui ler.

O autor desenvolve um app de assistência visual para pessoas cegas ou com baixa visão, com streaming de câmera e `Inputs / CAPTURE_BUTTON` para confirmar ou interromper ações. Ele pergunta como obter aprovação para distribuição pública pelo Google Play, onde solicitar o Integration Review que os termos exigem, e se a restrição beta impede usar o botão de captura numa integração pública.

As respostas, que valem para o seu planejamento:

- **Inputs, incluindo o botão de captura, é beta e está disponível apenas nos canais de development e Beta.**
- Para testar pelo canal Beta no Android, **o Developer Mode precisa estar desligado** no app Meta AI.
- **Ainda não há planos anunciados de publicação pública em app stores para desenvolvedores.** Para testadores, o caminho indicado por enquanto é o TestFlight.

Isso matiza o anúncio #193, que falava em descoberta de experiências por uma lista no app Meta AI e um app Explore no Display, com detalhes de submissão depois. Duas semanas depois, o "depois" continua sem data.

**Leitura para o TCC:** um protótipo acadêmico não é afetado, porque canal de desenvolvimento e Beta bastam. Mas registre que **as capacidades que o seu trabalho usa, Speech e Inputs, não existem em canal de produção**, e que a plataforma ainda não tem caminho de publicação. Isso é limitação declarada, não detalhe.

---

## 6. O que continua em aberto

Perguntas feitas e sem resposta de mantenedor, em ordem de quanto afetam você:

1. **Quais idiomas a capacidade Speech suporta?** Não está em lugar nenhum, e ninguém perguntou. É a pergunta mais valiosa que você pode abrir no repositório.
2. **O lançamento por nome funciona fora de English (US)?** O caso coreano de #209 está escalado e sem resposta.
3. **A capacidade Speech abre HFP por baixo?** Decide se a saída fica em estéreo ou em voz mono. A documentação não diz.
4. **Latência típica do Speech**, do fim da fala ao `isFinal`. Sem nenhum número público.
5. **Matriz de aparelhos validados para áudio e câmera simultâneos** (#130). Sem resposta desde agosto.
6. **Suporte ao Gen 3 e prazo** (#185). Sem resposta.
7. **Lista de dispositivos atualizada**, já admitida como desatualizada em #190.
8. **Política térmica e critérios de parada de stream** (#139), com cobrança direta ao mantenedor e sem resposta desde julho.
9. **Por que o A2DP é suspenso durante a StreamSession, e se é intencional** (#82). Sem resposta desde abril.
10. **Como travar a qualidade do vídeo e desativar o ABR** (#130). A comunidade confirmou que não há superfície pública.
11. **Nada sobre Brasil, América Latina ou português**, em nenhuma das 95 discussões antigas nem nas novas.
12. **Nada sobre uso veicular**: nenhuma menção a carro, direção, ruído de estrada ou uso em movimento. Você seria o primeiro.

---

## 7. Quem é quem

Útil para saber de quem é a fala que você vai citar.

| Pessoa | Papel | Observação |
|---|---|---|
| `OscarFalmer` | Maintainer | publica todos os anúncios de versão. Responde roadmap com fórmula padrão de "feature request anotada" |
| `alexsinkmeta` | Collaborator | as respostas tecnicamente mais densas do repositório. É quem respondeu #176, #190, #209, #211 |
| `sourabh-nanoti` | Collaborator | suporte de campo, pede logs, sugere contornos |
| `metadavithom` | Collaborator | poucas falas, mas decisivas. Prometeu o áudio pelo SDK na issue #141 |
| `cassiomachado` | equipe Meta | autor da FAQ inicial. Some depois de fevereiro de 2026 |
| `lansinglee` | provável equipe, sem selo | respostas autoritativas concentradas no começo |
| `jeffxtang` | Meta | prometeu `donState` na issue #119, e a 1.0.0 cumpriu |
| **`Asgermolgaard`** | **terceiro, não é da Meta** | terceiro participante mais ativo do repositório. Engenharia reversa dos AARs, medições em hardware próprio, declarações de escopo explícitas. Em várias threads a melhor resposta técnica é dele |
| **`stonedjewog`** | **terceiro** | medições rigorosas e, o que é raro, **correções públicas dos próprios relatos errados** |

Uma observação que muda como ler o repositório: **em boa parte das threads mais importantes, a resposta técnica mais útil não veio da Meta.** Isso é um presente e um risco: informação de alta qualidade, sem garantia nenhuma. Ao citar no TCC, distinga fala de mantenedor de medição de terceiro.

**Cobertura de respostas, medida nas 95 discussões até setembro:** 57 tiveram alguma fala da Meta, 38 não tiveram. Na categoria Help, **25 de 55 ficaram sem resposta da Meta**.

---

## 8. O que isso tudo significa para o seu projeto

Seis consequências diretas, sem repetir o que já está na arquitetura.

1. **O gatilho existe, mas provavelmente só em inglês.** O caso coreano de #209 é o seu caso com outro idioma. Gatilho em inglês e conversa em português é a arquitetura que sobrevive a isso, e a sua decisão de 15/10 já reflete. **Corrigido em 04/11 (seção 9):** a conversa em português não pode ir pelo Speech com o Meta AI em inglês, porque o Speech segue o idioma do Meta AI. Ela vai pela perna HFP.
2. **As capacidades que você usa são beta e só existem em canal de development e Beta.** Speech e Inputs, confirmado por `alexsinkmeta` em 15/10. Para protótipo acadêmico é suficiente, mas vai declarado na metodologia.
3. **Fixe versões e não atualize durante a coleta.** Quatro mudanças de comportamento quebraram app de gente entre 0.8 e 1.0, incluindo um default invertido e uma chave que virou no-op.
4. **Observe `session.errors` sempre em paralelo com `session.state`**, anexe o coletor antes de `start()`, e carimbe cada transição com `elapsedRealtime`. Foi assim que `stonedjewog` descobriu que o próprio relato de bug estava errado em #130.
5. **`donState` resolve o enigma mais cruel da plataforma.** Óculos na mesa reportam tudo saudável e `createSession` falha. Agora dá para dizer ao usuário "coloque os óculos" em vez de deixá-lo depurando o próprio app.
6. **Você tem duas perguntas inéditas para abrir no repositório**, e abrir é barato: idioma do Speech, e se o Speech abre HFP. As duas afetam diretamente o seu desenho, nenhuma tem resposta pública, e perguntas geográficas equivalentes foram respondidas para Coreia e Israel. **Atualizado em 04/11:** a do idioma foi respondida em #209 (seção 9); sobra a do HFP, e uma nova, se o lançamento por nome funciona em pt-BR.

---

## 9. Varredura de 04/11/2026

Lidas pela API do GitHub, que voltou a responder neste ambiente: as 15 discussões atualizadas mais recentemente, com os comentários finais de #209, #224, #225, #185, #221, #130, #219 e #191. O repositório passou de `facebook/` para `meta/meta-wearables-dat-android`; os links antigos redirecionam. Nenhuma release nova no GitHub; a versão relatada em uso continua a 1.0.1.

**O que muda o projeto: o Speech segue o idioma do Meta AI.** Em #209, o relato de 23/10 (`skrduq501-sys`, Gen 3, DAT 1.0.1, canal Beta) diz: "DAT Speech transcribes in the Meta AI interaction language (English setting → "클로드야" comes back as "Claudia."), and `SpeechConfiguration` / `SpeechStartRequest` have no locale field. So even "launch in English, then talk in Korean" isn't possible today." Em 29/10, `alexsinkmeta` responde reconhecendo os dois problemas: o lançamento em coreano falha antes do casamento de nome, e "Speech recognition follows the Meta AI interaction language, so switching to English for launch does not meet your need for Korean speech recognition afterward". E acrescenta: "Voice Invocations and Speech are both currently in beta". Os logs do mesmo relato mostram por que o coreano falha: a frase cai em `outOfDomain` e nunca vira `IN:OPEN_RESOURCE`, então o nome registrado nem é comparado.

Consequência registrada como emenda de 04/11 à ADR 14 e adendo ao T6: com o Meta AI em inglês, a pergunta em português vai pela perna HFP; com o Meta AI em português, o Speech deve servir, e o lançamento por nome em pt-BR é o que ninguém testou.

**Outros achados do período:**

- **#224 (27/10):** o Speech "should not be relied on in a production build", e a alternativa indicada pela própria Meta é capturar o microfone por HFP e passar o áudio a um reconhecedor próprio. Publicação na Play Store continua sem caminho.
- **#225 (27/10):** a Meta não confirma o que funciona de um país fora da lista, e lembra que comprar os óculos ou criar projeto no Developer Center não garante acesso em tempo de execução. O Brasil está na lista de países da página de ajuda.
- **#130 (16/10):** no Android, o vídeo e o microfone dos óculos dividem o mesmo enlace Bluetooth (Wi-Fi é só no iOS, ainda na 1.0.1). Em algumas versões do software dos óculos, abrir o microfone HFP encerra a sessão de câmera (#206), com correção prevista. Não afeta a pergunta por voz, mas afeta o caminho visual (T17 e T18) se ele usar HFP ao mesmo tempo.
- **#185 e #221 (26/10 e 29/10):** o Ray-Ban Meta Gen 3 é suportado; a lista de hardware da página de setup é que está desatualizada. Ray-Ban Stories não são compatíveis.
- **#219 (22/10):** `Camera.photo` é **[Experimental]** na 1.0.0.
- **#191 (31/10):** um travamento no botão Connect era do app, que tinha tirado do manifesto o `ACDCRegistrationService` que vem no `mwdat-core`. Vale como armadilha: não podar o manifesto mesclado.
- **#209, notas de configuração do relato de 23/10:** antes de aceitar o convite do canal Beta, o stream de voz recebe `0xd010 BAD_REQUEST` cerca de 60 ms depois de STARTED; depois de renomear no Product listing, o nome antigo persiste até desconectar e registrar o app de novo; e um lançamento falado chega duas vezes, com cerca de 50 ms entre uma e outra (Intent e `LaunchApp`), então o app tem de deduplicar.

**Ainda sem nada:** português, Brasil ou América Latina continuam sem menção no repositório, e ninguém perguntou sobre uso veicular.

---

## Fontes

Discussões: [#193](https://github.com/facebook/meta-wearables-dat-android/discussions/193), [#209](https://github.com/facebook/meta-wearables-dat-android/discussions/209), [#211](https://github.com/facebook/meta-wearables-dat-android/discussions/211), [#186](https://github.com/facebook/meta-wearables-dat-android/discussions/186), [#185](https://github.com/facebook/meta-wearables-dat-android/discussions/185), [#183](https://github.com/facebook/meta-wearables-dat-android/discussions/183), [#190](https://github.com/facebook/meta-wearables-dat-android/discussions/190), [#188](https://github.com/facebook/meta-wearables-dat-android/discussions/188), [#191](https://github.com/facebook/meta-wearables-dat-android/discussions/191), [#212](https://github.com/facebook/meta-wearables-dat-android/discussions/212), [#182](https://github.com/facebook/meta-wearables-dat-android/discussions/182), [#203](https://github.com/facebook/meta-wearables-dat-android/discussions/203), [#130](https://github.com/facebook/meta-wearables-dat-android/discussions/130), [#176](https://github.com/facebook/meta-wearables-dat-android/discussions/176), [#82](https://github.com/facebook/meta-wearables-dat-android/discussions/82), [#171](https://github.com/facebook/meta-wearables-dat-android/discussions/171).

Issues: [#119](https://github.com/facebook/meta-wearables-dat-android/issues/119), [#141](https://github.com/facebook/meta-wearables-dat-android/issues/141), [#159](https://github.com/facebook/meta-wearables-dat-android/issues/159), [#162](https://github.com/facebook/meta-wearables-dat-android/issues/162).

Documentação: [CHANGELOG](https://github.com/facebook/meta-wearables-dat-android/blob/main/CHANGELOG.md), [Speech](https://wearables.developer.meta.com/docs/develop/dat/speech/), [Voice invocations](https://wearables.developer.meta.com/docs/develop/dat/voice-invocations/), [Microphones and speakers](https://wearables.developer.meta.com/docs/develop/dat/microphones-and-speakers/), [Motion](https://wearables.developer.meta.com/docs/develop/dat/motion/), [Inputs](https://wearables.developer.meta.com/docs/develop/dat/inputs/), [integração Android](https://wearables.developer.meta.com/docs/develop/dat/build-integration-android/), [FAQ](https://developers.meta.com/wearables/faq).
