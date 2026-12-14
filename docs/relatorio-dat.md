# Wearables Device Access Toolkit: o que as discussões do repositório realmente dizem

Relatório sobre `facebook/meta-wearables-dat-android`, feito a partir das 95 discussões públicas e de 18 issues do mesmo repositório, com foco em um assistente veicular por voz em Kotlin usando Ray-Ban Meta Wayfarer de segunda geração.

Data da coleta: 16 de setembro de 2026.

---

## Nota de método, antes de tudo

**A coleta pela API do GitHub não foi possível neste ambiente.** O `gh` CLI foi instalado (v2.63.2) e o token funciona para `gh api rate_limit`, mas:

- `gh api graphql` é recusado pelo ambiente em que o levantamento rodou;
- `gh api repos/facebook/meta-wearables-dat-android` retorna HTTP 403 com "GitHub access to this repository is not enabled for this session", e o mesmo 403 acontece com qualquer repositório público (testei com `facebook/react`), ou seja, é restrição do ambiente e não do repositório;
- `curl` direto para `github.com` e para `api.github.com/graphql` também recebe 403.

Portanto **não existe `dados/discussions.json` com JSON bruto de API, e nenhuma consulta GraphQL foi executada**. Caí no plano B que você previu: leitura das páginas web. O que existe em `dados/` é uma extração estruturada a partir do HTML das páginas:

- `dados/discussoes.jsonl`: 95 registros, um por linha, com número, categoria, título, autor, data e as falas classificadas por tipo e papel;
- `dados/issues.jsonl`: 18 issues lidas individualmente;
- `dados/indice-discussoes.json`: índice dos números coletados;
- `dados/coleta-status.md`: o log completo do que foi tentado e falhou.

Três limitações que afetam a leitura do relatório:

1. A discussão #130 foi lida na íntegra, texto bruto da página. As outras 94 foram lidas por extração página a página com instrução de não resumir e de escrever "não consta" quando o campo não existe. Onde a extração ficou ambígua, marquei a confiança no registro correspondente (issues #163 e #129).
2. **A lista de issues fechadas não pôde ser enumerada.** As URLs de listagem com filtro (`?q=is:issue+is:closed`) são bloqueadas por robots.txt para a ferramenta de leitura. O contador do repositório indicava 16 issues abertas e a primeira página listou 12. As issues individuais, inclusive fechadas, foram lidas por URL direta. Então issues são fonte secundária e incompleta, como você já tinha previsto, mas a incompletude é maior do que o ideal.
3. Contagem de votos e contagem exata de comentários não foram coletadas de forma confiável para todas as discussões, então não faço afirmações sobre popularidade relativa.

Sobre papéis: o selo "Collaborator" de `sourabh-nanoti` foi verificado diretamente no texto da página de #130. Os demais selos vêm da extração. `lansinglee` responde com autoridade de quem é da equipe mas sem selo visível, então marco como "provável equipe Meta" e não como mantenedor confirmado.

---

## 1. Panorama

**95 discussões, de 3 de dezembro de 2025 a 15 de setembro de 2026.**

Por categoria:

| Categoria | Discussões |
|---|---|
| Help | 55 |
| Announcements | 14 |
| General | 12 |
| Ideas & Feedback | 11 |
| Show and tell | 2 |
| Polls | 1 |

Ritmo de abertura por mês:

| Mês | Discussões |
|---|---|
| dez/2025 | 19 |
| jan/2026 | 13 |
| fev/2026 | 10 |
| mar/2026 | 5 |
| abr/2026 | 9 |
| mai/2026 | 6 |
| jun/2026 | 10 |
| jul/2026 | 10 |
| ago/2026 | 9 |
| set/2026 | 4 (até o dia 15) |

O pico de dezembro é artificial: 9 daquelas 19 discussões são FAQ semeada pela própria Meta (#1 a #10, todas de `cassiomachado`). Tirando isso, o repositório roda num regime estável de 5 a 13 discussões por mês, quase todas em Help. **A comunidade usa este espaço majoritariamente como canal de suporte, não como fórum de arquitetura.**

**Quem responde pela Meta**, por volume de falas nos meus registros:

| Pessoa | Falas | Papel observado |
|---|---|---|
| OscarFalmer | 23 | Maintainer. Publica todos os anúncios de versão e responde perguntas de roadmap com fórmula padrão de "feature request anotada". |
| cassiomachado | 13 | Equipe. Autor da FAQ inicial (#1 a #10) e dos anúncios 0.3.0 e 0.4.0. Some depois de fevereiro de 2026. |
| sourabh-nanoti | 11 | Collaborator. Suporte técnico de campo: pede logs, sugere contornos. |
| alexsinkmeta | 10 | Collaborator. Diagnóstico profundo, as respostas tecnicamente mais densas do repositório (#176, #92). |
| lansinglee | 6 | Provável equipe, sem selo. Respostas autoritativas sobre o que é ou não suportado, concentradas em dez/2025 e jan/2026. |
| metadavithom | 2 | Collaborator. Duas falas curtas mas importantes (#8 e issue #141). |
| conlewgri | 1 | Collaborator. |

**Cobertura das respostas: 57 das 95 discussões têm alguma fala da Meta, 38 não têm.** Na categoria Help, que é onde a dor está, **25 das 55 discussões não receberam nenhuma resposta da Meta**. Pelo menos 30 discussões não receberam comentário nenhum, de ninguém.

Um dado que muda como você deve ler este repositório: **o terceiro participante mais ativo, `Asgermolgaard`, com 11 falas, não é da Meta.** Ele é um desenvolvedor externo que responde threads alheias com engenharia reversa dos AARs, medições em hardware próprio e declarações de escopo do tipo "isto é Android 0.8.0, hardware sem display, verificado em hardware ou lido do AAR". Em várias das threads mais importantes para o seu TCC (#130, #136, #135, #158, #81), **a resposta técnica mais útil não veio da Meta, veio dele.** Isso é ao mesmo tempo um presente e um risco: é informação de alta qualidade e sem garantia nenhuma.

Sobre issues: 16 abertas segundo o contador, 12 listadas na primeira página. As mais relevantes para o seu caso são #141 (áudio), #159 (FPS com SCO), #162 (atraso de 5 a 15 s na 0.9.0), #150 (link BLE), #140 (campo de visão), #126 (bateria), #155 (codec) e #153 (invocação hands-free).

---

## 2. Capacidades confirmadas

Esta seção só lista o que está afirmado por mantenedor ou por documentação citada por mantenedor. Onde a única fonte é terceiro, digo isso na linha.

### 2.1 Reprodução de áudio nos alto-falantes a partir do app

**Não existe API do DAT para isso. A confirmação é oficial e repetida.**

- #8, `cassiomachado`, equipe Meta, dez/2025, resposta de FAQ: "Initially, you will have camera access via the toolkit, and you can access the microphone and speakers on the AI glasses via iOS/Android Bluetooth profiles." A mesma frase aparece em #4.
- Issue #141, `metadavithom`, Collaborator: confirma que hoje só há suporte pelas APIs Bluetooth padrão do Android, e diz, textualmente: "We are working on also channeling audio through the SDK in a future release, which is why you saw some exposed types in the past." Ou seja, os tipos de áudio que apareceram na 0.8.0 (`audioCaptureProfile`, `audioCodec`) e **foram removidos na 0.9** eram resíduo desse trabalho em curso.
- #54, desenvolvedor, iOS 0.4.0: não há API de TTS nem de áudio para os óculos; ele integrou Gemini Live por WebSocket para contornar.
- #151, pedido de feature de um desenvolvedor, sem resposta da Meta: pede `Permission.ANNOUNCEMENTS` e `Wearables.postAnnouncement(...)` justamente porque "o único jeito de reproduzir áudio é manter uma sessão aberta".

**Tradução prática:** para o seu assistente falar nos óculos, você usa o stack de áudio do Android (A2DP ou HFP) com os óculos como saída Bluetooth, exatamente como faria com qualquer fone. O DAT não participa disso.

**E há um detalhe que complica:** #82 (`DylanWalch-Immerse`, desenvolvedor, com medição reproduzida no app de amostra) mostra que **o A2DP é explicitamente suspenso durante uma StreamSession do DAT**. Um tom de 440 Hz tocado por `AudioTrack` fica totalmente silencioso enquanto a sessão de câmera está ativa, com log `btif_a2dp_source_enqueue_callback: tx suspended, discarded frame`, e volta a soar assim que `streamSession.close()` é chamado. O mesmo tom **é audível quando o SCO está ativo**. Ou seja: com câmera ligada, a sua única saída de áudio nos óculos é o canal HFP. Isso nunca foi respondido por mantenedor, o autor perguntou explicitamente se a suspensão é intencional e não obteve resposta.

### 2.2 Captura de microfone e qualidade do áudio

- Oficial (#8, #4): microfone acessível pelos perfis Bluetooth do sistema.
- Issue #141, `sourabh-nanoti`, Collaborator: sugere `TYPE_BLE_HEADSET` ou `TYPE_BLUETOOTH_SCO`, e afirma "Audio does not flow from inside the SDK so recording it from the above types should work."
- #20, `sourabh-nanoti`, mar/2026: "0.4.0 does support Video and Audio record" e aponta a documentação sobre microfones e alto-falantes, citando `MediaMuxer` para juntar o áudio. **Essa frase precisa ser lida junto com a issue #141**: o que existe é a possibilidade de gravar o áudio pelo caminho Bluetooth do Android e multiplexar por conta própria, não um stream de áudio entregue pelo SDK.

**Sobre a qualidade, há uma divergência que você precisa resolver empiricamente:**

- #158, `Asgermolgaard`, terceiro sem selo, **mas citando a documentação da própria Meta**: "One channel, beamformed. The only route carrying microphone audio to your app is Bluetooth HFP, and Meta's audio docs are explicit: HFP (Hands-Free Profile) | Bidirectional | 8 kHz mono. In HFP mode, the wearable's microphones use beamforming to isolate the wearer's voice, which significantly reduces the volume of ambient sounds and other speakers." Ele diz também que tipos públicos como `AudioCaptureProfile` com `SPATIAL_CAPTURE` e `AudioCodec.PCM` existiam e foram removidos na 0.9.0. Repete o número de 8 kHz em #136.
- #130, `sourabh-nanoti`, Collaborator: ao sugerir contornos, diz que "A 16 kHz config uses wideband HFP, which reserves more radio than narrowband. If your STT accuracy holds up with narrowband audio (upsampled as needed), that frees some bandwidth." **Isso implica que 16 kHz wideband é alcançável**, e tensiona a tabela de 8 kHz da documentação citada acima.
- #79, desenvolvedor, sem resposta: reclama que a qualidade do HFP é insuficiente para análise semântica, por limitação de banda, priorização da voz do usuário e perda do áudio ambiente.

Nenhum mantenedor deu uma especificação de taxa de amostragem diretamente nas discussões. A leitura mais provável é que a tabela oficial declare 8 kHz e que a menção a wideband seja sobre o que o stack HFP do Android pode negociar. **Para o TCC, trate a taxa efetiva como algo a medir, não a citar, e verifique a tabela na documentação de áudio da Meta antes de usar o número.**

Ponto a favor do seu caso de uso: a priorização da voz do usuário e o beamforming, que #79 trata como defeito, são exatamente o que você quer num carro.

### 2.3 Perfis Bluetooth envolvidos e efeito na qualidade

O quadro que emerge, consolidado de #130 (resposta de `sourabh-nanoti`, Collaborator) e #82:

- No Android, **o vídeo do DAT roda sobre um link de dados Bluetooth**. `sourabh-nanoti` em #130: quando o SCO abre, ele "reserva slots fixos e periódicos no rádio, reduzindo a vazão disponível para o link de vídeo", e quando a banda restante não sustenta o vídeo, os óculos encerram a sessão. Ele chama isso de "radio coexistence budget issue".
- HFP/SCO é o canal do microfone e, durante uma sessão de câmera, também o único canal de saída audível (#82).
- A2DP fica suspenso durante a StreamSession (#82).
- **Wi-Fi como transporte de vídeo não existe no Android.** O anúncio da 0.8 (#127, `OscarFalmer`) diz "Novo suporte para Wifi Video Streaming com qualidade de vídeo consistente em alta resolução" **sem separar plataforma**. Mas a issue #138 pergunta exatamente como habilitar isso no Android, e a resposta atribuída a `sourabh-nanoti` e citada textualmente em #130 é: "Wifi Transport for streaming is not available for Android in 0.8. (iOS it is there though)". `Asgermolgaard` acrescenta que o changelog Android da 0.9 não adiciona nenhum. **Sinalizo com clareza: tenho essa frase por citação indireta feita em #130, porque a extração da issue #138 não trouxe os comentários. Se for citar no TCC, abra a #138 e confirme diretamente.**

### 2.4 Uso simultâneo de microfone e alto-falante, ou seja, full duplex

**Nenhum mantenedor da Meta respondeu sobre isso em nenhuma discussão.**

A discussão #96, "Full-duplex voice + wake-word access on Ray-Ban Meta", de `Asgermolgaard`, pergunta explicitamente sobre barge-in full duplex com latência em torno de 200 ms, sobre acessar o microfone durante o TTS em modo HFP, e sobre existência de AEC em hardware ou firmware. **A única resposta veio de outro desenvolvedor** (`michaelgaultjr`), dizendo que o SDK não expõe APIs de áudio, que o HFP permite comunicação bidirecional com TTS, que não há APIs para frases customizadas nem handoff, e que há beamforming mas sem acesso a streams brutos. Isso é especulação de terceiro, não posição da Meta.

O que se sabe empiricamente, de #130:

- Em alguns aparelhos, microfone HFP e câmera coexistem por minutos sem problema. `Asgermolgaard` mediu Galaxy A25 (SM-A256B, Exynos 1280), DAT 0.8.0, MEDIUM 504x896 armado a 24 fps com o microfone dos óculos capturando o tempo todo, **cerca de 5,5 minutos, zero timeouts**.
- Em outros, qualquer rota SCO aberta mata a sessão. `stonedjewog` mediu Redmi 10 (MediaTek), mesmo SDK, mesmos óculos, mesmo Android 13, mesma ordenação: a sessão morre em **~200 ms depois de `addStream`**, normalmente antes de chegar a STREAMING, com `NO_ELIGIBLE_DEVICE` no retry. Frase dele: "you cannot listen and see at the same time".
- Os dois contornos propostos na mesma thread são **opostos entre si**: `ron-lbb` e `Asgermolgaard` dizem para fixar a rota uma vez (`setCommunicationDevice()` mais `MODE_IN_COMMUNICATION` pinados pela sessão inteira, sem `startBluetoothSco()`); `stonedjewog` diz que no aparelho dele o que funciona é o contrário, derrubar o SCO de forma síncrona antes de cada `createSession` e cada `addStream`, com espera de assentamento. Ele inclusive corrige publicamente um resumo que juntou os dois relatos como se fossem o mesmo achado.

`be-xr` pediu, em agosto de 2026, que a Meta declarasse quais aparelhos foram validados para áudio e câmera simultâneos. **Sem resposta.**

**Conclusão honesta para o TCC: full duplex com câmera ligada não é uma capacidade confirmada, é um comportamento dependente de aparelho, sem contrato nem documentação.** Full duplex sem câmera, isto é, só HFP, é comportamento do Android e dos óculos como headset, e não depende do DAT.

### 2.5 Acesso a câmera, fotos e vídeo

Confirmado:

- Streaming de vídeo em tempo real é a função central do toolkit, sobre Bluetooth no Android.
- Captura de foto durante o streaming existe. **Foto em resolução plena não existe.** #168, `OscarFalmer`, Maintainer: "full resolution photo capture is not available via the Device Access Toolkit, only frame capture during the video steraming". #63, mesmo mantenedor: "extrair frames do stream de vídeo é a única forma".
- Resoluções citadas: HIGH 720x1280 (anúncio da 0.5, #66), MEDIUM 504x896 (#130, #140).
- Campo de visão do stream é bem menor que o da captura nativa. Issue #140, medido por desenvolvedor em Gen 2: DAT HIGH 52,7 graus horizontais, DAT MEDIUM 54,1 graus, captura nativa 1552x2080 com cerca de 87,7 graus. Sem resposta da Meta.
- Codec: issue #155, desenvolvedor: o stream é **H.265/HEVC** com VPS/SPS/PPS inline no primeiro keyframe, em Annex-B, e isso não está documentado. Sem resposta da Meta.
- Gravação local nos óculos com download posterior **não é suportada**. #103, `alexsinkmeta`, Collaborator: o fluxo de gravar primeiro e transferir depois não é suportado, o SDK foi feito para entrega de frames em tempo real por Bluetooth, e o Meta AI usa um sistema interno diferente, não exposto. #79 pede o mesmo e não recebe resposta.
- Background e tela bloqueada: há guia oficial, #89, `OscarFalmer`, com `BackgroundStreamingGuide.md` para Android e iOS.

### 2.6 Suporte ao Ray-Ban Wayfarer de segunda geração

Suportado, e isso é consistente em todo o repositório. Gen 2 aparece como hardware de trabalho em #92, #105, #130, #156, #176 e em várias issues. `sourabh-nanoti` em #105 confirma desenvolvimento com DAT em Gen 2. `GBazzoni` em #130 cita a FAQ da própria Meta dizendo que o acesso à câmera é suportado em Ray-Ban Meta Gen 1 e Gen 2 sem display.

Duas ressalvas que importam para você:

1. O hardware sem display é justamente onde a 0.8 introduziu a regressão do DAM (ver seção 4), e a 0.9 removeu o contorno.
2. Os óculos **desabilitam a câmera quando não estão no rosto**. `Asgermolgaard` em #81 e `stonedjewog` em #130: com os óculos na mesa, tudo reporta saudável e `createSession` falha com `NO_ELIGIBLE_DEVICE`; no rosto, o mesmo código funciona. Um par dobrado transmite frames verdes sólidos com a sessão dizendo STREAMING. Isso não está documentado e vai custar horas de depuração a quem testar na bancada.

---

## 3. Limitações e bloqueios

Ordenado por relevância para o seu projeto. Fonte entre parênteses.

**Sem palavra de ativação, própria ou de terceiro.**
- #69, `sourabh-nanoti`, Collaborator: "Wake word is currently not supported via the SDK. Please lookout for next releases of the SDK to get more information. Check out picovoice."
- #85, `OscarFalmer`: não é possível personalizar "Hey Meta".
- #87, `OscarFalmer`: "Meta AI based invocations are not available via the Device Access Toolkit but that's a feature request we note for future features considerations".
- Issue #153, `alexsinkmeta`: "The released SDK surface does not expose a public API for third-party apps to bootstrap an un-started DeviceSession directly."
- Na enquete #118, com poucos votos mas direção clara, 75% escolheram "acordar ou lançar um app por comando de voz da Meta AI" como a capacidade futura mais valiosa.

**A sessão precisa ser iniciada pelo telefone.** #8, `metadavithom`: a sessão precisa ser iniciada pelo telefone, mas depois o telefone pode ser guardado. Isso é de dezembro de 2025 e continua valendo em setembro de 2026, conforme a issue #153.

**Apps de terceiros não rodam nos óculos.** #20, `lansinglee`: "all third party apps are required to run on a paired mobile device".

**Sem acesso a gestos e ao botão físico.**
- #52, `sourabh-nanoti`: "Currently the SDK does not expose the tab/swipes/press functionality."
- #26 e #21, `lansinglee`: o botão de captura não é suportado; o que existe é toque único para pausar e retomar a sessão de streaming e toque longo para parar.
- #135, `Asgermolgaard`, terceiro: "No gesture API, in any version"; o único observável é a transição de `StreamState` entre PAUSED e STREAMING.
- Issue #142, pedindo `Wearables.captouchEvents(...)`, foi fechada.

**Sem IMU, giroscópio ou acelerômetro.** #90, `OscarFalmer`: "IMU sensors data are not available via the Device Access Toolkit but that's a feature request we note for future features considerations :)". Cinco desenvolvedores somaram casos de uso na mesma thread.

**Sem telemetria de bateria dos óculos.** Issue #126: `DeviceState` só traz `thermalLevel`. Sem resposta.

**Sem publicação de apps.** #1, `cassiomachado`, dez/2025: a publicação ainda não está disponível, use release channels para convidar testadores. #91, `OscarFalmer`, abr/2026: as descobertas sobre preferência de usuários virão "quando a publicação for habilitada mais tarde naquele ano". Em setembro de 2026 a issue #163 ainda descreve confusão entre app publicado em beta interno e o bucket de Developer Mode. O produto inteiro segue em **Developer Preview** (#167, anúncio de agosto de 2026).

**Restrição geográfica, e este é o bloqueio mais concreto para você.**
- #3, `cassiomachado`, FAQ oficial: "While developers everywhere will be able to download the SDK, only those in AI glasses supported countries will have access to the full capabilities of the toolkit, including the Wearables Developers Center."
- #173, `alexsinkmeta`, set/2026: desenvolvedores de qualquer lugar podem baixar o SDK, mas só quem está em países suportados tem as capacidades completas, e diz que isso é dirigido pelo funcionamento do app Meta AI para o usuário.
- #145 é o caso mais duro: `SalomonHenao` comprou os óculos na Meta Labs de Nova York, instalou o SDK lá, e ao sair temporariamente dos EUA **o DAT SDK foi desabilitado**, com o handshake falhando na hora. A resposta de `OscarFalmer`, 41 dias depois, foi perguntar em que país ele está e se é um país onde os óculos são vendidos.
- #41: no Paquistão, o desenvolvedor não consegue nem ativar o Developer Mode.
- #105 e #109: Coreia do Sul. `sourabh-nanoti` respondeu que os óculos foram lançados lá e que dá para desenvolver.
- **Ninguém no repositório menciona Brasil ou América Latina, em nenhuma discussão.**

**Limites de sessão.** Não há, em nenhuma discussão, uma declaração de mantenedor sobre duração máxima de sessão. O que existe:
- #152 cita a documentação: o display escurece após 20 s de inatividade e dorme aos 25 s, e o sono não encerra a sessão. A discussão pergunta se o app pode acordar o display e qual a latência disso. **Sem resposta.**
- #139 pede política térmica: limiares de `ThermalLevel` (NONE, LIGHT, MODERATE, SEVERE, CRITICAL, EMERGENCY, SHUTDOWN), tempo de resfriamento, critérios para parar o stream e mapeamento de quais `StreamError` são terminais. O autor marcou `@OscarFalmer` dez dias depois cobrando. **Sem resposta até a coleta.**
- Empiricamente, `stonedjewog` em #130 mantém o stream aquecido por 60 s após uma resposta e a sessão ociosa por até 10 minutos antes de liberar, o que indica que sessões longas são possíveis no hardware dele.

---

## 4. Problemas recorrentes

Ordenados por número de discussões e issues em que aparecem.

### 4.1 Sessão não inicia ou morre: NO_ELIGIBLE_DEVICE, SESSION_ENDED_BY_DEVICE, link DISCONNECTED

**Aparece em pelo menos 13 lugares:** #92, #81, #164, #156, #160, #130, #176, #125, e issues #115, #137, #144, #150, #94.

É o problema dominante do repositório e a queixa transversal é que **o enum de erro não distingue causas**. `stonedjewog` em #130: `SESSION_ENDED_BY_DEVICE` e `NO_ELIGIBLE_DEVICE` são a mesma frase para um par dobrado, uma permissão de manifesto faltando, uma rota de áudio concorrente, um bond duplicado e uma falha real de plataforma.

Contornos que funcionaram, com fonte:

| Contorno | Fonte |
|---|---|
| Declarar e conceder `BLUETOOTH_SCAN`, não só `BLUETOOTH_CONNECT`. Sem ele a detecção falha em silêncio e tudo o mais reporta saudável. | `stonedjewog` em #130, atribuindo a um engenheiro da Meta na issue #144. **Confirmação indireta**, a extração da #144 não trouxe os comentários. |
| Conceder `BLUETOOTH_CONNECT` **antes** de `Wearables.initialize()`. `alexsinkmeta` reconhece que o guia de início e o sample CameraAccess são inconsistentes nesse ponto. | #92, `alexsinkmeta`, Collaborator |
| Respeitar a ordem assíncrona: `initialize()` depois dos grants; `startRegistration()` é fire-and-forget, esperar `RegistrationState.REGISTERED`; esperar `activeDeviceFlow()` resolver com timeout de 10.000 ms; `session.start()` assíncrono com timeout de 15.000 ms; liberar `camera.close()` e `session.stop()` antes de retry. | #176, `alexsinkmeta`, Collaborator. É o roteiro mais completo do repositório. |
| Usar os óculos no rosto durante o teste. | `stonedjewog` em #130, `Asgermolgaard` em #81 |
| Nenhuma rota SCO aberta no momento de `createSession` e `addStream`, em aparelhos sensíveis. | #130 |
| Remover os elementos Meta DAT do `AndroidManifest.xml` em builds de debug ou sideload, que forçam caminho de atestação incompatível. | `Asgermolgaard` em #81, terceiro |
| Adicionar `androidx.lifecycle:lifecycle-service` e `lifecycle-runtime-ktx`. | #42, resolvido pelo próprio autor |
| Em Flutter, `MainActivity` estendendo `FlutterFragmentActivity` e não `FlutterActivity`. | issue #129 |
| Delay de cerca de 2 s entre descoberta e `session.start()`. Veio do lado iOS e **não resolve na 0.9.0 Android**, conforme `GBazzoni` em #130. | #130 |

Um subconjunto é **provisionamento no servidor**, fora do alcance do desenvolvedor: `registeredSNApps: []` persistente, sem ação de Install nos óculos (issues #137, #115, #144). Em #148 `sourabh-nanoti` confirmou "a temporary glitch in our systems" e o problema sumiu sozinho. Isso significa que parte dos bugs que você pode enfrentar não tem correção do seu lado.

### 4.2 Vídeo degrada quando o áudio Bluetooth está ativo

**Aparece em 6 lugares:** #130, #136, #82, #44, e issues #159, #162.

É o problema mais importante para o seu projeto e está detalhado na seção 5, com números. Os contornos propostos se contradizem entre si e dependem do aparelho, conforme a seção 2.4.

Uma trava relacionada, da 0.8: `Asgermolgaard` em #130 documenta que o DAM roda uma sonda de prontidão do DWA após STARTED e, em Ray-Ban Meta sem display, ela falha com `SERVICE_NOT_FOUND` 0xc001 num laço de retry de cerca de 1,5 s, e o dispositivo mata a sessão cerca de 10 s depois de STARTED. O contorno é a flag de manifesto `com.meta.wearable.mwdat.DAM_ENABLED=false`, cujo default mudou na 0.8 (ausente significava false na 0.7, passou a significar true na 0.8). **Na 0.9 essa chave é ignorada e o App Model é sempre habilitado**, então o contorno deixou de existir. `be-xr` perguntou em agosto se a sonda ainda mata a sessão na 0.9 em hardware sem display e ninguém respondeu. `GBazzoni`, na mesma thread, testou `DAM_ENABLED=false` na 0.9.0 e o comportamento não mudou, o que é consistente com a chave estar mesmo sendo ignorada.

### 4.3 Falhas de instalação, token e entitlement

**#148, #31, #34, #46, #59, #55, e issues #137, #115, #144, #86.** Sintomas: `TOKEN_NOT_CONFIGURED`, `Attestation failed`, app não encontrado em entitlements, impossibilidade de criar conta no Developer Center, permissão concedida que não propaga. Alguns resolvidos por correção no lado da Meta (#148), outros por configuração local, outros nunca respondidos.

Contorno útil e de baixo custo, de #59 e de #176: em Developer Mode, `APPLICATION_ID` e `CLIENT_TOKEN` podem ser `0` e os logs de "misconfigured" são benignos, conforme `alexsinkmeta`.

### 4.4 Avisos falados "Experience started" e "Experience stopped"

**#37, #35.** `OscarFalmer` em fev/2026: "there is no way to change it for now". **Parcialmente superado** pelo anúncio #77, de março de 2026, que diz que a 0.5 removeu a maioria dos avisos falados, deixando sons distintos e LED. Para um assistente veicular isso importa: som na largada de cada sessão é ruído dentro do carro.

### 4.5 Integração com frameworks multiplataforma

**#25 (classes `com.facebook.*` duplicadas no Expo/React Native, com o AAR embutindo Fresco e fbjni), #129 (Flutter), #125 (Flutter), #57 (plugin Flutter de terceiro).** Não afeta você, que vai nativo em Kotlin, e isso é um argumento a favor da sua escolha.

### 4.6 Mock Device Kit

**#22 e issue #154.** O vídeo do mock precisa ser HEVC (H.265); o sample `plant.mp4` (540x960 HEVC 30 fps com áudio AAC) é a referência. Na issue #154 o stream do mock nunca sai de STOPPED na 0.8.0, mas o próprio autor depois diz, em #130, que aquele relato estava errado por instrumentação, porque ele amostrava o `StateFlow` depois do fato e um `StateFlow` conflatado replica só o último valor.

---

## 5. Latência e desempenho

Todos os números citados no repositório, com autor e condição. **Nenhum destes é medição da Meta; todos vêm de desenvolvedores.**

### Latência e taxa de quadros do vídeo com e sem áudio

| Valor | Quem | Condição | Fonte |
|---|---|---|---|
| Menos de 1 s de latência, 24 fps | `DylanWalch-Immerse` | Sem SCO, Ray-Ban Meta Gen 2, DAT 0.5.0, Galaxy A15 5G, Android 14 | #82 |
| Mais de 5 s de latência; presentation timestamps mais de 5 s atrás do relógio | mesmo | Com SCO ativado antes da sessão, mesmo hardware | #82 |
| 7 a 8 fps com picos de 4,7 s | mesmo | Com SCO, medido no app de amostra | #82 |
| Pausa de 3 a 4 s sem frames, seguida de rajada a 60 a 86 fps | mesmo | Com SCO, o decodificador despejando o buffer | #82 |
| 15 a 17 fps | `Simone-Alghisi` | Só vídeo DAT, 0.8.0, Ray-Ban Meta, Galaxy S23+, qualidade LOW | issue #159 |
| 15 a 17 fps | mesmo | Com `MODE_IN_COMMUNICATION` ativo | issue #159 |
| 3 a 8 fps | mesmo | Com `setCommunicationDevice()` ativo | issue #159 |
| 1 a 3 fps | mesmo | Com o microfone Ray-Ban capturando | issue #159 |
| Volta a 15 a 17 fps | mesmo | Após `clearCommunicationDevice()` | issue #159 |
| 24 fps caindo para 1 a 3 fps | `QuentinGrange` | Sempre que qualquer encoder de vídeo ou áudio está ativo no aparelho. H264 por hardware: 0,5 a 3 fps; por software: 1 a 3 fps | #44 |
| Cai para 1 a 2 fps com `GattReader2 connect: timed out after 2000ms` | `ravivaghelapsspl-coder` | HFP concorrente, DAT 0.8.0 | #136 |
| 5 a 15 s atrás do ao vivo, com rebaixamento automático de 504x896 para 360x640 | `bennnjamin` | DAT 0.9.0, Galaxy S25, firmware 127.0.0.150.436, `StreamConfiguration(MEDIUM, 30)`. Log repetido: `Heartbeat timeout (5000ms) - DWA unavailable` | issue #162 |
| Cerca de 30 fps por 24 s | mesmo | Depois de forçar a parada do app Meta AI, até o sistema reabri-lo | issue #162 |
| HIGH rebaixado para MEDIUM depois de cerca de 30 s | `ron-lbb` | ABR interno da 0.8 (`FrameRateAdaptiveVideoConfigHandler`), tanto em Bluetooth quanto em Wi-Fi, sem API pública para travar | #130 |
| 5,5 minutos estáveis, MEDIUM 504x896 a 24 fps, com microfone dos óculos capturando o tempo todo, zero timeouts | `Asgermolgaard` | Galaxy A25 (SM-A256B, Exynos 1280), DAT 0.8.0 | #130 |
| Sessão morre em cerca de 200 ms após `addStream` | `stonedjewog` | Redmi 10 (MediaTek), DAT 0.8.0, Android 13, qualquer rota SCO aberta | #130 |

### Tempos de arranque e de falha

| Valor | Quem | Condição | Fonte |
|---|---|---|---|
| 73 a 105 ms após STARTING até o erro | `GBazzoni` | SDK 0.9.0, Galaxy S21, Gen 2 sem display, firmware 128.0.0.203.324. Consistente em cold boots e reinstalações de firmware | #130 |
| Cerca de 40 a 200 ms | mesmo | Faixa mais ampla do primeiro relato | #130 |
| Cerca de 100 ms | `danbones33` | `session.start()` falhando com firmware V127, SDK 0.9.0, sample sem modificação | #160 |
| Cerca de 10 s após STARTED até a sessão ser morta | `Asgermolgaard` | Sonda DWA do DAM na 0.8 em hardware sem display, com laço de retry de cerca de 1,5 s | #130 |
| 1,86 s até STREAMING, e zero frames em 20 s | `jbw900509-crypto` | Ray-Ban Display, firmware 128.0.0.172.321, DAT 0.9.0.26.0 | #171 |
| Cerca de 14 s no primeiro arm, capturas seguintes abaixo de 1 s | `Asgermolgaard` | **iOS**, DAT 0.9, Ray-Ban Meta sem display | #130 |
| 0,96 s para a câmera responder | `stonedjewog` | Pergunta de acompanhamento 60 s depois, em stream já aberto, stream mantido aquecido por 60 s e sessão ociosa por até 10 min | #130 |
| Cerca de 200 ms para a conexão GATT completar | `vikramjat` | Quando os óculos anunciam, após alternar o Bluetooth. O SDK usa timeout de 2 s e os óculos não anunciam enquanto mantêm o link BLE com o Meta AI | issue #150 |
| Timeouts recomendados: 10.000 ms para resolver o device, 15.000 ms para `session.start()` | `alexsinkmeta`, Collaborator | Roteiro de integração | #176 |
| Display escurece aos 20 s e dorme aos 25 s | documentação, citada por `harriskevint-hue` | Pergunta sobre latência de acordar ficou sem resposta | #152 |

### Bateria

**Ninguém citou um único número de consumo de bateria, autonomia em minutos ou percentual por hora, em nenhuma das 95 discussões ou 18 issues lidas.** Existem apenas menções qualitativas:

- #63, `aditya-sapienrobotics`: "a abordagem de streaming contínuo tem impacto notável na autonomia de bateria", e captura de imagem estática "aumentaria significativamente a autonomia" num turno de trabalho.
- #151, `dennisgr7`: manter uma sessão aberta só para reproduzir áudio "consome bateria e recursos térmicos".
- Issue #153, `Asgermolgaard`: wake phrases contínuas funcionam hoje, mas com o custo de bateria que a proposta queria evitar.
- Issue #126 pede telemetria de bateria e não foi respondida, o que significa que **nem dá para medir isso pelo SDK**.

**Isto é uma lacuna dura para o seu TCC: qualquer número de autonomia que você precisar, terá que medir você mesmo, e não pela API.**

---

## 6. Sinais de roadmap

Separando por grau de compromisso, do mais forte para o mais fraco.

### Compromisso declarado, sem prazo

**Áudio pelo SDK.** Issue #141, `metadavithom`, Collaborator, textualmente: "We are working on also channeling audio through the SDK in a future release, which is why you saw some exposed types in the past." Esta é a declaração mais forte e mais relevante para você em todo o material, e ela explica de quebra por que os tipos `audioCaptureProfile` e `audioCodec` apareceram na 0.8.0 e sumiram na 0.9: eram superfície inacabada, recolhida. **Sem data, sem versão alvo.** Para o seu cronograma de TCC, trate como algo que não vai existir a tempo.

**Integração com Meta AI.** #8, `metadavithom`, dez/2025: a integração com Meta AI está planejada para o futuro. Nove meses depois, em setembro de 2026, continua não existindo (issue #153).

**Publicação de apps.** #91, `OscarFalmer`, abr/2026: as descobertas sobre preferência virão "quando a publicação for habilitada mais tarde naquele ano". É o único sinal com janela temporal, ainda que vaga, e até 15 de setembro de 2026 não se concretizou.

### Possibilidade registrada, fórmula padrão de baixo compromisso

`OscarFalmer` usa uma fórmula quase idêntica em várias threads, e ela deve ser lida como registro de pedido, não como plano:

- IMU (#90): "that's a feature request we note for future features considerations :)"
- Invocação por voz (#87): exatamente a mesma frase.
- Foto em resolução plena (#168): "thanks for sharing this feature request. Can you also please share more about your usecase?"
- Remover avisos falados (#37): "we'll take that feedback as a feature request to be considered for future updates".
- Prazo para captura de imagem e download de mídia (#63): diz que é muito solicitada mas que **não pode compartilhar roadmap**.
- Fluxo não tempo real (#103), `alexsinkmeta`: não é suportado, reconhecido como pedido valioso para consideração futura.
- Wake word (#69), `sourabh-nanoti`: "Please lookout for next releases of the SDK to get more information." Mais de seis meses depois, não saiu.

### Promessas que foram cumpridas, como calibração

Vale registrar que a Meta entrega parte do que promete, o que ajuda a calibrar o ceticismo:

- Suporte ao Meta Ray-Ban Display: prometido em #10 e #4 (dez/2025, "not yet, but it will be supported in future"), entregue na 0.4.0 (#51, fev/2026) e ampliado com a capacidade de Display na 0.7 (#95, mai/2026).
- Oakley Meta Vanguard: prometido em #46 (jan/2026, "will be added soon"), entregue na 0.5 (#66, mar/2026).
- Documentação para agentes de IA: pedida em #18 (dez/2025), entregue com `llms.txt` (#60, fev/2026), confirmada por `alexsinkmeta` em abr/2026.
- Saída do GitHub Packages para o Maven Central (#180, set/2026), resolvendo o atrito de PAT que aparecia em #34.

O padrão: **hardware e infraestrutura saem; capacidades novas de sensor e de interação não saem.** Áudio, IMU, gestos, wake word e invocação por voz seguem todos na fila desde o começo.

### Um desalinhamento entre anúncio e realidade que você deve citar com cuidado

O anúncio da 0.8 (#127, `OscarFalmer`, jun/2026) lista "Novo suporte para Wifi Video Streaming com qualidade de vídeo consistente em alta resolução" **sem qualificar plataforma**. A realidade reportada é que **no Android isso não existe na 0.8 nem na 0.9**, conforme a frase de `sourabh-nanoti` na issue #138 citada em #130 e a leitura do changelog feita por `Asgermolgaard`. Isso levou pelo menos duas pessoas (`ron-lbb` em #130, `MartijnZ` em #143) a planejar migração por causa de um recurso que não estava disponível na plataforma delas. Se você for escrever sobre transporte de vídeo no TCC, **este é o exemplo mais claro de por que não se deve citar material de divulgação da Meta sem checar nas discussões**.

---

## 7. O que isso significa para o seu projeto

### 7.1 A decisão de arquitetura que vem antes de todas as outras

**O DAT não transporta áudio. Nem de entrada, nem de saída.** Isso está confirmado por fonte oficial em #8, #4 e na issue #141. Consequência direta para um assistente veicular por voz:

- Se o seu assistente for **só voz**, sem câmera, **você não precisa do DAT.** Os Ray-Ban Meta Gen 2 são um headset Bluetooth: `AudioRecord` com `setCommunicationDevice(TYPE_BLUETOOTH_SCO)` para capturar, `AudioTrack` ou o TTS do Android para reproduzir, e o seu servidor no meio. Você evita registro, entitlements, Developer Preview, restrição geográfica e toda a classe de bugs da seção 4.1. Também perde o argumento de novidade de usar o toolkit, e é bom você decidir conscientemente se o TCC é sobre o toolkit ou sobre o assistente.
- Se o seu assistente precisar de **contexto visual**, você entra no conflito de coexistência de rádio documentado em #130, #82 e na issue #159, e o resultado depende do aparelho. Neste caso, o toolkit é obrigatório e o risco sobe muito.

Minha leitura: **para um assistente veicular, o vídeo agrega pouco e custa muito.** Dentro do carro, o campo de visão de 53 graus (issue #140) e o rebaixamento automático de qualidade tornam o stream pouco útil, enquanto a sessão de câmera é justamente o que suspende o A2DP (#82), derruba o FPS e mata sessões em aparelhos MediaTek. Se você quiser manter o componente visual, considere usá-lo **episodicamente**, abrindo e fechando a sessão de câmera, mas note o alerta de `Asgermolgaard` em #130: nunca feche e reabra um stream no mesmo processo, porque `removeStream()` colapsa o canal de mídia e a recuperação na prática exige reiniciar o app.

### 7.2 O trade-off central do seu projeto, explicitado

Você quer um assistente acionado por voz. O DAT não oferece wake word (#69, #85, #87, issue #153). As opções são:

1. **Wake word rodando no telefone** com o microfone HFP dos óculos aberto continuamente. Funciona, mas mantém o SCO aberto o tempo todo, que é exatamente a condição que mata sessões de câmera em alguns aparelhos (#130) e derruba o FPS em todos (issue #159). E tem custo de bateria que ninguém quantificou (seção 5).
2. **Acionamento pelo toque no aro dos óculos**, que não é exposto como API. O único observável é a transição de `StreamState` entre PAUSED e STREAMING numa sessão já ativa (#135, `Asgermolgaard`; #21 e #26, `lansinglee`), o que exige que a sessão já esteja aberta e portanto não resolve o arranque.
3. **Acionamento pelo telefone**, o que contraria a premissa hands-free num carro e é a crítica que `jofiisi` fez já em #8, em dezembro de 2025, sem que nada tenha mudado desde então.

**Essa tensão é material de discussão do seu TCC, não um detalhe de implementação.** Ela é estrutural na plataforma, está documentada e é reconhecida indiretamente pela própria Meta na issue #153.

### 7.3 Full duplex e barge-in

A pergunta exata do seu caso, com barge-in a cerca de 200 ms, foi feita em #96 e **nenhum mantenedor respondeu**. A única resposta veio de terceiro. Não há confirmação de AEC em hardware ou firmware. Se o seu assistente precisar interromper a própria fala quando o motorista falar por cima, você vai implementar AEC por software no telefone ou no servidor, sem garantia de que o firmware não está aplicando processamento próprio que atrapalhe.

### 7.4 Riscos que você deveria assumir por escrito no TCC

1. **Plataforma em Developer Preview, com quebras entre versões menores.** Na 0.8 o default de `DAM_ENABLED` inverteu e passou a matar sessões em hardware sem display; na 0.9 a chave de contorno foi removida; na 0.9 os tipos de áudio da 0.8 sumiram; a 0.9 introduziu rebaixamento automático de resolução (issue #162); firmware v128 quebrou o stream nos Display Glasses (#171, confirmado por `alexsinkmeta` como bug de firmware em resolução). Escreva o TCC fixando a versão exata do SDK, do firmware dos óculos, do app Meta AI e do aparelho, porque **nenhum resultado seu será reproduzível sem isso.**
2. **Dependência de aparelho.** A mesma configuração produz 5,5 minutos estáveis num Exynos e 200 ms num MediaTek (#130). Qualquer afirmação de desempenho no seu TCC precisa estar amarrada ao aparelho de teste, e vale citar a hipótese de `be-xr` e `stonedjewog` de que o escalonamento do controlador Bluetooth do telefone é a variável dominante.
3. **Restrição geográfica não resolvida para o Brasil.** #3 e #173 dizem que só países suportados têm as capacidades completas, e #145 mostra o SDK sendo desabilitado ao sair do país de compra. **Ninguém no repositório fala do Brasil.** Este é o risco que pode inviabilizar a parte prática do TCC e é o primeiro que eu verificaria, antes de escrever uma linha de código.
4. **Diagnóstico pobre.** Os enums de erro não distinguem causas, e três times diferentes gastaram dias eliminando hipóteses com `adb` em #130. Planeje instrumentação desde o início: observe `session.errors` e não só `session.state`, anexe o coletor antes de `start()` e carimbe cada transição com `elapsedRealtime`, conforme o que `stonedjewog` aprendeu depois de publicar um relato errado.
5. **Suporte assimétrico.** 25 das 55 discussões de Help não têm resposta da Meta. Se você travar num bug de plataforma, o caminho realista é contornar, não esperar.

### 7.5 O que precisa ser validado empiricamente, porque ninguém respondeu

Em ordem do que eu testaria primeiro:

1. **O DAT funciona no Brasil com uma conta brasileira?** Developer Mode aparece no app Meta AI? Se não, todo o resto é irrelevante.
2. **Taxa de amostragem e qualidade reais do microfone HFP dos óculos**, gravando e analisando o espectro. O repositório diz 8 kHz (terceiro) e sugere 16 kHz (Meta). Meça.
3. **Latência ponta a ponta do seu pipeline de voz**: fala do motorista até resposta audível, com o servidor no meio. **Não existe um único número sobre isso no repositório**, todos os números de latência são de vídeo.
4. **Comportamento do áudio dentro do carro em movimento**, com ruído de estrada e janela, que é o cenário que ninguém no repositório testou.
5. **Estabilidade do SCO em sessão longa**, de 30 a 60 minutos, que é a duração de um trajeto real. O máximo reportado no repositório é 5,5 minutos.
6. **Se é possível reproduzir áudio em A2DP com qualidade enquanto captura pelo mic**, ou se o Android força tudo para o canal HFP. Se forçar, a voz do seu assistente será de qualidade telefônica.
7. **Consumo de bateria dos óculos** numa sessão de voz contínua, cronometrado por fora, já que o SDK não expõe telemetria (issue #126).
8. **Se o microfone dos óculos é acessível sem nenhuma sessão DAT aberta.** Isso está fortemente implícito em toda a documentação, mas nenhum mantenedor afirmou diretamente, e é a base da arquitetura descrita em 7.1.

---

## 8. Lacunas: o que ninguém perguntou ou o que ficou sem resposta

Perguntas relevantes para o seu caso que estão em aberto no repositório. As primeiras já foram feitas e ignoradas, as últimas nunca foram feitas por ninguém e são candidatas naturais a discussões que você mesmo pode abrir.

**Feitas e sem resposta de mantenedor:**

1. **Full duplex e barge-in são suportados? Há AEC em hardware ou firmware?** (#96, de maio de 2026, sem resposta da Meta até setembro).
2. **Por que o A2DP é suspenso durante a StreamSession, e isso é intencional? Existe configuração de coexistência?** (#82, sem resposta).
3. **Qual a latência de vídeo esperada em hardware intermediário?** (#82, sem resposta).
4. **Quais aparelhos foram validados para uso simultâneo de áudio e câmera?** (`be-xr` em #130, ago/2026, sem resposta). Esta é a pergunta mais valiosa do repositório inteiro para quem faz assistente de voz com câmera.
5. **Na 0.9, a sonda de prontidão do DWA ainda falha e mata a sessão em hardware sem display, agora que a flag de manifesto é ignorada?** (`be-xr` em #130, sem resposta).
6. **Qual a política térmica recomendada e quais `StreamError` são terminais versus recuperáveis?** (#139, com cobrança direta a `OscarFalmer`, sem resposta).
7. **O app pode acordar o display, e qual a latência entre acordar e renderizar?** (#152, sem resposta). Relevante se você for usar Display em vez de Wayfarer.
8. **O SDK entrega um stream de áudio junto com o de vídeo durante a sessão de câmera?** (#32, de janeiro de 2026, sem resposta nenhuma, nem de terceiros).
9. **Existe modo de baixa latência ou API de foto única sem StreamSession?** (#82, sem resposta).
10. **Como travar a qualidade do vídeo e desativar o ABR?** (`ron-lbb` em #130, com `Asgermolgaard` confirmando que não há superfície pública, sem resposta da Meta).
11. **Telemetria de bateria dos óculos** (issue #126, sem resposta).
12. **Campo de visão do stream contra captura nativa** (issue #140, com medições, sem resposta).

**Nunca perguntadas por ninguém, e que valem uma discussão nova:**

13. **Uso veicular.** Não há uma única menção a carro, direção, ruído de estrada, Android Auto ou uso em movimento em nenhuma das 95 discussões. Você seria o primeiro a levantar isso, e é um caso de uso que a Meta provavelmente considera interessante.
14. **Brasil e América Latina.** Nenhuma menção. Uma pergunta objetiva do tipo "o DAT está habilitado para contas e dispositivos no Brasil, e o Developer Mode aparece no app Meta AI por lá?" tem boa chance de resposta, porque perguntas geográficas equivalentes foram respondidas para Coreia do Sul (#105) e Paquistão (#41).
15. **Qual é a taxa de amostragem efetiva do microfone via HFP, narrowband ou wideband, e isso muda por modelo de óculos?** A documentação citada em #158 diz 8 kHz mono, e `sourabh-nanoti` em #130 fala em wideband de 16 kHz. Uma resposta de uma linha resolveria, e ninguém pediu essa resposta.
16. **Existe limite de duração de sessão, ou limite de tempo de rota SCO aberta?** Ninguém perguntou diretamente, e o dado empírico mais longo é de 5,5 minutos.
17. **É possível capturar o microfone dos óculos sem nenhuma sessão DAT aberta, e isso é um caminho suportado?** A resposta parece óbvia pela issue #141, mas seria útil ter afirmação explícita de mantenedor, porque é a base de qualquer assistente só de voz.
18. **Qual perfil de áudio o sistema usa para saída durante uma sessão DAT, e qual a qualidade resultante?** Decorre de #82 mas nunca foi formulado assim.

---

## Apêndice: informações desatualizadas que você encontrará se ler o repositório sem ordem cronológica

Estas afirmações eram verdadeiras quando foram escritas e foram superadas por material mais recente. Se você citar qualquer uma no TCC sem o contexto, vai errar.

| Afirmação | Onde | Superada por |
|---|---|---|
| "O SDK não suporta o display dos óculos no momento" (`sourabh-nanoti`, mar/2026) | #70 | 0.7 trouxe a capacidade de Display (#95, mai/2026) |
| "O SDK ainda não suporta o Meta Ray-Ban Display" (`lansinglee`, dez/2025; `metadavithom`, dez/2025) | #4, #10 | 0.4.0 (#51, fev/2026) |
| "O SDK ainda não suporta Oakley Meta Vanguard" (`lansinglee`, jan/2026) | #46 | 0.5 (#66, mar/2026) |
| Token Maven vem de um PAT do GitHub com `read:packages` (`alexsinkmeta`, abr/2026) | #34 | Migração para o Maven Central, o PAT deixou de ser necessário (#180, set/2026) |
| "Não há como desativar os avisos falados 'Experience Started'" (`OscarFalmer`, fev/2026) | #37 | 0.5 removeu a maioria dos avisos falados (#77, mar/2026) |
| "Na 0.8 o vídeo pode ser movido de Bluetooth para Wi-Fi" (`sourabh-nanoti`, jul/2026) | #130 | "Wifi Transport for streaming is not available for Android in 0.8. (iOS it is there though)", mesmo autor na issue #138, citado em #130 |
| `DAM_ENABLED=false` no manifesto como contorno da regressão da 0.8 | #130 | Na 0.9 a chave é ignorada e o App Model é sempre habilitado (#130, confirmado empiricamente por `GBazzoni`) |
| Tipos `audioCaptureProfile` e `audioCodec` visíveis na 0.8.0 | issue #141 | Removidos na 0.9 (`metadavithom` na issue #141, `Asgermolgaard` em #158) |
| `DeviceSession.addStream()` | vários | Renomeado para `addCamera()` na 0.9 (#157, #92) |

---

## Fontes

Todas as afirmações deste relatório vêm de discussões e issues do repositório `facebook/meta-wearables-dat-android`, lidas em 16 de setembro de 2026 pelas páginas web, conforme a nota de método. Os registros estruturados estão em `dados/discussoes.jsonl` (95 discussões) e `dados/issues.jsonl` (18 issues), com número, URL, autor, data, papel do falante e classificação do tipo de fala.

Discussões mais citadas neste relatório: [#130](https://github.com/facebook/meta-wearables-dat-android/discussions/130), [#96](https://github.com/facebook/meta-wearables-dat-android/discussions/96), [#82](https://github.com/facebook/meta-wearables-dat-android/discussions/82), [#158](https://github.com/facebook/meta-wearables-dat-android/discussions/158), [#136](https://github.com/facebook/meta-wearables-dat-android/discussions/136), [#176](https://github.com/facebook/meta-wearables-dat-android/discussions/176), [#8](https://github.com/facebook/meta-wearables-dat-android/discussions/8), [#151](https://github.com/facebook/meta-wearables-dat-android/discussions/151), [#152](https://github.com/facebook/meta-wearables-dat-android/discussions/152), [#139](https://github.com/facebook/meta-wearables-dat-android/discussions/139), [#145](https://github.com/facebook/meta-wearables-dat-android/discussions/145), [#173](https://github.com/facebook/meta-wearables-dat-android/discussions/173).

Issues mais citadas: [#141](https://github.com/facebook/meta-wearables-dat-android/issues/141), [#159](https://github.com/facebook/meta-wearables-dat-android/issues/159), [#162](https://github.com/facebook/meta-wearables-dat-android/issues/162), [#150](https://github.com/facebook/meta-wearables-dat-android/issues/150), [#153](https://github.com/facebook/meta-wearables-dat-android/issues/153), [#140](https://github.com/facebook/meta-wearables-dat-android/issues/140), [#126](https://github.com/facebook/meta-wearables-dat-android/issues/126), [#155](https://github.com/facebook/meta-wearables-dat-android/issues/155), [#138](https://github.com/facebook/meta-wearables-dat-android/issues/138).
