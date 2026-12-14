# Assistente cognitivo veicular por voz: arquitetura e especificação técnica

Projeto de TCC, Engenharia de Computação, UFRN. Orientador: Prof. Ivanovitch Medeiros Dantas da Silva.

Hardware: Meta Ray-Ban Wayfarer Gen 2. App Android nativo em Kotlin. Processamento em servidor.

Base factual: `relatorio-dat.md` (16/09/2026) e `relatorio-dat-atualizacao-2026-10.md` (15/10/2026), mais a documentação oficial do Device Access Toolkit 1.0. Toda decisão abaixo aponta a fonte que a sustenta, para você poder citar no texto do TCC.

Versão deste documento: 15/10/2026.

---

## 1. Pergunta de pesquisa

O recorte mudou em 16/10/2026. A versão anterior perseguia um assistente veicular com várias fontes de dados, inclusive OBD-II. O trabalho ficou melhor ao subir um nível de abstração.

**A contribuição não é o assistente do carro. É a camada.**

> Óculos inteligentes de consumo podem funcionar como interface de voz reutilizável para aplicações de terceiros em Android, com latência e acurácia compatíveis com uso ao volante?

O assistente do carro deixa de ser o fim e passa a ser o estudo de caso principal, aquele que é medido a sério. Um segundo domínio, bem menor, existe para provar que a camada é camada.

Quatro perguntas derivadas, todas mensuráveis:

- **Q1.** O gatilho hands-free funciona para um usuário brasileiro, e em qual idioma de comando?
- **Q2.** Qual camada de reconhecimento de fala atende o português com menor latência percebida: o ASR embarcado nos óculos ou um STT próprio alimentado pelo microfone via HFP?
- **Q3.** Qual é o orçamento de latência de um turno completo, e onde estão os gargalos que o desenvolvedor controla?
- **Q4.** Qual a acurácia das respostas contra um gabarito, e ela se mantém quando o domínio muda?
- **Q5.** Quanto custa plugar um domínio novo na camada, em linhas de código e em horas?

**Os dois números que respondem a pergunta.** O canvas do projeto já define isso melhor do que a maioria dos TCCs define: segundos entre a pergunta e o começo da fala, e percentual de acerto contra o gabarito. A justificativa do alvo de tempo também já está escrita lá, e é a certa: numa conversa entre pessoas a pausa fica abaixo de um segundo, e passando de dois ou três o motorista conclui que falhou e desiste. A frase que fecha o argumento de acurácia merece ir para o texto do TCC como está: **uma resposta veloz e errada é pior que nenhuma resposta.**

**O terceiro número, que é o da camada.** Q5 acrescenta uma medida que nenhum trabalho do grupo tem: o custo de estender. Se acrescentar um domínio custa poucas horas e nenhuma linha no aplicativo Android, a afirmação de que os óculos servem como braço extensor para qualquer aplicação está demonstrada, e não apenas argumentada.

## 2. Decisão de arquitetura: o modelo híbrido em duas camadas

A escolha central é separar **gatilho** de **conversa**, porque a plataforma trata os dois de formas muito diferentes.

```
                    CAMADA DE GATILHO  (plataforma Meta, inglês validado)
   "Hey Meta, open the <AppName> app"
            |
            v
   Meta AI nos óculos  -->  VoiceInvocationsStream  -->  app Android acorda a frio
                                                              |
                    CAMADA DE CONVERSA  (nossa, português)     |
                                                              v
   microfone  -->  [EntradaDeVoz]  -->  texto  -->  servidor  -->  resposta  -->  [SaidaDeVoz]  -->  alto-falante
                    plugável                        RAG + LLM          plugável
```

A camada de gatilho é da Meta e não tem alternativa: `alexsinkmeta` afirmou em #209 que handoff de assistente padrão não é suportado, apenas o lançamento por nome. A camada de conversa é inteiramente nossa, e é onde está a engenharia do TCC.

### Por que híbrido e não "1.0 nativo" puro

O caminho todo nativo, com a capacidade Speech fazendo o ASR nos óculos, é mais elegante e provavelmente mais rápido. Mas ele apoia o resultado central do trabalho em três incertezas simultâneas: Speech é beta, existe apenas nos canais de development e beta, e **a documentação não informa quais idiomas suporta**. Se o pt-BR não estiver lá, um TCC construído só sobre esse caminho não tem resultado.

O híbrido mantém o ganho real da 1.0, que é o arranque sem tocar no telefone, e deixa a conversa atrás de uma interface com duas implementações. Isso não é indecisão: é o desenho que permite **medir as duas** e publicar a comparação, que é mais do que qualquer um no repositório fez até agora.

---

## 3. Decisões registradas

### ADR 1. Gatilho por voice invocation, com nome em inglês

**Decisão.** Usar `Wearables.startVoiceInvocationsStream(...)` e responder a `LaunchApp`. O nome do app no Wearables Developer Center é a palavra-chave reconhecida.

**Por quê.** É o único caminho hands-free suportado. A documentação diz para escolher um nome "phonetically clear". Em #209, `alexsinkmeta` confirmou em 13/10/2026 que apenas English (US) foi validado para lançamento por nome, que o comando em coreano não chega ao app porque não é reconhecido antes, e pediu para não repetir testes em coreano por enquanto.

**Consequências.**
- O nome precisa funcionar como palavra em inglês dita por um falante de português. Candidatos a testar, do mais ao menos conservador: `Garage`, `Car Mentor`, `Auto Mentor`. Evite nomes com dígrafos difíceis e evite acentos.
- ~~Há uma divergência de fonte: a documentação recomenda evitar "AI" no nome, e #209 diria o contrário.~~ Corrigido em 31/10/2026, relendo #209: a frase é "Names without "AI" in them are recognized more reliably." Não há divergência; documentação e campo dizem o mesmo. Ver ADR 14.
- **Versões são imutáveis.** `alexsinkmeta` em #186: defina o nome em Product listing **antes** de criar a versão, porque a versão não pode ser alterada depois. Se errar, crie outra.
- A permissão Voice Invocation não é solicitada: ela entra automaticamente ao criar uma nova versão. Não existe toggle separado.
- **Developer Mode não serve.** Para Android, `alexsinkmeta` orienta release channel com Developer Mode desligado, Application ID e client token reais, versão atribuída ao canal, convite aceito com a conta Meta, app removido em App connections e registrado de novo, e "Launch with Hey Meta" habilitado no app Meta AI.
- Responda cada invocação **exatamente uma vez** com `sendSuccess` ou `sendFailure`. A documentação é explícita: "Answer every invocation exactly once." Não responder deixa a Meta AI esperando e pode mostrar UI de fallback.
- No Android, detectar a abertura por voz exige checar `onCreate` **e** `onNewIntent`, com `isVoiceInvocationsIntent(intent)`.
- O stream é de nível `Wearables`, não de sessão: **não precisa de sessão de dispositivo ativa** para receber a invocação. Isso importa para o tempo de arranque, porque a sessão pode subir em paralelo com a saudação.

### ADR 2. Entrada de voz atrás de uma interface, com duas implementações

**Decisão.** Definir `EntradaDeVoz` como porta, com `EntradaSpeechDAT` e `EntradaHfpAndroid`, selecionadas por configuração em tempo de execução.

**Implementação A, `EntradaSpeechDAT`.** Capacidade Speech do módulo `mwdat-speech`. ASR roda nos óculos e entrega `TranscriptionResult` com `text`, `isFinal` e `confidence` de 0.0 a 1.0, ou -1.0 quando indisponível. A documentação afirma que dá para receber transcrições "without sending audio to your app", o que significa menos tráfego, menos bateria no telefone e nenhum áudio bruto saindo do dispositivo, um argumento de privacidade que vale um parágrafo no TCC. Exige sessão em `STARTED` e permissão de dispositivo `MICROPHONE` pedida pelo fluxo do app Meta AI antes do `start()`.

Riscos a tratar no código: a capacidade pode parar por inatividade, timeout ou restrição de desempenho **sem emitir erro**, então `SpeechState` e `SpeechError` precisam ser observados separadamente e a máquina de estados precisa de rearme automático. Use parciais apenas para feedback na interface e trate como entrada definitiva só quando `isFinal` for `true`.

**Implementação B, `EntradaHfpAndroid`.** `AudioRecord` com `AudioManager` em modo de comunicação e dispositivo `TYPE_BLUETOOTH_SCO`, exigindo API 31 ou superior, exatamente como o exemplo oficial. O áudio vai ao servidor e o STT é nosso, com idioma sob nosso controle.

**Por quê duas.** O idioma do Speech não está documentado em nenhum lugar. A implementação B é o seguro e é também a única que permite comparar motores de STT.

### ADR 3. A escolha da entrada determina a qualidade da saída

Este é o achado de arquitetura mais importante, e decorre direto da documentação oficial de microfones e alto-falantes:

| Perfil | Direção | Qualidade |
|---|---|---|
| A2DP | só saída | estéreo, 44,1 ou 48 kHz |
| HFP | bidirecional | voz mono, 16 kHz ou 8 kHz negociada |

**Os dois perfis são mutuamente exclusivos.** Ativar o HFP tira os óculos do A2DP e a saída cai para voz mono durante a sessão. Logo:

- Com `EntradaSpeechDAT`, **se** a capacidade Speech não abrir HFP por baixo, a saída permanece em A2DP e a voz do assistente sai em qualidade de música. Esse é o melhor cenário possível e é a hipótese a testar primeiro.
- Com `EntradaHfpAndroid`, a saída cai para mono de voz enquanto captura. O assistente soa como ligação telefônica.

**A documentação não diz se Speech abre HFP.** O teste T7 do plano de validação existe só para responder isso, e a resposta decide a qualidade percebida de todo o produto.

Há ainda um terceiro caminho, se você for usar visão: **áudio dentro do stream de câmera**, com `StreamConfiguration.audioCodec` e `Stream.audioStream`. A documentação diz que esse caminho **não usa HFP**, então a saída permanece em A2DP. Formato PCM 16 bits sem compressão, taxa à sua escolha entre 16.000 Hz para voz e transcrição, 44.100 Hz para gravação geral e 48.000 Hz para maior fidelidade. Sem beamforming, então o ruído da estrada entra em nível natural, o que é ruim para o seu caso. Está em beta e só nos canais de development e beta.

**Regra de ordenação, se você usar HFP junto com câmera:** a rota HFP precisa estabilizar antes de iniciar o stream, com cerca de 2 segundos de espera e verificação da rota. Iniciar antes "can cause the audio route to fail silently". Isso é a versão oficial do que `Asgermolgaard` descobriu empiricamente em #136 e #130.

### ADR 4. Saída de voz com três provedores, medidos por TTFA

**Decisão.** `SaidaDeVoz` como porta, com três implementações, e a métrica de comparação sendo **time to first audio**, não tempo total de síntese.

**P1, ElevenLabs em streaming.** Primário para as medições do TCC. A documentação de latência da ElevenLabs informa que os modelos Flash alcançam cerca de **75 ms de inferência** para entradas curtas típicas, e é explícita ao dizer que isso exclui rede e overhead da aplicação. Ela define time to first audio como o tempo do início da requisição até a primeira amostra tocada, sempre maior que a inferência. Recomendações da própria fonte que viram requisitos nossos: usar streaming, preferir modelo Flash, manter entradas curtas, hospedar perto do usuário (ida e volta de rede típica de 20 a 200 ms), e **reduzir o buffer de playback**, já que 500 ms é comum e encurtar baixa a latência percebida ao custo de risco de interrupção.

**P2, Voicebox, com uma ressalva séria.** O repositório `jamiepine/voicebox` é um estúdio de voz open source, MIT, em Rust com Tauri, interface em React e backend Python com FastAPI, que roda localmente e expõe API REST e servidor MCP. Ele embute TTS como Qwen3-TTS, Chatterbox, LuxTTS e Kokoro, e STT Whisper. **Mas:** o README não cita português explicitamente, e **não há streaming na geração de fala**; o streaming de transcrição aparece apenas no roadmap. Para um laço conversacional onde a latência é a pergunta de pesquisa, TTS sem streaming significa esperar a síntese inteira antes do primeiro som.

Como aproveitar bem: use o Voicebox para o cenário **sem nuvem** e para **frases pré-geradas e cacheadas**, que num assistente veicular são muitas (confirmações, erros, "não encontrei isso no manual"). Para a fala gerada no momento, ou você usa os motores dele por baixo com um wrapper seu que emita em pedaços, ou aceita uma latência maior e **reporta isso como resultado**, que é cientificamente útil: comparar nuvem com streaming contra local sem streaming é exatamente o tipo de trade-off que um TCC deve quantificar.

**P3, TextToSpeech do Android.** Degradação graciosa sem rede nenhuma. Serve de piso de comparação e de plano de contingência em túnel ou área sem cobertura, que num uso veicular acontece.

**Adendo de 05/11/2026.** O P1 (ElevenLabs) não foi implementado: o
provedor recusa com "falta a chave" (`servidor/src/provedores/voz.js`). As
medidas de voz do trabalho usam o TTS do aparelho e o Piper (ADR 4b). O
Voicebox também está implementado como provedor (`VOZ_PROVEDOR=voicebox`), e
o Kokoro dele entrou como voz de corpus para o ASR desde 04/11. A comparação de
naturalidade contra a nuvem fica como trabalho futuro.

### ADR 4b. Piper no lugar do Voicebox para a síntese local

**Data.** Decidida em 24/10/2026, registrada em 25/10/2026. Complementa a ADR 4.

**Contexto.** A própria ADR 4 já registrava os dois problemas do Voicebox para a fala gerada no momento: o README não cita português, e não há streaming na geração de fala. O Voicebox não chegou a ser implementado; a troca foi decidida na spec da resposta em fluxo, antes de escrever código para ele.

**Decisão.** O provedor local P2 passa a ser o **Piper**, com a voz `pt_BR-faber-medium`. O ElevenLabs continua como P1, opcional, pela mesma interface. A escolha segue sendo variável de ambiente (`VOZ_PROVEDOR`).

**Por que o Piper atende.**

- Roda local, sem chave e sem custo, o que preserva a ADR 11.
- Tem voz em português do Brasil pronta.
- A resposta já sai em fluxo frase a frase, e o Piper sintetiza uma frase curta rápido o bastante para a primeira frase tocar enquanto as outras ainda são geradas.
- Medido em 24/10/2026 com a bancada (`npm run latencia -- --voz`, DEV inteiro, n=62, CPU de notebook, sem LLM): `ttfa_artigo` com mediana de **161 ms** e p90 de **356 ms**. Uma rodada anterior, antes do aquecimento entrar no lugar definitivo, deu 203 e 434 ms. A primeira síntese a frio levou **3,7 s**, o que motivou o aquecimento na inicialização.
- Medido de novo em 26/10/2026, à 0h23, na mesma bancada, depois que a pergunta do manual sem LLM passou a responder com a citação da página ("Isso está no manual do Polo, na página 163.") em vez dos 400 caracteres do trecho: no manual, mediana de **261 → 153 ms** e p90 de **399 → 167 ms** (n=21, respostas dadas pelo manual, agrupadas pelo domínio obtido). Geral, **161 → 152 ms** e **356 → 310 ms** (n=62). Os domínios que não mudaram servem de controle e repetiram a mediana da rodada anterior: símbolos 274 → 269 ms, recusa 100 → 99 ms. O p90 de símbolos variou de 321 para 353 ms, que dá a escala do ruído entre rodadas, bem menor que a queda do manual. O ganho está todo na síntese: a primeira frase fica pronta em 1 ms nas duas rodadas, e o que caiu foi o tempo do Piper sintetizá-la (mediana de 260 → 151 ms), porque a resposta passou de 5 frases, a primeira delas um pedaço do trecho, para 1 frase curta. CSV em `servidor/dados/latencia/latencia-2026-10-26-002301.csv` (fora do git, como as outras medidas).

**Como foi integrado, e por que assim.**

- **Processo único de vida longa**, falando por stdin com quadros prefixados pelo tamanho. Um processo por frase pagaria a carga do modelo toda vez.
- **Aquecimento na inicialização**, pelo mesmo motivo.
- **Limite de 10 s por frase** (`PIPER_LIMITE_MS`). Se estourar, cai o áudio daquela frase e o processo é recriado; o texto segue. Falha de voz nunca vira silêncio, pela regra de nunca deixar o motorista sem resposta útil.
- **Fila por frase, na ordem**, e o `fim` só sai depois do último áudio.
- Sem o modelo `.onnx` ou sem Python, o servidor sobe com a voz desligada em vez de falhar.

**Consequências.**

- O `.onnx` fica fora do git, como os demais modelos.
- A comparação de naturalidade da seção 10.3 passa a ser Piper contra ElevenLabs.
- **Licença a declarar na metodologia.** O model card da voz diz, literalmente: dataset em `https://github.com/OHF-Voice/voice-datasets`, "License: CC0", e "Finetuned from U.S. English lessac voice (medium quality)". O conjunto de dados da faber é CC0; o modelo de partida, a voz lessac, tem licença própria, a conferir no model card dela antes de qualquer uso fora da pesquisa.

**Dívida conhecida.** Se a máquina levar mais de 10 s para carregar o modelo, cada tentativa estoura o limite antes de terminar e a voz entra em ciclo de falha. Falta espera entre tentativas. Não acontece no hardware medido.

**Adendo de 29/10/2026: duas vozes, dois trabalhos.** O provedor Voicebox acabou implementado (`provedores/voz-voicebox.js`, Kokoro local), e a medida fechou a questão que a ADR 4 deixou aberta. O `/generate/stream` da API 0.5.0 não é incremental: o primeiro byte chega junto do último, 1,3 s numa frase curta e 9 s numa resposta de quatro passos, na CPU. Com o áudio saindo só com a frase pronta, o tempo de síntese da primeira frase é o piso do TTFA, e o Kokoro não cabe no orçamento ao lado dos 153 ms do Piper. A conclusão é a mesma forma da recuperação em duas configurações: **Piper no produto, Kokoro na geração de corpus** (as vozes `pf_dora` e `pm_alex` do corpus de ASR), cada uma justificada por medida.

### ADR 5. Barge-in por toque, não por voz

**Decisão.** Operar half-duplex com detecção de fim de fala, e oferecer interrupção da resposta pela capacidade `Inputs` em vez de barge-in acústico.

**Por quê.** A pergunta sobre full duplex e cancelamento de eco foi feita em #96 e **nunca teve resposta de mantenedor**; a documentação de áudio não menciona AEC nem latência. Se o microfone dos óculos estiver aberto enquanto o alto-falante dos óculos toca a resposta, há realimentação, e não há garantia de AEC em hardware ou firmware.

A capacidade `Inputs` da 1.0 resolve isso de forma mais confiável: `Select`, gerado por **double tap**, interrompe a resposta. Atenção ao aviso da documentação: "Do not design an interaction around a single tap or tap and hold on the touchpad", porque o toque simples e o toque e segura são reservados pelo sistema para pausar, retomar e parar a sessão, e o app não os recebe. `Nav` por swipe e o botão de captura também estão disponíveis. `Back` existe no SDK mas "the on-glasses delivery path is not wired yet". Inputs é beta, exige sessão iniciada, e não pede permissão de usuário.

### ADR 6. Camada de domínio plugável, e o domínio não conhece a voz

> **Nota de 14/12/2026.** O que foi construído não usa a API do Conect2AI nem
> se conecta ao App2Car. O Farol é um projeto isolado: aplicativo, servidor e
> API são deste trabalho, e o segundo domínio lê do disco uma viagem pública
> (`servidor/dados/telemetria/ORIGEM.txt`). As menções à API abaixo são o plano
> de outubro, mantidas como histórico.

**Decisão.** A camada de voz não sabe sobre o que está respondendo. Atrás dela existe uma porta, `ProvedorDeDominio`, com duas implementações instanciadas neste trabalho: o **manual do proprietário** e a **API do Conect2AI**.

**Por quê, e esta é a decisão que define a contribuição do TCC.** Se a camada de voz souber que o assunto é carro, o trabalho é um aplicativo. Se não souber, o trabalho é uma interface reutilizável, e a afirmação de que os óculos funcionam como braço extensor para qualquer aplicação deixa de ser retórica e passa a ser demonstrável: basta plugar o segundo domínio e medir o que custou.

```
         Gatilho e voz (genéricos, não sabem de carro)
   voice invocation -> ASR -> texto -> [ROTEADOR] -> texto -> TTS
                                           |
                        +------------------+------------------+
                        |                                     |
              ProvedorDeDominio                     ProvedorDeDominio
              "manual"                              "telemetria"
              RAG sobre PDF                         API do Conect2AI
              documento estático                    dado ao vivo
```

**O contrato.** Três métodos, e nada de áudio neles:

| Método | O que faz |
|---|---|
| `nome` | identificador do domínio |
| `descreve()` | lista de capacidades em linguagem natural, usada pelo roteador para decidir quem responde |
| `responder(pergunta, contexto)` | devolve texto, fonte e confiança |

**Por que esses dois domínios e não outros.** Eles são deliberadamente diferentes no que importa:

| | Manual | Conect2AI |
|---|---|---|
| Natureza da fonte | documento estático em PDF | dado ao vivo por HTTP |
| Forma de recuperação | busca semântica em índice | chamada a endpoint |
| Latência dominante | recuperação e geração local | rede celular |
| Erro possível | trecho errado recuperado | nenhum, o dado é o que é |

Se a mesma camada de voz atende os dois sem alteração, está provado que ela é camada e não aplicação. Um segundo domínio que fosse só outro PDF não provaria quase nada.

**A API do Conect2AI entra sem custo de campo.** Ela já existe, já foi medida no Glasses2Car, e consultar endpoint não exige dirigir coletando telemetria nem comprar adaptador. É generalidade demonstrada com o que o laboratório já construiu.

**Consequências.**

- O aplicativo Android é **agnóstico de domínio**. Ele manda texto e toca áudio. Nenhuma linha de Kotlin muda ao acrescentar um domínio, e isso é parte do resultado a reportar.
- O roteador é um ponto de falha novo: perguntar ao domínio errado é um modo de erro que não existia. Meça-o separado no gabarito.
- Toda resposta factual continua citando a origem, e a recusa honesta continua obrigatória quando nenhum domínio tem suporte.
- Orçamento: recuperação no manual abaixo de cerca de 150 ms com índice em memória; a API do Conect2AI tem latência de rede celular, e o Glasses2Car mediu medianas de 434 e 385 ms nela.
- O LLM responde **a partir do que o provedor devolveu**, nunca do conhecimento próprio. Ao volante, resposta inventada sobre o carro é risco, não bug.

**Adendo de 05/11/2026: o que a implementação e as medidas mudaram.**

- **O roteador não usa `descreve()`.** Ele faz uma tentativa ordenada: cada
  domínio responde `suportada` e uma confiança, e ganha o primeiro que passa
  do limiar (`servidor/src/dominios/roteador.js`). `descreve()` existe no
  contrato, mas ninguém o lê para decidir.
- **O segundo domínio lê uma gravação, não a API ao vivo.** São as viagens
  de 12/08/2026 publicadas pelo laboratório (plano
  `2026-10-31-segundo-dominio.md`). A troca pela API ao vivo muda só a
  leitura do dado.
- **"Erro possível: nenhum" estava errado.** O erro do Conect2AI está no
  roteamento: o vocabulário portado do Glasses2Car rouba perguntas do manual,
  até de segurança (plano `2026-11-05-interferencia-entre-dominios.md`).
- **Comparar domínios não resolve o roubo.** Uma régua comum, a fração de
  termos explicados, foi tentada e recusada. Ela favorece o domínio de
  vocabulário grande (plano `2026-11-05-reivindicacao-por-cobertura.md`).
  O que separa os domínios tem de vir de dentro deles, o que reforça esta
  ADR.

### ADR 6b. OBD-II fora do escopo, com a porta encaixada

**Decisão, tomada em 16/10/2026.** O OBD-II sai do caminho principal e vira trabalho futuro.

**Por quê.** Era a parte do escopo que obrigava o trabalho a competir no terreno onde o Glasses2Car já é forte, e o custo é desproporcional: o que pesa não é ler o código de falha, é todo o resto, telemetria contínua, soft sensors, estimativa de emissão, banco e coleta em viagem. Repetir isso consome o cronograma sem acrescentar contribuição, já que o grupo acabou de publicar exatamente esse experimento.

**O que muda na cena do slide 3.** Sem OBD, o sistema não sabe qual luz acendeu. A saída não é pedir que o motorista interprete o símbolo, porque a premissa do slide 2 é justamente que ele não consegue. A saída é que **o motorista não sabe o significado, mas sabe descrever a aparência**: uma luz amarela parecida com um motor, um ponto de exclamação dentro de um parêntese. Isso qualquer leigo consegue, e o manual do proprietário traz exatamente a tabela de símbolos. A pergunta vira "o que significa a luz amarela em formato de motor?" e o manual responde sem hardware nenhum.

Há um ganho de generalidade nisso que vale dizer no texto: a versão por descrição funciona em **qualquer carro que tenha manual**, enquanto a versão por OBD exige adaptador compatível e um veículo específico.

**O que fica registrado como extensão.** Ler DTC e consultar tabela é um adaptador barato e cerca de cinquenta linhas, e pode ser feito com o carro parado, sem experimento de campo. Como o OBD seria apenas mais um `ProvedorDeDominio`, o ponto de integração já existe: acrescentar o domínio de diagnóstico depois não mexe na camada de voz nem no aplicativo. Isso é, aliás, a melhor evidência possível para a tese do braço extensor, e vale dizer na conclusão.

### ADR 7. Orçamento de latência explícito, compatível com o Glasses2Car

Alvo de projeto: **TTFA abaixo de 2 segundos**, com a faixa de 0 a 2000 ms justificada pela literatura de atraso aceitável em agentes conversacionais automotivos, que é a mesma referência usada pelo artigo do grupo (Hofmann e colegas, AutomotiveUI 2020, referência [17] do Glasses2Car). Use essa citação: ela é específica de interação por voz dentro do carro, que é bem mais defensável do que o argumento genérico de troca de turnos em diálogo humano.

**Defina TTFA exatamente como o artigo do grupo define**, ou os seus números não serão comparáveis com os deles, e comparabilidade é a maior vantagem que você tem:

```
TTFA = t_API + t_format + t_TTS
```

Ou seja, **do reconhecimento do comando até o começo do áudio sintetizado**, excluindo o tempo de fala do motorista e a duração do áudio devolvido. O artigo mede o ASR separado, e deixa claro que o `t_ASR` inclui o tempo em que o motorista está falando, por isso não é interpretado como espera imposta pelo sistema.

**Meça os dois, e reporte os dois.** O `Cronometro` do esqueleto marca `FIM_DE_FALA` e `PRIMEIRA_AMOSTRA_AUDIVEL`, que é uma janela mais larga que a do artigo. Acrescente o marco de reconhecimento do comando para extrair a janela compatível:

| Métrica | Intervalo | Para quê |
|---|---|---|
| `ttfa_artigo` | reconhecimento do comando até primeira amostra | comparação direta com os 390 e 440 ms do Glasses2Car |
| `ttfa_percebido` | fim da fala até primeira amostra | o que o motorista sente de verdade, e o que vale para o alvo de 2 s |
| `t_asr` | início da fala até texto final | isolado, como no artigo |

**Calibração realista, e isto importa para você não se assustar com o próprio resultado.** O Glasses2Car obteve TTFA mediano de 440 ms para comportamento de direção e 390 ms para emissões. Mas ele responde **três consultas fixas** montando texto por regra e template, a partir de uma chamada de API. O seu pipeline acrescenta recuperação no manual, **geração por LLM** e síntese neural. Só o primeiro token de um LLM costuma custar entre 300 e 800 ms. Espere TTFA maior, na casa de 1 a 1,5 s, e **isso não é piora: é o preço de responder pergunta aberta em vez de três consultas fixas**. Medir esse preço com a mesma métrica e no mesmo hardware é um resultado melhor do que ganhar a corrida.

O artigo também mostra onde o tempo mora: formatação e início do TTS contribuíram com uma fração pequena, e a comunicação com a API dominou o TTFA. Nos dois casos em que o serviço agregava a viagem inteira, o Trip Summary, o TTFA foi a 6,5 e 8,3 s. A lição transfere direto: **o que domina é o escopo do processamento, não o transporte**. No seu caso o equivalente ao Trip Summary é uma pergunta que exige recuperação longa ou geração extensa, e é ali que você precisa cortar.

Decomposição a instrumentar, com os marcos que o código precisa carimbar:

| Etapa | Marco inicial | Marco final | Quem controla |
|---|---|---|---|
| Gatilho | palavra "Hey Meta" | `LaunchApp` recebido | Meta, só medir |
| Arranque | `LaunchApp` | sessão em `STARTED` | nós, parcialmente |
| Captura | início da fala | fim de fala detectado | nós, parâmetro de VAD |
| Reconhecimento | fim de fala | texto com `isFinal` | depende da ADR 2 |
| Recuperação | texto final | contexto montado | nós |
| Geração | contexto | primeiro token | modelo |
| Síntese | primeiro token | primeiro byte de áudio | provedor de TTS |
| Reprodução | primeiro byte | primeira amostra audível | nós, tamanho do buffer |

Duas alavancas estão inteiramente nas suas mãos e são as que mais rendem: **encurtar o buffer de playback**, que a própria ElevenLabs aponta, e **começar a sintetizar no primeiro token do LLM** em vez de esperar a resposta completa. Essa segunda sozinha costuma valer mais de um segundo, e é um bom resultado de engenharia para defender na banca.

### ADR 7b. Os três TTFAs que o sistema mede, e qual deles se compara com o Glasses2Car

Escrito em 29/10/2026, depois de o aplicativo Android medir o lado do telefone.

**O que o Glasses2Car mediu.** O TTFA dele é `t_API + t_format + t_TTS`: do **comando reconhecido** ao começo do áudio sintetizado, **medido no telefone**, que é a borda (seção 13.1). A ida e volta de rede até a API entra no número; o reconhecimento da fala não entra.

**São três origens, não duas.** Entre o motorista e o primeiro som há três instantes candidatos a origem, e eles não coincidem:

1. **Fim da fala:** o motorista para de falar e começa a esperar.
2. **Comando reconhecido:** o reconhecedor entrega o texto final. Vem depois do fim da fala pelo tempo de detecção do fim (endpointing) mais o de reconhecimento, e no Android isso são centenas de milissegundos.
3. **Pergunta enviada:** o aplicativo põe a pergunta no socket, alguns milissegundos depois do comando reconhecido.

A origem do Glasses2Car é a segunda. Daí sai uma condição para a comparação significar algo: **a métrica do trabalho relacionado exclui um pedaço que o motorista espera.** Se o reconhecimento leva 400 ms, o motorista espera 840 ms quando o artigo diz 440. Isso não é crítica ao trabalho deles; é a razão de reportar as duas origens lado a lado e de dizer no texto que a origem do trabalho relacionado exclui o reconhecimento.

**O telefone grava as três** (`MarcosDoApp`), cada uma até `primeiro_som_ms`, no relógio monotônico `SystemClock.elapsedRealtime`:

| TTFA no telefone | Origem | Para quê |
|---|---|---|
| **Do fim da fala** | `fim_de_fala_ms` (`onEndOfSpeech`) | o número de produto: o que o motorista sente, o maior dos três, e o que vale para a meta de 2 s |
| **Do comando reconhecido** | `comando_reconhecido_ms` (`onResults`) | o número de comparação, pareado com os 440 e 390 ms do Glasses2Car: inclui rede, síntese, decodificação e o arranque do `AudioTrack` |
| **Da pergunta enviada** | `pergunta_enviada_ms` | diagnóstico interno, e o único que a pergunta digitada tem |

**E o servidor mede a parte dele**, no `performance.now`, sem misturar relógios: o aplicativo manda durações (`inicio_de_fala_ms`, `fim_de_fala_ms`: há quantos ms aquilo aconteceu) e o servidor marca o instante da recepção menos a duração.

| TTFA no servidor | Intervalo | Para quê |
|---|---|---|
| `ttfa_percebido_ms` | `fim_de_fala` até `primeiro_audio_enviado` | o percebido sem a reprodução; nulo na pergunta digitada |
| `ttfa_artigo_ms` | `comando_reconhecido` (pergunta recebida) até `primeiro_audio_enviado` | o custo do pipeline sem o transporte: busca, LLM e síntese |
| `primeira_frase_ms` | `comando_reconhecido` até `primeira_frase` | o TTFA quando não há síntese no servidor e o telefone fala com a voz dele |
| `reconhecimento_ms` | `fim_de_fala` até `comando_reconhecido` | o pedaço que a origem do artigo deixa de fora (mais o envio) |

A diferença entre o TTFA do telefone a partir da pergunta enviada e o `ttfa_artigo_ms` é o transporte mais o arranque da reprodução, e ela também é uma contribuição: o Glasses2Car não separa os dois.

**Bancada, não resultado.** Pelo cabo (`adb reverse`), com Groq, Piper e o banco de teste, duas perguntas **digitadas**: 489 ms no telefone contra 327 ms no servidor, e 456 ms contra 349 ms. A diferença ficou entre 107 e 162 ms. Pelo cabo o transporte é o melhor caso; pela rede de casa ou pelo celular ele cresce, e é essa a rota que se compara com a do Glasses2Car. Como foram digitadas, só existe a terceira origem: o fim da fala e o comando reconhecido aparecem no primeiro turno de voz real. O número do artigo sai da rodada com o aplicativo na rota real, com o mesmo script de análise do repositório deles (seção 13.4).

**Correção do `ttfa_percebido_ms` (29/10/2026).** Até aqui o servidor media o percebido do **início** da fala ao envio do primeiro áudio, embora a tabela da ADR 7 e o comentário do código falassem em fim da fala: o número incluía o tempo em que o motorista ainda estava falando. O defeito não apareceu na bancada porque as perguntas eram digitadas, sem fala nenhuma; ele morderia no primeiro turno de voz. Agora o percebido conta do marco `fim_de_fala`, e sai nulo quando a pergunta não traz `fim_de_fala_ms`. Turno gravado antes da correção não tem o marco `fim_de_fala` nos `marcos`, e é por ele que se separa a definição antiga da nova. O `asr_ms` continua do início da fala à pergunta recebida: a fala inteira mais o reconhecimento.

### ADR 8. Instrumentação é requisito, não enfeite

**Decisão.** Toda transição de estado e todo marco de latência carimbados com `SystemClock.elapsedRealtime()`, gravados em CSV por turno, e observação de `session.errors` sempre em paralelo com `session.state`.

**Por quê.** É a lição mais caras do repositório. Em #130, `stonedjewog` publicou um relato errado e descobriu o próprio erro porque amostrava o `StateFlow` depois do fato, e um `StateFlow` conflatado replica só o último valor: isso transforma uma sequência rápida em um estado único enganoso. A correção dele, que adotamos como regra: **anexe o coletor antes de `start()`** e carimbe cada transição. `Asgermolgaard` em #130 também observa que quem olha só `state` e não `errors` vê uma falha silenciosa sem motivo anexado.

O corolário prático: o seu CSV de telemetria é o conjunto de dados do seu TCC. Trate-o como artefato primário.

---

### ADR 9. Multimodalidade por foto sob demanda, não por vídeo contínuo

**Decisão, tomada em 16/10/2026.** O assistente captura **uma foto, quando a pergunta precisa**, e nunca mantém vídeo rodando. A câmera abre, captura, fecha, e só então a conversa segue.

**Por quê fazer.** Isto devolve a cena do slide 3 na versão forte. Com a foto, o sistema identifica a luz sem pedir nada ao motorista, o que respeita a premissa do slide 2: ele não sabe interpretar o símbolo. Também é o argumento mais forte a favor de óculos em vez de celular, porque a câmera já aponta para onde a pessoa está olhando, e porque o canvas sempre previu endpoint multimodal com texto, voz e imagem.

**Por quê foto e não transmissão ao vivo.** É onde mora toda a dor documentada, e a conta não fecha para um TCC com prazo:

| Problema | Fonte |
|---|---|
| Sessão morre em cerca de 200 ms ao abrir áudio junto com stream, em alguns aparelhos | discussão #130 |
| FPS cai de 15 a 17 para 1 a 3 só por ligar o microfone | issue #159 |
| Rebaixamento automático de qualidade e atraso de 5 a 15 s na 0.9.0 | issue #162 |
| Campo de visão do stream de cerca de 53 graus contra 88 da captura nativa | issue #140 |
| Codec H.265 com parâmetros inline, não documentado | issue #155 |

Vídeo contínuo entrega talvez 10% a mais de valor por 5 vezes mais risco. O faseamento do seu canvas já estava certo: voz, depois imagem, depois vídeo. Mantenha o vídeo como trabalho futuro.

**A regra que elimina o pior problema: sequencial, nunca concorrente.**

```
  invocacao -> pergunta por voz -> [MIC FECHA] -> captura 1 foto -> [CAMERA FECHA]
            -> envia ao servidor -> analise -> resposta -> [AUDIO TOCA]
```

Microfone e câmera nunca abertos ao mesmo tempo. Isso contorna por desenho o conflito de coexistência de rádio que custou semanas à comunidade, porque ele aparece com os dois ativos simultaneamente.

**A pergunta técnica que decide a elegância da solução, e que você precisa verificar antes de implementar.** Na 0.9 a captura era `stream.capturePhoto()`, ou seja, dependia de um stream ativo. O CHANGELOG da 1.0.0 lista **captura de fotos (`Camera.photo`, `PhotoCaptureData`) como item separado**, e o anúncio #193 fala em fotos em resolução total. Isso sugere fortemente um caminho de foto independente do stream, mas **não consegui confirmar na documentação pública**. Se for independente, a abertura da câmera dura menos de um segundo e o risco praticamente some. Se ainda exigir stream, você precisa abrir o stream, capturar e fechar, lembrando do alerta de #130: nunca feche e reabra um stream no mesmo processo, porque `removeStream()` colapsa o canal de mídia. Nesse caso, abra uma vez por sessão e mantenha pausado. Teste T17.

**Dois caminhos para a mesma pergunta, e medir os dois é o experimento.**

| | Caminho A, descrição | Caminho B, imagem |
|---|---|---|
| Como funciona | motorista descreve cor e forma, busca na tabela de símbolos do manual | foto do painel, modelo de visão identifica, manual explica |
| Latência | baixa, é texto | alta, imagem sobe e o modelo de visão é mais lento |
| Depende de | o motorista descrever direito | luz ambiente e enquadramento |
| Sempre disponível | sim | não, exige câmera e permissão |

**Não troque A por B. Implemente os dois e compare.** A premissa do slide 2 diz que B deveria ganhar em acurácia, porque não depende da descrição do leigo. Mas A deve ganhar em latência com folga. Qual compensa é uma pergunta aberta de verdade, e medir isso em acurácia e em TTFA é um resultado que ninguém tem. Use A como piso e caminho de contingência: quando a câmera falhar, o assistente ainda responde.

**Consequências para a tese da camada.** Vale uma distinção conceitual que fortalece o capítulo 13:

- **Domínios são plugáveis sem tocar o aplicativo.** Acrescentar o Conect2AI é zero linha no Android.
- **Modalidades são capacidades do aplicativo.** Acrescentar imagem mexe no Android, porque é ele que tem a câmera.

A interface de domínio não muda: a imagem viaja dentro do `contexto` que já existe na assinatura de `responder(pergunta, contexto)`. Se acrescentar imagem exigir mudar a assinatura da porta, a abstração estava errada. Isso é um teste de desenho que você pode reportar.

**Escopo de um carro só, e por que isso é defensável.** Com um modelo de veículo, a tabela de símbolos e o manual são daquele carro, e o trabalho demonstra utilidade e usabilidade, não generalização entre veículos. Diga isso na metodologia sem rodeios. A carga de generalidade do trabalho não está no número de carros: está nos dois domínios da ADR 6. São eixos complementares, e separá-los explicitamente evita a crítica mais provável da banca.

### ADR 10. Idioma dividido: gatilho em inglês, conversa em português

**Data:** 16/10/2026. Substitui a parte de idioma da ADR 1, que ficava implícita.

**Contexto.** Em 13/10/2026, na discussão #209, `alexsinkmeta` escreveu que apenas English (US) foi validado para o lançamento por nome, que o caso coreano foi encaminhado à equipe de reconhecimento de voz, e que a capacidade Speech é o caminho para conversas no idioma do usuário. No mesmo caso, o app abriu com comando em inglês e as respostas em coreano **dentro** do app funcionaram normalmente.

**A distinção que a decisão depende.** A restrição de inglês incide sobre **uma palavra**, o nome do aplicativo na frase de abertura. Ela não se estende à conversa. Os idiomas suportados pelo Speech não estão documentados em lugar nenhum, e ninguém no repositório perguntou.

**Decisão.**

1. O **gatilho** é em inglês. Não é escolha, é imposição da plataforma. O nome do app em Product listing é escolhido em inglês e foneticamente claro.
2. A **conversa** é em português, com a saída falada em pt-BR, até que o cartão B5 mostre o contrário.
3. O corpus fixo do A5 é gravado **nos dois idiomas**, com as mesmas perguntas. Idioma deixa de ser decisão concedida e passa a ser variável medida.
4. Se o B5 mostrar que o Speech não atende pt-BR com WER utilizável, a entrada migra para a perna HFP com STT próprio no telefone, conforme a ADR 2, e a comparação entre as duas pernas é reportada como resultado.

**Por que não ir tudo em inglês, que seria mais simples.** Três custos concretos:

- **Perde o único resultado inédito barato.** Em 95 discussões ninguém mencionou português nem o Brasil. Medir WER do Speech em pt-BR custa 50 enunciados lidos duas vezes e produz um número que não existe publicamente. Resultado negativo também é publicável.
- **Desalinha a resposta da fonte.** O manual que casa com o veículo é o brasileiro, em português. Responder em inglês a partir de fonte em português insere uma tradução entre a recuperação e a resposta, que é mais uma fonte de erro, e enfraquece a cadeia de citação com seção e página que a ADR 6 e o caminho B dependem.
- **Quebra metade da comparação com o Glasses2Car.** As consultas deles eram em português, com ASR da Apple em português, medido em 2077 e 2173 ms. Em inglês, a perna de ASR deixa de ser comparável. O TTFA pós reconhecimento continua.

**O que se aceita em troca.** Ir tudo em inglês eliminaria uma classe de risco inteira, porque inglês o Speech certamente suporta. A decisão aqui é manter esse risco porque o plano B já está desenhado na ADR 2 e porque o risco, ao ser medido, vira contribuição.

**Consequência técnica obrigatória.** Os embeddings do índice do manual precisam ser **multilíngues**, porque a fonte é em português e as consultas podem chegar nos dois idiomas durante a medição comparativa. Isso entra no cartão A2.

**Como fica na metodologia.** Declare que o idioma do gatilho é uma limitação da plataforma, não uma escolha de desenho, e cite a #209 como fonte primária. Essa frase antecipa a pergunta mais previsível da banca.

### ADR 11. Offline-first, com SLM no telefone, e a nuvem como linha de base

**Data:** 16/10/2026.

**Contexto.** O trabalho futuro declarado pelo próprio artigo do grupo no WPMC 2026 é SLM local no telefone. É também o assunto da IC do autor no Edge4AI, com o mesmo orientador. Fazer isso no TCC não é uma escolha de conveniência: é executar o próximo passo publicado do grupo.

Somam-se três razões funcionais, independentes da pesquisa:

- **Conectividade.** Um carro em movimento perde sinal. Um assistente veicular que emudece num trecho sem cobertura é um assistente ruim, e isso aparece no teste de campo do cartão B9, que roda em trajeto real.
- **Latência.** Sem ida e volta de rede, o TTFA deixa de carregar variância que não é do sistema. Hoje a comparação com os 440 ms do Glasses2Car embute jitter de rede que não é mérito nem culpa do desenho.
- **LGPD.** O Speech já mantém o áudio nos óculos. Se a inferência também ficar no telefone, a conversa inteira do domínio do manual nunca sai do dispositivo. Sobra apenas a imagem, que é o ponto que a seção 11 já trata.

**Decisão.**

1. O alvo é **offline-first para o domínio do manual**: recuperação e geração no telefone.
2. O provedor de nuvem continua, como **linha de base de comparação**, não como plano principal. A comparação local contra nuvem, em TTFA, acurácia e consumo, é um capítulo de resultados.
3. Domínios que são inerentemente de rede, como a API do Conect2AI, continuam remotos. O roteador passa a decidir duas coisas: qual domínio, e **onde ele roda**.
4. A decisão de viabilidade é medida, não assumida. Se o SLM local não atingir a acurácia do gabarito, isso é resultado declarado e o sistema cai para a nuvem.

**Por que é viável com modelo pequeno.** Com recuperação boa, o trabalho do modelo deixa de ser *saber* e passa a ser *reescrever*: pegar o trecho recuperado e dizer em duas frases faladas. Isso é muito mais fácil do que conhecimento paramétrico, e é tarefa que um modelo de 1 a 3 bilhões de parâmetros executa de forma aceitável. É a mesma razão pela qual a fundamentação foi escolhida em vez do treinamento: os fatos vivem no índice, e o modelo só dá forma.

**A recuperação local já existe.** O BM25 do `src/busca/lexical.js` foi escrito como linha de base e roda no telefone sem modelo nenhum e sem rede. Isso o promove de plano B a caminho de primeira classe. Embeddings multilíngues no dispositivo são possíveis, custam dezenas de megabytes, e entram como segunda etapa, medida contra o lexical.

**Evidência de que a abstração está certa.** Acrescentar inferência local é implementar a porta `ProvedorDeLLM`, que já existe com OpenAI e Groq. Nenhum domínio muda, nenhum contrato muda. A ADR 6 previu troca de provedor, e este é o primeiro caso que a exercita de verdade.

**O que fica remoto, e assumidamente.** O domínio de visão do caminho B. Um modelo de visão em telefone é lento demais para o orçamento de latência, e a imagem já é o ponto onde a seção 11 reconhece que o dado sai do dispositivo. Offline-first não é offline-only, e dizer isso com clareza é melhor do que prometer o que não se entrega.

**Custos aceitos.** Qualidade de português em modelos pequenos é inferior. Tamanho do aplicativo cresce em centenas de megabytes. Desempenho varia muito entre aparelhos, o que obriga a declarar modelo e SoC na metodologia, como o cartão E3 já exige.

**Risco de escopo.** Isto é trabalho a mais num TCC que já tem oito semanas planejadas. Por isso a ordem é: nuvem primeiro, porque já funciona e destrava o A4; local depois, como comparação. Se o calendário apertar, o capítulo vira "o caminho local está desenhado e a porta existe", que é honesto, em vez de uma implementação pela metade.

### ADR 11b. O que sobrevive do offline-first depois da medição

**Data.** 25/10/2026. Emenda a ADR 11, que não é revogada.

**O que foi medido, e onde.** Geração local com Qwen2.5-1.5B-Instruct (Q4_K_M), no Ollama 0.12.6 em Docker, numa **CPU de notebook** (i5-10300H, 4 núcleos, sem GPU). Não é o telefone, que é o alvo da ADR 11. Medido com `npm run contexto` (semente 20261025, 25/10/2026 às 14h40, CSV `dados/latencia/contexto-local-qwen2.5-1.5b-instruct-2026-10-25-144027.csv`) nas 24 perguntas DEV do manual: 120 chamadas, nenhum erro, nenhum tempo esgotado, ordem de estratégia sorteada por pergunta, marca única em cada prompt e aquecimento com as instruções reais do sistema (180 tokens), para nenhuma chamada reaproveitar do cache o que outra leu:

| Contexto mandado ao modelo | Tokens (mediana) | Primeiro token, mediana (p10 a p90) | Página canônica no prompt (22 com página) | Cobertura da referência |
|---|---|---|---|---|
| 4 trechos (atual) | 1.464 | 28,3 s (24,5 a 31,4) | 82% | 0,76 |
| frases que casam com a pergunta | 957 | 16,5 s (6,9 a 23,8) | 82% | 0,68 |
| 2 trechos | 861 | 14,2 s (11,9 a 18,6) | 73% | 0,67 |
| 1 trecho | 539 | 7,9 s (6,6 a 9,6) | 55% | 0,55 |
| sem trecho, só a pergunta | 210 | 0,78 s (0,71 a 0,85) | 0% | 0,00 |

A linha sem trecho não é estratégia candidata, porque sem trecho as regras 2 e 3 do prompt mandam recusar. Ela existe para medir a máquina perto da origem. As estratégias se comparam pelo tempo até o primeiro token. O que descreve a máquina é outro número: ajustando uma reta do tempo contra os tokens novos (prompt menos instruções do sistema), nas 120 chamadas juntas, o **custo por token novo é de 22,0 ms (±0,7 ms, 95%)** e o **custo fixo é de 0,17 s (±0,52 s)**. O tempo cresce em linha reta com o prompt: o custo por token novo mediano fica entre 21,1 e 21,7 ms de 360 a 1.280 tokens novos, em todas as estratégias com trecho. O custo fixo se reporta em três níveis, do mais forte para o mais fraco:

1. **O teto observado, sem modelo de regressão.** Uma chamada com só 30 tokens novos levou 0,78 s de mediana, então o custo fixo não passa disso.
2. **A estimativa robusta:** 0,17 s ±0,27 s pelo erro-padrão HC1 (White, com correção n/(n-2)). É o intervalo correto aqui, porque a variância não é constante: a raiz do erro quadrático médio em torno da reta é de 79 ms na linha sem trecho e de 1,3 a 2,4 s nas outras, e o mínimo quadrado comum supõe variância igual.
3. **Por que o HC1 sai mais estreito que o comum (±0,52 s)**, o que é incomum: os pontos que mais pesam no intercepto, os da linha sem trecho, são justamente os de menor variância. O intervalo comum espalha neles o ruído das outras linhas, e o HC1 não.

Os três são coerentes: 0,78 s menos 30 tokens a 22 ms dá cerca de 0,12 s de custo fixo implícito, dentro do intervalo.

A primeira rodada, sem a linha sem trecho (11h57, CSV `dados/latencia/contexto-local-2026-10-25-115726.csv`, 96 chamadas), deu custo fixo de -1,2 s (±2,5 s). Com todos os pontos longe da origem, aquele intervalo era mais largo que o orçamento inteiro de 2 s e o custo fixo ficava indeterminado; foi isso que motivou a linha sem trecho. Parte do ganho é da própria rodada da tarde, menos ruidosa: só com as quatro estratégias dela, a reta já dá custo fixo de 0,22 s (±0,87 s); a linha sem trecho estreita isso para ±0,52 s e, sobretudo, mede o ponto perto da origem em vez de extrapolá-lo. Entre as duas rodadas, página e cobertura são idênticas pergunta a pergunta, porque dependem só da recuperação, e o tempo mudou: 4 trechos deram 38,5 s de manhã e 28,3 s à tarde. O custo por token também varia entre rodadas: a mediana por chamada foi de 28 a 29 ms de manhã e de 21 a 22 ms à tarde, em todas as estratégias (a inclinação de 34,3 ms da reta da manhã vem casada com o custo fixo indeterminado e não serve de comparação). A causa provável é carga e temperatura da CPU, que não foram registradas. Por isso se reporta a faixa e não um número único, e a conclusão abaixo vale nas duas pontas.

"Página canônica no prompt" e "cobertura da referência" são condições necessárias, não medida de acerto: se o fato não chega ao modelo, as regras 2 e 3 do prompt mandam recusar. O `avaliar` não serve aqui, porque suas métricas vêm da recuperação, que não muda quando muda o prompt. A qualidade do texto gerado continua com o julgamento das cinco classes.

**O número que decide, na CPU.** Pela reta da tarde (0,17 s fixos e 22,0 ms por token), o orçamento de 2 s do TTFA, gasto só com o primeiro token, compraria cerca de **80 tokens de prompt novo**; com o custo por token mediano da manhã (cerca de 29 ms), cerca de **70**. As instruções do sistema, 180 tokens, são sempre as mesmas e podem vir do cache de prefixo, então não são elas que estouram o orçamento. Quem estoura é o conteúdo: **um prompt de um único trecho tem cerca de 360 tokens novos** (trecho, pergunta e marca; mediana medida de cerca de 358 nas duas rodadas), de quatro a cinco vezes o orçamento; com um trecho só, o primeiro token sai entre 7,9 e 10,1 s. Nenhuma estratégia de prompt que ainda fundamente a resposta cabe aí, e por isso o eixo do prompt está encerrado.

**Na nuvem: as mesmas estratégias, as mesmas perguntas.** Medido no Groq com a chave gratuita do projeto, em 25/10/2026 entre 21h54 e 22h36, com a mesma semente, a mesma marca única e a mesma ordem sorteada; 120 chamadas por modelo, nenhum erro, nenhum tempo esgotado. CSVs em `dados/latencia/contexto-groq-*-2026-10-25-2*.csv`. A chave não alcança os dois modelos Llama do catálogo (`404 model_not_found`), então as células são as que ela alcança. Uma não raciocina e tem tamanho conhecido (`allam-2-7b`, 7B). Outra tem o raciocínio desligado (`qwen/qwen3.8-27b`, 27B, em preview). A terceira raciocina (`openai/gpt-oss-20b` com `reasoning_effort: "low"`); nela se medem dois tempos: o primeiro token de qualquer tipo, que marca o fim da leitura do prompt porque o raciocínio não começa antes dela, e o primeiro token de conteúdo, que é o que o motorista percebe.

| Modelo | 4 trechos | 1 trecho | Sem trecho | Custo fixo (HC1) | Custo por token novo (HC1) |
|---|---|---|---|---|---|
| Qwen2.5 1,5B na CPU (tarde) | 28,3 s | 7,9 s | 0,78 s | 0,17 s ±0,27 | 22,0 ms ±0,5 |
| `allam-2-7b` | 0,63 s | 0,41 s | 0,38 s | 0,46 s ±0,04 | 0,15 ms ±0,04 |
| `qwen/qwen3.8-27b`, sem raciocínio | 0,64 s | 0,35 s | 0,44 s | 0,55 s ±0,19 | 0,11 ms ±0,25 |
| `gpt-oss-20b`, primeiro token de qualquer tipo | 0,58 s | 0,38 s | 0,40 s | 0,39 s ±0,04 | 0,16 ms ±0,06 |
| `gpt-oss-20b`, primeiro token de conteúdo | 0,63 s | 0,43 s | 0,44 s | 0,43 s ±0,04 | 0,16 ms ±0,06 |

Os tempos são medianas do primeiro token. Página canônica e cobertura são idênticas às da CPU em todas as células, porque dependem só da recuperação. A contagem de tokens não se compara entre linhas: cada modelo conta com o próprio tokenizador (os 4 trechos dão de 1.075 a 1.655 tokens novos, conforme o modelo).

**Situação de cada modelo no catálogo da Groq consultado em 25/10/2026, e o que isso permite concluir.** Só o `openai/gpt-oss-20b` aparece como modelo de produção. O `qwen/qwen3.8-27b` aparece como preview, que o próprio catálogo diz poder sair do ar com pouco aviso. O `allam-2-7b` responde à chave mas não aparece na página do catálogo. Por isso a conclusão abaixo se apoia no `gpt-oss-20b`, e os outros dois entram como corroboração rotulada: um resultado deste trabalho não pode depender de um modelo em preview de um fornecedor. O `allam-2-7b` tem ainda uma restrição própria: contexto de 4.096 tokens. O prompt de 4 trechos cabe hoje (mediana de 1.885 tokens de prompt nele, máximo observado de 2.192), mas quebraria se os trechos crescessem.

O que a tabela mostra:

- **O custo por token cai duas ordens de grandeza**, de 22 ms na CPU para 0,11 a 0,16 ms. Na nuvem ele quase não se distingue do ruído: o R² fica entre 0,01 e 0,29, e no qwen o intervalo inclui zero. Por isso o número da nuvem que decide é o próprio tempo, não a inclinação.
- **Quem domina na nuvem é o custo fixo, de 0,39 a 0,55 s.** Ele não é a ida e volta pela rede: é tudo o que não cresce com o prompt novo (rede, fila e escalonamento do provedor, a leitura das instruções do sistema e o primeiro passo de geração), e não se lê como tempo de rede. A cauda aparece no p90, que vai a 1,2 s no qwen; a causa provável é fila do provedor, não medida.
- **O primeiro token cabe com folga no orçamento de 2 s do TTFA, inclusive na estratégia atual de 4 trechos**: mediana por volta de 0,63 s nos três modelos, p90 de 0,74 a 1,23 s. O TTFA soma a isso a geração da primeira frase e a síntese de voz, que esta célula não mede; o `ttfa` com a nuvem ligada, logo abaixo, fecha a conta. Na nuvem, encolher o prompt não compra nada que importe, e a fundamentação de 4 trechos fica sem custo de latência relevante.
- **O TTFA com a nuvem ligada fica em 0,91 s, menos da metade do orçamento.** Medido em 26/10/2026, às 0h35, com a bancada de latência (`npm run latencia -- --voz --dominio manual --pausa-ms 25000`), servidor com `gpt-oss-20b` em `low` na Groq e voz Piper, prompt de 4 trechos: das 24 perguntas do manual no DEV, 17 foram respondidas pelo manual (as outras 7 o roteador recusa, igual na rodada sem LLM, e saem em cerca de 100 ms). Nessas 17, a mediana do `ttfa_artigo` é **914 ms** (p90 1.080 ms, máximo 1.205 ms; p90 por interpolação, o mesmo estimador que a bancada imprime). Ela se decompõe em três partes, dadas pela mediana de cada uma (somam 884 ms e não 914, porque mediana não soma). O primeiro token de conteúdo, contado do comando reconhecido e portanto já com a recuperação, leva **607 ms** (p90 795), em linha com os 0,63 s que a célula de fronteira mediu para o mesmo modelo e a mesma estratégia. A primeira frase fica pronta **32 ms** depois (p90 44). O Piper leva **245 ms** para sintetizá-la (p90 309). O primeiro token é dois terços do TTFA. A alavanca de cortar a primeira frase mais cedo, que `src/conversa/frases.js` faz entre 12 e 160 caracteres, atua só sobre os 245 ms da síntese, porque montar a frase já custa 32 ms: no limite, uma frase tão curta quanto a citação da página (151 ms de síntese, ADR 4b) economizaria cerca de 100 ms. A pausa de 25 s entre perguntas, fora do tempo medido, existe porque cada pergunta gasta mais de 2.000 tokens e a chave gratuita tem 8.000 por minuto; nenhuma das 17 que chamaram o LLM levou 429 (todas têm primeiro token, e o máximo, 1.089 ms, exclui uma espera de nova tentativa). CSV em `servidor/dados/latencia/latencia-2026-10-26-003458.csv` (fora do git).
- **O raciocínio do gpt-oss em `low` atrasa o conteúdo em cerca de 44 ms**: é a diferença entre as medianas dos dois tempos (de 42 a 54 ms por estratégia). Chamada a chamada, a mediana da diferença é de 33 ms (de 25 a 40 por estratégia).
- **O ganho não vem de modelo menor.** Os modelos da nuvem são maiores que o 1,5B da CPU (7B denso no `allam`, 27B no `qwen`; o `gpt-oss-20b` é de mistura de especialistas e ativa cerca de 3,6B por token, ainda acima de 1,5B). A diferença vem de onde e de como a inferência roda (hardware, software de serviço e quantização do provedor), que esta medida não separa.

O limite real da chave gratuita é de 8.000 tokens por minuto (6.000 no `allam-2-7b`), lido nos cabeçalhos `x-ratelimit-*`. Isso dá umas cinco perguntas de 4 trechos por minuto. As rodadas levaram de 19 a 23 esperas por HTTP 429 em cada estratégia com trecho, e nenhuma na sem trecho (contadas no resumo da ferramenta, guardado ao lado de cada CSV como `-resumo.txt`; as três rodadas são anteriores à coluna `repeticoes`); a espera fica fora da medida. Para a demonstração com um motorista basta; para mais usuários, o limite é de vazão e não de latência. E ele reforça o desenho em camadas: o caminho sem geração, que é o principal, não tem limite de vazão nenhum, então o limite só alcança a minoria das perguntas, as abertas, que acionam o LLM.

**O que se mantém do offline-first.**

- **Recuperação local, sem rede e sem chave**: BM25 com vocabulário. A busca vetorial continua opcional. Desde 26/10/2026 ela também roda local (`multilingual-e5-small` quantizado, `ferramentas/embeddings-local.py`), mas com a fusão híbrida a confiança heurística descalibra (comentário em `manual.js`), então o híbrido só entra com LLM no circuito.
- **O caminho sem geração é o principal.** Com voz, `ttfa_artigo` mediano de 152 ms no DEV inteiro e de 153 ms no manual, já com a fala de citação da página (ADR 4b; era 161 ms com o trecho bruto), citando a página canônica em 32 das 35 perguntas do DEV que têm página no gabarito (manual e símbolos).
- **O áudio é local**, pelo Piper (ADR 4b).

**O que não se mantém.**

- **Geração local em CPU não é caminho de produção neste trabalho.** Fica como linha de base comparativa, com o custo medido.
- **O telefone não foi medido.** A decisão 4 da ADR 11, medir em vez de assumir, continua valendo para ele. Geração no telefone fica como trabalho futuro ligado à IC no Edge4AI, onde o eixo é hardware (NPU ou GPU do SoC) e quantização, e não prompt.
- **A acurácia do modelo pequeno lendo o trecho não está medida de forma sistemática.** O que existe é a bateria de 22/10, em que o ajuste do prompt consertou 5 de 6 casos. A medida de verdade é o julgamento das cinco classes.

**Consequência para o desenho.** O LLM passa de componente a **camada opcional com custo medido**, acionada só para pergunta aberta. Quando ela é acionada, roda na nuvem: o provedor padrão do servidor é `nenhum` (sem LLM, a pergunta do manual responde citando a página) e, ao ligar `LLM_PROVEDOR=groq`, o modelo padrão da Groq é `openai/gpt-oss-20b` com `reasoning_effort: "low"` (antes era `llama-3.3-70b-versatile`, que responde 404 para a chave do projeto), com o prompt de 4 trechos sem mudança. A geração exige rede. Recuperação, caminho sem geração e voz continuam locais.

**Armadilha de medição, registrada porque quase contaminou o resultado.** Prompts que compartilham prefixo enganam a medida. O prompt de 1 trecho é o começo exato do de 4, e medido logo depois o Ollama reaproveitou a parte já lida e devolveu 0,8 s, o equivalente a 0,9 ms por token, impossível nesta CPU. Uma marca única no início de cada mensagem e ordem de estratégia sorteada resolvem. Vale para qualquer medição de latência de LLM com prompts aninhados. Também não se confia no `prompt_eval_duration` do próprio Ollama para prompt longo: ele relatou 2 a 6 s quando o relógio do cliente e o log do servidor davam 24 a 30 s. Mede-se pela chegada do primeiro pedaço, no cliente. O aviso de cache da ferramenta, abaixo de 5 ms por token, vale só para a CPU; na nuvem a leitura real é de 0,15 ms por token e o aviso dispararia em toda chamada sem significar nada.

### ADR 12. "Não entendi" é diferente de "não está no manual"

**Contexto.** Com ruído sintético pesado, o roteamento do manual cai de 71% para 23% e a recusa "sobe" de 79% para 87% (`npm run robustez`, dev, 26/10/2026). As duas coisas são a mesma: a pergunta mal ouvida perde cobertura e o sistema responde que aquilo não está no manual. Para o motorista isso é falso, e é o pior tipo de falso, porque ensina que o manual não cobre algo que ele cobre. O certo seria pedir para repetir. Parte da queda vem de falta de redundância: a pergunta de manual tem 3,1 termos de conteúdo contra 5,3 da de símbolos, e no pesado perde 43% deles contra 39%. Pergunta curta não tem termo de sobra para perder, e é nela que pedir repetição vale mais.

**Decisão.** A recusa ganha dois ramos, decididos por dois sinais independentes.

| | confiança do ASR alta | confiança do ASR baixa |
|---|---|---|
| **domínio cobre** | responde | responde, e o registro marca para auditoria |
| **domínio não cobre** | "não está no manual" | "não entendi, pode repetir?" |

O sinal do ASR já existe e já chega ao servidor: o `TranscriptionResult` do DAT traz `confidence` de 0,0 a 1,0, ou -1,0 quando não sabe (ADR 2), e a mensagem `pergunta` do protocolo v1 leva `confianca_asr`, que o servidor lê e grava no banco e no CSV. Nenhum domínio usa o valor ainda. **O ramo fica desligado até haver áudio real dos óculos**, porque o limiar só se calibra na distribuição de `confidence` do reconhecedor de verdade (kanban, cartão de WER por condição), e com -1,0 o ramo cai sempre em "não está no manual", que é o comportamento de hoje.

**A metade lexical, medida e reprovada.** A hipótese era que palavra mal ouvida fica a uma ou duas edições de um termo que o sistema conhece ("calibrage" e "calibragem"), e pergunta fora de escopo fica longe de tudo. As regras foram commitadas antes da medida (`src/busca/malOuvido.js`, 210fc54): palavra de 4 letras ou mais, ausente do léxico do sistema (manual e os quatro arquivos de dados, 6.785 palavras), a 1 edição de algum termo até 6 letras, a 2 a partir de 7. Medido no dev com `npm run mal-ouvido`, 30 sementes:

- Nas perguntas dentro do escopo que o ruído fez recusar, o detector marca 100% no leve (81 de 81), 100% no médio (106 de 106) e 99,8% no pesado (400 de 401). **Este número é circular**: o ruído foi gerado por regras que produzem exatamente distâncias de 1 e 2, então ele mede o gerador tanto quanto o detector.
- **Nas perguntas fora de escopo limpas que o sistema recusa, o detector marca 8 de 11, 73% de alarme falso.** Este número não tem circularidade nenhuma, e reprova a regra. Palavra comum do português fica a uma edição de alguma palavra do manual: "posso" e "possa", "troco" e "troca", "hoje" e "home", "copa" e "capa". O léxico do manual é grande demais para a distância de edição separar alguma coisa.

O conserto plausível é marcar só a palavra que não existe em português e fica perto de um termo do domínio, o que pede um dicionário geral da língua. Ele não foi testado aqui: ajustar a regra olhando as mesmas 11 perguntas seria afinar o detector no dev que o reprovou. Se for tentado, as regras novas vão para o git antes da medida, como estas foram.

**Consequência.** O sinal que decide o ramo é a `confianca_asr`, não o léxico. A ferramenta de medida e o detector ficam no repositório como registro do resultado negativo e como base para a variante com dicionário. A validação, de qualquer variante, depende de áudio dos óculos.

**A variante com dicionário, como correção e não como ramo (29/10/2026).** No teste de voz com o celular, o reconhecedor do Android transcreveu "pneu" como "pleu", "eu" e "túnel", e "luz de pneu" virou a luz do câmbio. É o canal de erro que o ruído sintético nunca produziu: troca de palavra de conteúdo, às vezes por outra palavra real. A regra foi commitada antes da medida (`src/busca/correcaoAsr.js`, b6fe2de): palavra de 4 letras ou mais, sem dígito, fora do léxico do sistema **e fora de um dicionário geral do português** (`dados/dicionario-pt.txt.gz`, 382 mil palavras das legendas do OpenSubtitles), trocada pelo termo do léxico mais perto (1 edição até 6 letras, 2 a partir de 7) só quando esse termo é o único a essa distância. "eu" e "túnel" são palavras e ficam de fora por construção, porque trocá-las sem contexto estragaria "eu vi" e "o túnel". Ela corrige; não decide entre "não entendi" e "não está no manual", e o ramo da tabela continua desligado. Medido no dev (`node ferramentas/correcao-asr.mjs`, busca lexical, sem LLM):

- Gabarito limpo: 0 de 62 perguntas com troca. Fora de escopo limpas: 0 de 14, contra 8 de 11 do detector sem dicionário. O dicionário resolve o que reprovou a regra anterior.
- Transcrições reais do Whisper sob ruído rosa (`dados/asr`, voz Piper, 992 transcrições de 62 perguntas em 6 condições): 131 com troca; 20 passam de erradas a certas e 2 de certas a erradas ("facotar" virou "adotar" em G085, a 5 e a 0 dB). Saldo de 18; as outras 109 trocas não mudam o resultado ("watch" vira "latch", por exemplo, sem efeito).
- Custo: 244 ms na carga do servidor e 0,24 ms por pergunta.

Entra no servidor na entrada do turno (`criarDialogo`, porque a pendência e a continuação vão direto ao domínio), antes de qualquer domínio. O texto do reconhecedor continua gravado em `pergunta`; o corrigido vai em `pergunta_combinada`. Fica para depois: "eu" e "túnel" só se corrigem com contexto (luz, roda ou pressão na frase), o que é outra regra e outra medida; e a medida com o reconhecedor do Android, que é o do produto e não o Whisper, depende de áudio gravado no carro.

### ADR 13. Disponibilidade é requisito de segurança, não nota de robustez

**Data.** 29/10/2026.

**Contexto.** Até 29/10 o servidor escutava em todas as interfaces sem autenticação, e um único pedido HTTP com `Host` malformado derrubava o processo: o `new URL` lançava fora de `try` num handler assíncrono, e o Node 22 encerra o processo em rejeição sem tratamento. Qualquer aparelho da mesma rede o tirava do ar, antes de qualquer checagem.

**Por que é de segurança.** Num assistente veicular a pergunta que mais importa chega na pior hora: a luz vermelha acendeu. Um sistema que um pedido malformado derruba pode estar fora do ar exatamente nesse momento, e o motorista não tem como saber disso até perguntar. Disponibilidade aqui é propriedade de segurança derivada do domínio, do mesmo jeito que "nunca deixar o motorista em silêncio".

**Decisão.**
- Nenhuma entrada de rede derruba o processo: o que pode lançar ao ler a requisição fica em `try` e vira 400.
- Acesso de fora da máquina só com `Authorization: Bearer <API_TOKEN>`; sem token definido, de fora nada passa (`src/acesso.js`). `Origin` de outro site é recusado e `Host` de fora pelo loopback (DNS rebinding) exige token.
- O token viaja em texto claro em `ws://`. Em rede doméstica isso é aceitável; em rede institucional ele é descartável e se troca depois de cada teste (README, "Quem pode acessar").

**Consequência.** Toda rota nova herda a regra de acesso porque ela vem antes de qualquer rota, e o teste de fiação (`test/acesso.test.js`) falha se a ordem mudar.

### ADR 14. O nome registrado não é o nome do produto, e o protocolo v1 basta

**Data.** 31/10/2026. Fontes relidas nesta data: discussões #209, #211 e #225 do `meta-wearables-dat-android` e a FAQ do toolkit (developers.meta.com/wearables/faq). Completa as ADRs 1 e 10.

**O que as fontes dizem, com as palavras delas.**
- Não há aprovação a esperar. `alexsinkmeta`, 12/10: "there is no server-side Voice Invocation permission or per-app routing allowlist for us to verify. [...] Nothing is pending approval on our end." A permissão entra sozinha ao criar uma versão nova depois de salvar o nome.
- Developer Mode desligado, canal Beta. Em #209 e em #211: "For Beta testing through WDC on Android, turn Developer Mode off in the Meta AI app." O caso que funcionou (`Glass Bridge`, 23/10) estava em canal Beta, Developer Mode off, "Launch with Hey Meta" on.
- Frase e nome. "Hey Meta, open the Electric Secretary app" abriu o app; "start {app}" "does not always behave the same". "Say the app name exactly as it's configured, including spaces". "Names without "AI" in them are recognized more reliably." "the app name in the Developer Center is the keyword the voice service matches, and there's no other naming setting."
- Idioma do lançamento. "English (US) is still the only language we've validated for launch by name." Com nome e frase em coreano a resposta foi o equivalente a "Sorry, this app cannot be launched directly from the glasses"; nos logs, a frase em coreano cai em `outOfDomain` antes de chegar ao casamento de nome.
- Conversa no idioma do usuário. No mesmo caso: "Korean speech recognition and Korean spoken answers inside our app also work." E a Meta: "the Korean-only option that works today is to start your app from the phone and use the Speech capability [...] for the conversation."
- Pergunta solta. Não existe como mandar um "Hey Meta" sem nome nem pergunta geral para o app: o lançamento é por nome, e a pergunta vem depois, dentro do app.

**Decisão 1: o nome registrado.** O nome em Product listing é palavra-chave de reconhecimento em inglês, não marca. "Farol" continua sendo o nome do produto e o que a tela do telefone mostra (`app_name`); o registrado é outro. Critérios: duas palavras comuns do inglês, sem "AI", sem acento, sem marca de terceiro (nada de "Polo" ou "VW", que além disso amarram a camada a um carro), e dizível por falante de português sem dígrafo difícil. Candidatos, na ordem de preferência:

1. **Car Mentor**: duas palavras frequentes, sílabas abertas, nenhum som que o português não tenha.
2. **Dash Guide**: curto e descritivo; o risco é "dash" ser dito como "déch" com sotaque.
3. **Car Manual**: o mais descritivo; o risco é colidir com pergunta comum ("open the car manual") que a Meta AI tente responder ela mesma.

Foi descartado "Farol" como nome registrado: não é palavra inglesa, e o reconhecedor em en-US tende a ouvir outra coisa ("far all", "Pharrell"). A escolha final é do Leo, no Developer Center, e se mede: 20 aberturas por candidato com a frase "Hey Meta, open the {nome} app", contando quantas chegam como `LaunchApp`. Versões são imutáveis (ADR 1): o nome entra antes de criar a versão.

**Decisão 2: o protocolo v1 basta, e não se faz v2.** Como os óculos transcrevem no próprio aparelho e a conversa pode ser em pt-BR, o app manda **texto** na mensagem `pergunta`, que é o que o protocolo v1 já faz (com `confianca_asr` vindo do `TranscriptionResult`). Áudio chegando ao servidor só existe na perna HFP da ADR 2, que fica como seguro e não como caminho de produção. A interação é em duas etapas: abre pela voz em inglês, pergunta em português.

**Ressalvas registradas.**
- O Speech é experimental e, nas palavras da Meta, "available in the development and beta release channels only, so you can build and test with it, but apps that use it can't be published yet." Somado a "We haven't announced plans to open publishing to the public app stores for developers yet" (#211, 15/10), isto é limitação declarada do TCC, e não impede nada do que ele mede.
- A qualidade do Speech em pt-BR com termos automotivos é desconhecida. Medir é experimento próprio, com o mesmo corpus da ADR 12 ("pneu", "pleu"), quando houver óculos à mão.
- O interruptor "Launch with 'Hey Meta'" no app Meta AI precisa estar ligado; desligado, "the command is heard, nothing launches".
- **Developer Mode e voz não convivem.** O `CameraAccess` testado hoje roda em Developer Mode; o espeto da voz troca para canal Beta e perde esse caminho enquanto durar.
- **País.** A FAQ diz que só desenvolvedores em "AI glasses supported countries" têm "the full capabilities of the toolkit, including the Wearables Developers Center". O Brasil aparece na lista de países da página de ajuda da Meta pelo trecho que o buscador indexou em 31/10; a página em si só abre com JavaScript e não foi lida inteira. A discussão #225, que pergunta o que funciona fora da lista, tem 1 comentário e nenhuma resposta da Meta. Conferência definitiva, a cargo do Leo: se o Wearables Developer Center abre e aceita criar canal Beta na conta dele, o bloqueio por país não existe para este projeto.

**Emenda de 04/11/2026: "abre em inglês, pergunta em português" não funciona pelo Speech.** O mesmo relato de 23/10 em #209 que esta ADR cita (`Glass Bridge`) tem um parágrafo que passou na leitura de 31/10: "DAT Speech transcribes in the Meta AI interaction language (English setting → "클로드야" comes back as "Claudia."), and `SpeechConfiguration` / `SpeechStartRequest` have no locale field. So even "launch in English, then talk in Korean" isn't possible today." Em 29/10, `alexsinkmeta` confirmou: "Speech recognition follows the Meta AI interaction language, so switching to English for launch does not meet your need for Korean speech recognition afterward." E em #224 (27/10): o Speech "should not be relied on in a production build", e a alternativa indicada é capturar o microfone dos óculos por HFP e passar o áudio a um reconhecedor próprio.

O que muda na Decisão 2, com o Meta AI num idioma só por vez:
- **Meta AI em inglês:** o lançamento por nome funciona, e o Speech transcreve a pergunta em português como se fosse inglês. A pergunta tem de ir pela perna HFP da ADR 2, com o reconhecedor pt-BR do Android, e a perna HFP deixa de ser só seguro.
- **Meta AI em português:** o Speech deve transcrever em português, e o lançamento por nome em pt-BR não foi validado por ninguém (o coreano cai em `outOfDomain`). Se falhar, abre-se o app pelo telefone, que é a opção que a Meta deu para o coreano, e o gatilho deixa de ser hands-free.

O protocolo v1 continua bastando nos dois casos, porque nos dois o texto sai no telefone (Speech ou reconhecedor do Android) e o servidor recebe `pergunta` em texto. O que fica em aberto é qual das duas metades do gatilho o TCC entrega, e isso se mede nos óculos no primeiro contato: com o Meta AI em português, (1) "Hey Meta, abra o {nome}" chega como `LaunchApp`? (2) o Speech devolve a pergunta em português? Com o Meta AI em inglês, (3) o Speech devolve uma pergunta em português como texto em inglês, como no relato coreano? Entra no T5 e no T6 do plano de validação (adendo de 04/11), com a sonda (3) antes do corpus.

## 4. Componentes

### 4.1 App Android, Kotlin

| Módulo | Responsabilidade |
|---|---|
| `dat/DatBootstrap` | `Wearables.initialize`, registro, descoberta, ciclo de vida da `DeviceSession`, política de retry |
| `dat/VoiceInvocationGateway` | stream de invocações, `isVoiceInvocationsIntent`, resposta única por invocação |
| `dat/DeviceTelemetry` | `batteryLevel`, `chargingState`, `donState`, `hingeState`, `thermalLevel` |
| `voz/EntradaDeVoz` | porta, com `EntradaSpeechDAT` e `EntradaHfpAndroid` |
| `voz/SaidaDeVoz` | porta, com `SaidaStreamHttp` (servidor), `SaidaVoicebox` e `SaidaTtsAndroid` |
| `dialogo/MaquinaDeTurno` | orquestra escuta, pensamento, fala e interrupção |
| `rede/ClienteDialogo` | WebSocket com o servidor, reconexão, fila |
| `telemetria/Cronometro` | marcos e CSV |

Pontos de atenção que vêm direto dos relatórios:

- Conceder `BLUETOOTH_CONNECT` **antes** de `Wearables.initialize()`. `alexsinkmeta` reconheceu em #92 que o guia de início e o sample CameraAccess são inconsistentes nesse ponto.
- Declarar **e** conceder `BLUETOOTH_SCAN`. Sem ela, a detecção falha em silêncio e tudo o mais reporta saudável (#130, atribuído a engenheiro da Meta na issue #144).
- Esperar `RegistrationState.REGISTERED` antes de seguir; `startRegistration()` é fire and forget. Timeouts sugeridos por `alexsinkmeta` em #176: 10.000 ms para resolver o dispositivo, 15.000 ms para `session.start()`.
- Não chamar `startRegistration()` quando o estado já é `REGISTERED` (#190, referência à #177).
- **A permissão de câmera é redefinida a cada reinstalação do app** (#188). No ciclo de desenvolvimento isso vai acontecer todo dia; preveja uma tela de diagnóstico que mostre o estado real de tudo.
- Se aparecer `START_ERROR_DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED`, o contorno conhecido é desligar e religar o Developer Mode em Meta AI > Settings > App Info, com os óculos no rosto (#188).
- Os óculos desabilitam a câmera quando não estão no rosto, e um par dobrado transmite frames verdes com a sessão dizendo STREAMING (#81, #130). Com `donState` na 1.0 isso finalmente é detectável; use-o para dar mensagem decente ao usuário.

### 4.2 Servidor

**Adendo de 05/11/2026.** O servidor foi feito em Node 22 (ESM, `servidor/`),
e não em Python com FastAPI. O protocolo vigente é o v1 da ADR 14: mensagem
`pergunta` em texto, e respostas `parcial`, `resposta`, `audio`, `alerta`,
`fim` e `erro`. A fonte da verdade é `aplicativo/.../protocolo/Protocolo.kt`,
junto com `servidor/src/conversa/`, e não a tabela abaixo, que é o desenho
de 16/10. Os endpoints auxiliares de hoje estão em `servidor/src/servidor.js`.

Desenho original: Python com FastAPI. Responsabilidades: manter o diálogo, recuperar do manual, chamar o LLM, sintetizar e devolver áudio em pedaços, e registrar métricas.

Contrato principal, WebSocket `/ws/dialogo`, mensagens JSON com campo `tipo`:

| Direção | `tipo` | Carga |
|---|---|---|
| app para servidor | `inicio_turno` | `id_turno`, `t_fim_fala_ms`, `origem` (`speech_dat` ou `hfp`) |
| app para servidor | `texto_final` | `id_turno`, `texto`, `confianca` |
| app para servidor | `audio_chunk` | `id_turno`, PCM 16 bits base64, `taxa` |
| app para servidor | `interromper` | `id_turno` |
| servidor para app | `parcial_resposta` | `id_turno`, `texto` |
| servidor para app | `audio_chunk` | `id_turno`, `seq`, áudio base64, `formato` |
| servidor para app | `fim_resposta` | `id_turno`, `fonte` (seção do manual), `metricas` |
| servidor para app | `erro` | `id_turno`, `codigo`, `mensagem` |

Dois endpoints auxiliares: `GET /saude` e `POST /tts/experimento` para rodar comparação de provedores de TTS sem o app, útil para gerar dados de latência em bancada.

---

## 5. Máquina de estados do turno

```
            LaunchApp recebido
                   |
                   v
   [ACORDANDO] --> sobe sessao e capacidades, saudacao curta ja em A2DP
                   |
                   v
   [ESCUTANDO] --> parciais na interface
                   |  fim de fala (isFinal ou VAD)
                   v
   [PENSANDO]  --> recuperacao e primeiro token
                   |  primeiro byte de audio
                   v
   [FALANDO]   --> reproduz em pedaços
                   |                      \
                   |  fim                  \  double tap (Select)
                   v                        v
   [ESCUTANDO]                          [INTERROMPIDO] --> [ESCUTANDO]
                   |
                   |  inatividade
                   v
   [OCIOSO]    --> mantem sessao aquecida por uma janela, depois libera
```

Sobre a janela de ociosidade há um dado empírico útil de #130: `stonedjewog` mantém o stream aquecido por 60 s depois de uma resposta e a sessão ociosa por até 10 minutos, e relata que uma pergunta de acompanhamento 60 s depois chega à câmera em **0,96 s** no stream já aberto. Para voz o custo de manter aquecido é menor que para vídeo, mas `Speech` consome bateria e a documentação recomenda rodar só quando necessário. Parametrize a janela e meça.

---

## 6. Tratamento de erro por enum do DAT

Trate cada um explicitamente, com mensagem ao usuário e ação. Não colapse em "erro ao conectar", que é o que a comunidade mais reclama: em #130 `GBazzoni` gastou três rodadas de depuração porque `SESSION_ENDED_BY_DEVICE` e `NO_ELIGIBLE_DEVICE` são a mesma frase para cinco causas diferentes.

| Erro | Causa provável | Ação no app |
|---|---|---|
| `NO_ELIGIBLE_DEVICE` | óculos fora do rosto, `BLUETOOTH_SCAN` ausente, rota SCO aberta, bond duplicado, ou falha de plataforma | consultar `donState`; pedir para vestir os óculos; conferir permissões; derrubar SCO antes de recriar |
| `SESSION_ENDED_BY_DEVICE` | mesma família | retry com backoff de 8 s e 20 s, e diagnóstico na tela |
| `START_ERROR_DEVICE_UNAVAILABLE` | visto na 1.0 em #183 sem causa estabelecida | retry limitado e orientar o reset de registro de #190 |
| `START_ERROR_DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED` | reinstalação do app durante o desenvolvimento (#188) | instruir o toggle de Developer Mode |
| `INSUFFICIENT_SDK_VERSION` | novo na 1.0 | pedir atualização do app Meta AI e do firmware |
| `DWA_OUT_OF_STU_RANGE` | novo na 1.0, **aviso não bloqueante** | registrar e seguir |
| `SpeechError` e `SpeechState` parados | inatividade, timeout ou desempenho, **sem erro** | rearmar a capacidade automaticamente |
| `VoiceInvocationError` | nove valores, entre eles `CHANNEL_NOT_CONNECTED` e `INVALID_ACTION_MESSAGE_PROTO` | registrar; não responder duas vezes é inofensivo, não responder nunca não é |

---

## 7. Riscos e contingências

| Risco | Probabilidade | Impacto | Contingência |
|---|---|---|---|
| Invocação por voz não funciona em português | alta, pelo caso coreano de #209 | médio | gatilho em inglês e conversa em português pela perna HFP, porque o Speech segue o idioma do Meta AI e não tem campo de idioma (emenda de 04/11 à ADR 14); vira resultado do trabalho |
| Capacidade Speech não suporta pt-BR | média, não documentado | médio | `EntradaHfpAndroid` com STT próprio |
| Brasil fora dos países suportados | média, nunca respondido | **crítico** | testar antes de tudo; se falhar, o TCC migra para avaliação com MockDeviceKit mais hardware em região suportada, e o recorte passa a ser a arquitetura e a limitação regional |
| Speech abre HFP e derruba a saída para mono | média | médio | aceitar mono, ou migrar para áudio no stream de câmera, que não usa HFP |
| APIs beta mudam no meio do trabalho | alta | médio | fixar versões no Gradle, registrar no texto, não atualizar durante a coleta |
| Segundo domínio custar mais do que o esperado | baixa | baixo | é resultado, não falha: significa que a camada vazava acoplamento, e o texto diz onde |
| Roteador errar o domínio | média | médio | medir separado no gabarito; com dois domínios bem distintos o erro deve ser raro |
| Developer Center não libera release channel | média, ver #182 e #163 | alto | Developer Mode cobre tudo menos voice invocation; nesse caso o gatilho vira botão e o trabalho reporta a limitação |
| Latência acima do alvo | média | baixo | é resultado, não falha, desde que decomposta |

---

## 8. Fases de entrega

A ordem segue as três regras de viabilização que você já escreveu no canvas, e elas estão certas: validar a resposta primeiro em texto e depois em voz; rodar primeiro no computador, depois no aplicativo, por fim nos óculos; e gravar um conjunto fixo de perguntas em áudio para testar sempre nas mesmas condições.

A terceira é a mais subestimada das três. Um corpus fixo de áudio é o que permite comparar duas configurações sem que a variação da sua própria fala entre na medição, e é o que torna a coleta repetível depois de qualquer mudança de versão. Grave esse corpus na Fase 1 e nunca mais regrave.

**Fase 0, diagnóstico, antes de qualquer código de produto.** T1 a T3 do plano de validação. Se T1 falhar, pare e reavalie o recorte com o orientador antes de investir semanas.

**Fase 1, só texto, no computador.** Servidor, as duas fontes de dados, gabarito e acurácia. Entrada por teclado, saída por texto. Nenhum óculos envolvido. Aqui você já responde metade da pergunta de pesquisa, a de acurácia, e ela não depende de nada da Meta. Grave o corpus fixo de áudio ao final desta fase.

**Fase 2, voz no computador.** Acrescente STT e TTS no laço, alimentados pelo corpus gravado. Primeira medição de latência, em ambiente controlado, comparando os provedores. Ainda sem óculos.

**Fase 3, aplicativo no telefone.** Porte o laço para o Android, ainda com microfone e alto-falante do telefone. Isto isola problemas de aplicativo de problemas de plataforma de óculos.

**Fase 4, óculos.** Gatilho por voz, entrada e saída pelos óculos, as duas pernas da ADR 2. Aqui entram T4 a T8, e esta fase gera os números que diferenciam o trabalho.

**Fase 5, carro.** Sessão longa, ruído, bateria, interrupção por toque, OBD ligado. Coleta em movimento, com segurança: **o motorista é outra pessoa, ou o veículo está parado**, e isso vai explícito na metodologia.

**Fase 6, o segundo domínio.** Plugue a API do Conect2AI como `ProvedorDeDominio` e **cronometre**. Esta fase é curta de propósito: se ela for longa, o resultado é que a camada não era tão genérica assim, e isso também é resultado. Registre horas, linhas de código, e se latência e acurácia se mantêm.

**Fase 7, imagem.** Captura de foto sob demanda e análise por modelo de visão, conforme a ADR 9. Entra depois da Fase 5 porque depende do laço de voz estável, e **antes** do vídeo, que não entra neste trabalho. Comece pelo T17, que verifica se a foto exige stream: a resposta muda o desenho inteiro desta fase.

**Vídeo: fora.** O faseamento do canvas, voz depois imagem depois vídeo, está certo, e este trabalho para na imagem. Transmissão contínua é onde está toda a dor documentada, e ela não cabe no prazo.

---

## 9. O que ainda precisa ser confirmado no código

Marquei no esqueleto com `// CONFIRMAR`. Três itens:

1. **A assinatura exata da capacidade Speech.** A documentação descreve o comportamento e diz que a capacidade é vinculada à sessão, mas não achei a página de referência da API em acesso público. Por analogia com Motion (`addMotion` e `removeMotion`) e Inputs (`addInputs` e `removeInputs`), o esperado é `session.addSpeech(...)` e `removeSpeech()`, com fluxos `state`, `errors` e um de transcrições. Confira no AAR ou na referência Android antes de compilar.
2. **A versão corrente.** O CHANGELOG datou a 1.0.0 em 24/09/2026; desenvolvedores relatam **1.0.1** em uso (#209) e o README do repositório ainda mostrava 0.9.0 na leitura por página. Fixe a versão que o Maven Central realmente resolver e registre no TCC.
3. **Se Speech abre HFP.** Teste T7. É o item que mais muda o produto.

---

## 10. Métricas, gabarito e naturalidade

O canvas define quatro eixos de avaliação: latência por etapa, consumo de recursos, acurácia contra o gabarito e naturalidade de 1 a 5. Os quatro estão certos. Faltam as definições operacionais, que são o que separa um número defensável de um número decorativo.

### 10.1 Latência

Definida na ADR 7, decomposta nos oito marcos, e reportada como **mediana e percentil 95**, nunca só média. A métrica principal é time to first audio, do fim da fala até a primeira amostra audível, porque é o que o motorista sente. O alvo de projeto vem do próprio canvas: abaixo de dois segundos, porque acima de dois ou três o usuário conclui que falhou.

### 10.2 Acurácia contra o gabarito

**Construção do gabarito.** De 80 a 120 perguntas, escritas antes de qualquer implementação, para não enviesar. Cada entrada: pergunta em linguagem de motorista leigo, resposta de referência, fonte canônica (código OBD ou seção e página do manual), e **camada esperada** (determinística ou recuperação).

Três cuidados que valem a nota:

1. **Inclua perguntas sem resposta no manual.** Uma fatia de 15 a 20% de perguntas fora de escopo mede a coisa mais importante do ponto de vista de segurança: se o assistente recusa em vez de inventar. Recusar corretamente conta como acerto.
2. **Escreva as perguntas como um leigo fala**, não como um engenheiro consulta. "Que barulho é esse quando freio" e não "sintomas de desgaste de pastilha".
3. **Varie a formulação da mesma pergunta.** Três formas de perguntar a mesma coisa revelam fragilidade de recuperação que uma forma só esconde.

**Classificação de cada resposta**, por dois avaliadores independentes quando possível, com a divergência reportada:

| Classe | Significado |
|---|---|
| Correta e fundamentada | bate com o gabarito e cita a fonte certa |
| Correta sem fundamento | acerta mas não cita ou cita fonte errada. **Conte separado**: é acerto por sorte |
| Incorreta | diverge do gabarito |
| Recusa correta | não havia suporte e o assistente recusou |
| Recusa incorreta | havia suporte e o assistente recusou |

O número que vai para o resumo do TCC é o de correta e fundamentada. O número que vai para a seção de segurança é o de incorreta, e ele deveria ser próximo de zero para a camada determinística.

### 10.3 Naturalidade

Escala de 1 a 5, com no mínimo 8 a 10 avaliadores ouvindo amostras **em ordem aleatória e sem saber qual provedor gerou cada uma**. Sem cegamento, o resultado mede a sua expectativa, não a naturalidade. Reporte média e desvio por provedor, e diga quantos avaliadores foram.

Comparação que o canvas já desenha bem: ElevenLabs como linha de base de naturalidade em nuvem contra a pilha local. O resultado interessante é a troca entre naturalidade e latência, e ela provavelmente não é linear.

### 10.4 Custo de estender a camada

A métrica de Q5, e a que sustenta a tese do braço extensor. Para cada domínio instanciado, registre:

| Medida | Como obter |
|---|---|
| Linhas de código do provedor | contagem do arquivo do domínio, sem contar testes |
| Linhas alteradas fora do provedor | `git diff --stat` do commit que acrescenta o domínio. **O alvo é zero no aplicativo Android** |
| Horas de implementação | cronometradas de verdade, do início ao primeiro turno respondido |
| Latência se mantém? | TTFA mediano do domínio novo contra o do manual |
| Acurácia se mantém? | gabarito próprio do domínio novo |
| Acerto do roteador | percentual de perguntas enviadas ao domínio certo |

O número que vai para a conclusão é o de linhas alteradas fora do provedor. Se for zero no Android e pequeno no servidor, a camada está provada.

### 10.5 Consumo de recursos

Bateria dos óculos pelo `Device.batteryLevel`, que só existe desde a 1.0.0; bateria do telefone; e, se usar a pilha local, CPU, memória e, se houver, GPU no servidor. Para a pilha local vale registrar o tempo real de síntese dividido pela duração do áudio, que é a métrica padrão da área e permite comparar com números publicados.

---

## 11. LGPD e privacidade

O canvas lista LGPD sobre o áudio como ameaça, e está certo. Num TCC isso costuma virar um parágrafo genérico; aqui dá para fazer melhor, porque a arquitetura tem um argumento real.

**O argumento forte: com a capacidade Speech, o áudio não sai dos óculos.** A documentação oficial afirma que dá para receber transcrições "without sending audio to your app". Ou seja, na perna A da ADR 2, o que trafega é texto, não voz. Isso é minimização de dados por desenho, não por política, e é exatamente o que o artigo 6º da LGPD chama de necessidade. Na perna B, com HFP, o áudio bruto vai ao servidor, e aí o tratamento é outro. **Essa diferença entre as duas pernas é um eixo de comparação que não é técnico e vale uma seção própria.**

Pontos a tratar no texto:

- **Terceiros no carro.** O microfone capta passageiros que não consentiram. O beamforming do HFP ajuda de fato, porque a documentação diz que ele isola a voz de quem usa e reduz bastante outras pessoas, mas isso é mitigação, não solução. Declare a limitação.
- **Base legal e finalidade.** Consentimento do motorista, finalidade específica de responder sobre o veículo, e retenção mínima.
- **Retenção.** Durante a pesquisa você vai gravar áudio para o corpus fixo, e isso é dado pessoal. Diga por quanto tempo guarda, onde, e quem acessa. Se o trabalho envolver outras pessoas como avaliadores ou como motoristas, isso pede termo de consentimento, e dependendo do desenho, comitê de ética. **Confirme com o Ivanovitch cedo**, porque comitê de ética tem prazo e costuma ser o item que atrasa defesa.
- **Imagem muda o peso do argumento, e para pior.** O argumento forte acima vale para áudio na perna com Speech, e **não vale para foto**: a imagem sai do dispositivo e vai ao servidor, por definição. Uma foto do painel pode capturar o para-brisa, a rua, pessoas na calçada e o passageiro. Mitigações que precisam estar no desenho e no texto: capturar **só mediante pedido explícito do motorista**, nunca de forma contínua nem automática; enquadrar e cortar para a região do painel antes de enviar, o que reduz o que trafega e é fácil de justificar; não armazenar a imagem depois da resposta, ou declarar retenção curta; e indicar de forma perceptível que a captura ocorreu, lembrando que o LED de privacidade dos óculos não é exposto ao desenvolvedor, conforme a discussão #54.
- **O caminho local como resposta de privacidade.** A pilha local do Voicebox roda sem mandar nada para fora, e o README do projeto afirma que modelos, dados de voz e capturas não saem da máquina. Isso transforma a comparação nuvem contra local em uma comparação de três eixos, não dois: naturalidade, latência e exposição de dados.

---

## 12. O que o canvas dizia e a plataforma já mudou

Três linhas do canvas envelheceram entre a sua escrita e hoje, e vale corrigir antes de levar o material ao orientador.

| No canvas | Situação em 16/10/2026 |
|---|---|
| "SDK em preview, com publicação restrita a parceiros" | O DAT 1.0 saiu em 29/09/2026 e a FAQ oficial o chama de "a stable, supported release to build on". A discussão #193 anuncia que usuários vão descobrir experiências por uma lista no app Meta AI e por um app Explore, com detalhes de submissão depois. A restrição de publicação está sendo desfeita |
| "Óculos e smartphone como ponte de conectividade", com os óculos escutando e enviando ao celular | Virou literal: a capacidade Speech faz o reconhecimento **nos próprios óculos** e manda texto. A sua cena do slide 3 descreve com precisão o que a 1.0 passou a fazer |
| Risco de latência acima do tolerável | Continua válido e agora é mensurável etapa a etapa |

Uma ameaça nova, que o canvas ainda não tem e é a mais séria: **o gatilho por voz só foi validado em inglês**. Ver a seção 4 do relatório de atualização. Isso precisa entrar na lista de ameaças do canvas antes da próxima apresentação.

---

## 13. Posicionamento contra o Glasses2Car

Atualização de 16/10/2026, depois da leitura de *Edge AI Smart Glasses Interface for Driver Experience*, de Alice Freire, Morsinaldo Medeiros, Erick Justino, Hilton Machado, Marianne Silva e Ivanovitch Silva, IEEE WPMC 2026.

Este artigo é do seu próprio grupo, com o seu orientador como autor sênior, e o TCC é a continuação dele. Isso é uma vantagem enorme e um risco específico. A vantagem é que a infraestrutura existe: API do Conect2AI, banco TimescaleDB, soft sensors de comportamento e de emissão, rota de teste e scripts de análise, tudo com repositório público. O risco é a primeira pergunta da banca: **o que exatamente é novo?** Ela precisa estar respondida na introdução, em uma tabela, não enterrada no capítulo de implementação.

### 13.1 O que o Glasses2Car fez

Arquitetura wearable e móvel com dois pipelines concorrentes sobre o telefone como borda: o **Vehicular Sensing Pipeline**, com App2Car lendo o ELM327 por BLE e enviando telemetria ao Conect2AI, e o **Voice Interaction Pipeline**, com Glasses2Car ligando os Ray-Ban Meta ao telefone por Bluetooth. O telefone concentra o que é sensível a latência: reconhecimento de fala, identificação de intenção, composição da resposta e síntese. A nuvem guarda, agrega e devolve dados.

Avaliação: duas sessões numa rota urbana de cerca de 6 km em Natal, VW Polo 2019 1.0 Turbo automático, iPhone 16 Pro, 22 interações em inglês, divididas em 12 de comportamento de direção, 8 de emissões e 2 de resumo de viagem.

Resultados: TTFA mediano de 440 ms e 390 ms nas duas consultas de uso em movimento, com IQR de 399 a 478 ms e de 371 a 536 ms; 6,5 e 8,3 s no resumo de viagem; 24,1 KiB de tráfego adicional, cerca de 5% do volume de telemetria; 0,7% de um núcleo e 29 MB.

### 13.2 A tabela que vai na sua introdução

| Dimensão | Glasses2Car, WPMC 2026 | Seu TCC |
|---|---|---|
| Plataforma | iOS, Swift | **Android, Kotlin** |
| Versão do toolkit | DAT 0.8.0 | **DAT 1.0** |
| Gatilho | wake word própria, "Hey Conecta", porque a nativa não era acessível | **voice invocation nativa**, que passou a existir |
| Reconhecimento de fala | ASR da Apple, no telefone | **ASR nos óculos** pela capacidade Speech, ou STT próprio |
| Geração da resposta | regras e templates | **recuperação no manual e geração por LLM** |
| Espaço de perguntas | três consultas fixas | **perguntas abertas** |
| Idioma | inglês | **português** |
| Fonte de dados | telemetria OBD-II agregada na nuvem | **manual do proprietário**, e a telemetria como segundo domínio |
| Acoplamento | voz e domínio no mesmo aplicativo | **camada de voz agnóstica de domínio** |
| Domínios instanciados | um | **dois**, com o custo de estender medido |
| Avaliação de acurácia | não se aplica, resposta por template | **gabarito com classificação por tipo de erro** |
| Ruído de cabine | declarado como não avaliado | **avaliado** |

São onze diferenças, e cinco delas seguram sozinhas. O trabalho não é uma reimplementação com mais recursos: é a contraparte Android, sobre a versão estável do toolkit, com a interface de voz desacoplada do domínio e demonstrada em dois domínios diferentes, respondendo pergunta aberta em português, com acurácia medida.

**A diferença de fundo, em uma frase.** O Glasses2Car demonstrou que óculos inteligentes servem como interface para **um** sistema veicular. Este trabalho investiga se eles servem como interface para **qualquer** aplicação, e mede o que custa provar isso.

### 13.3 A abertura do seu texto já está escrita, e está no artigo deles

O artigo afirma, textualmente, que a wake word nativa dos Ray-Ban Meta não é acessível a aplicações de terceiros, e que por isso o Glasses2Car implementou uma wake word própria. **O artigo tem data de 5 de outubro de 2026. O DAT 1.0, com voice invocation, saiu em 29 de setembro de 2026.** A restrição foi levantada seis dias antes, e o artigo saiu antes que isso pudesse ser incorporado.

Esse é o seu gancho, e é uma abertura excelente: uma limitação declarada na literatura mais recente do próprio grupo deixou de existir enquanto o artigo estava sendo escrito, e o seu trabalho mede o que muda com isso. Dá para transformar em pergunta avaliável: o gatilho nativo custa menos bateria que uma wake word contínua própria? Dispara mais ou menos vezes de forma indevida? Funciona em português, dado que só English (US) foi validado?

### 13.4 O que reaproveitar em vez de reconstruir

- **A API do Conect2AI**, que neste desenho deixou de ser infraestrutura emprestada e virou **o segundo domínio do trabalho**. É generalidade demonstrada sem custo de campo: nenhuma viagem de coleta, nenhum adaptador, só consulta a endpoints que já existem e já foram medidos.
- **Os soft sensors**, de comportamento por clusterização evolutiva e de emissão por vazão de ar e relação ar-combustível, com as referências que o artigo já traz. Eles são o conteúdo que o segundo domínio responde.
- **O repositório público** `conect2ai/WPMC-2026-Glasses2Car`, inclusive os scripts de análise de latência: usar o mesmo script garante que a sua medição seja comparável de verdade, e não só nominalmente.
- **A rota de teste**, de cerca de 6 km em Natal com rotatórias, semáforos, faixas de pedestre, cruzamentos e curvas. Repetir a mesma rota é o que permite comparar iOS e Android sem introduzir variável nova.
- **O desenho estatístico**: medianas e IQR em vez de média, por causa do n pequeno, com interpretação descritiva declarada e ameaças à validade listadas.

### 13.5 As três portas que eles deixaram abertas

O artigo é honesto sobre os próprios limites, e cada limite é uma porta:

1. **"Speech-recognition robustness under noisy cabin conditions was not specifically evaluated."** O seu T9 entra exatamente aqui, e com português, que é mais difícil para ASR genérico que inglês.
2. **Acurácia não foi avaliada**, porque com três consultas fixas respondidas por template não há o que errar. No seu caso há, e muito: é metade da sua pergunta de pesquisa.
3. **O trabalho futuro deles diz, textualmente, investigar estratégias de processamento na borda para reduzir a dependência de serviços remotos.** Isso aponta para modelo de linguagem rodando no telefone, que é exatamente o assunto da sua IC no Edge4AI e do artigo da indústria sem telas. Se você fizer o seu TCC com o LLM remoto e **deixar a porta aberta para o SLM local**, com a interface de provedor que já está no esqueleto, você amarra as três frentes numa linha só de trabalho.

### 13.6 Ajuste honesto de expectativa

Uma consequência desagradável e importante: **o seu TTFA provavelmente vai ser pior que o deles**, e você precisa dizer isso antes que alguém pergunte. Eles montam três respostas por template a partir de uma chamada de API. Você recupera do manual, gera com LLM e sintetiza com voz neural. Se o seu TTFA ficar em 1,2 s contra os 440 ms deles, o resultado não é "piorou": é que responder qualquer pergunta sobre o carro custa cerca de 800 ms a mais que responder três perguntas fixas, e esse número, medido com a mesma métrica e na mesma rota, é a contribuição.
