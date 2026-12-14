# Plano de validação empírica

Protocolo de experimentos para o TCC do assistente cognitivo veicular com Meta Ray-Ban Wayfarer Gen 2.

Regra geral: os testes estão em ordem de **risco decrescente**, não de facilidade. T1 e T2 podem inviabilizar o projeto; rode-os antes de escrever qualquer código de produto. Cada teste tem objetivo, procedimento, instrumentação, critério de sucesso e, o mais importante, **o que fazer se falhar**.

Toda execução registra ambiente em `T0` e sai em `dados/coleta/*.csv`.

---

## T0. Congelar e registrar o ambiente

Antes de cada bateria, registre e **não atualize nada durante a coleta**. A plataforma mudou de 0.9.0 para 1.0 em uma semana, e a 1.0 rebaixou resolução sozinha em alguns casos (issue #162). Sem isso, nenhum resultado seu é reproduzível.

| Campo | Onde achar |
|---|---|
| Versão do SDK DAT resolvida pelo Gradle | `libs.versions.toml` e o POM baixado |
| Versão do DAT nos óculos | Meta AI > Settings > App info |
| Firmware dos óculos | Meta AI, entrada do dispositivo |
| Versão do app Meta AI | Play Store ou App info |
| Modelo e Android do telefone | Configurações |
| SoC do telefone | relevante: em #130 o fornecedor do SoC foi o eixo que explicou resultados opostos |
| Developer Mode ligado ou release channel | Meta AI |
| Região da conta Meta | Configurações da conta |

**Saída:** uma linha em `coleta/ambiente.csv` por bateria, com um `id_bateria` que todas as outras tabelas referenciam.

---

## T1. A Meta AI funciona nos óculos no Brasil?

**Risco que endereça:** o maior de todos. #3 diz que só desenvolvedores em países suportados têm as capacidades completas. #186 mostra Israel fora da lista, com `alexsinkmeta` afirmando que as voice invocations dependem da Meta AI rodando nos óculos e não foram testadas em regiões sem suporte oficial. #145 mostra o SDK sendo desabilitado quando o desenvolvedor saiu dos EUA. **Ninguém no repositório falou do Brasil.**

**Procedimento.** Com os óculos no rosto e pareados, diga, em inglês: "Hey Meta, what time is it?". Repita cinco vezes. Depois tente em português: "Ei Meta, que horas são?". Registre a resposta literal de cada tentativa.

**Instrumentação.** Gravador de áudio do ambiente e anotação manual. Sem código.

**Critério de sucesso.** A Meta AI responde a pedidos básicos. O teste de diagnóstico que `alexsinkmeta` indicou em #186: se todas as respostas voltarem como "I can't do that on your glasses", a Meta AI não está ativa e as voice invocations provavelmente também não vão funcionar.

**Se falhar.** Pare. Não escreva o app contando com voice invocation. Converse com o orientador sobre dois recortes alternativos: o assistente com gatilho por botão no telefone, ou por `Inputs` com sessão já aberta, e o trabalho passa a discutir explicitamente a dependência regional como limitação de plataformas fechadas. Isso continua sendo um TCC legítimo e honesto, e você economiza semanas.

---

## T2. O Wearables Developer Center libera app, versão e release channel?

**Risco que endereça:** voice invocation no Android exige release channel com Developer Mode desligado, conforme `alexsinkmeta` em #186 e #209. E #182 relata que o botão de criar canal desapareceu da página Distribute para um desenvolvedor, enquanto #163 relata app preso no bucket de Developer Mode apesar de publicado em beta interno.

**Procedimento.** Criar organização e app, definir package name e **app name em Product listing**, cadastrar a assinatura do app, criar uma versão, criar um release channel, convidar a própria conta Meta e aceitar o convite.

**Ponto crítico de ordem:** defina o app name **antes** de criar a versão. `alexsinkmeta` em #186: versões não podem ser alteradas depois de criadas, e se a atual foi feita antes de definir o nome, é preciso criar outra.

**Critério de sucesso.** Versão atribuída a um canal, convite aceito, e o app aparecendo em App connections no Meta AI depois do registro.

**Se falhar.** Siga com Developer Mode e `APPLICATION_ID` e `CLIENT_TOKEN` iguais a `0`, que cobre tudo menos voice invocation. O gatilho vira botão, e T4 e T5 ficam bloqueados.

---

## T3. Sessão sobe com o sample oficial, sem o seu código

**Risco que endereça:** separar problema seu de problema de plataforma. É o primeiro passo que `alexsinkmeta` recomenda em #190.

**Procedimento.** Clonar o repositório, rodar `samples/CameraAccess` **sem modificação**, com Developer Mode ativo e sem `mwdat_application_id` nem `mwdat_client_token` em `local.properties`. Verificar se o Developer Mode chegou aos óculos pela linha de versão do DAT SDK em Settings > App info.

**Critério de sucesso.** `registrationState` chega a `REGISTERED`, o dispositivo é descoberto com `linkState` CONNECTED, a sessão chega a `STARTED` e o stream a `STREAMING`.

**Se falhar.** O procedimento de reset de #190: `Wearables.startUnregistration()`, forçar parada do Meta AI, reinstalar o app, e chamar `startRegistration()` só quando o estado não for `REGISTERED`. Confira `BLUETOOTH_SCAN` declarada **e** concedida, e `BLUETOOTH_CONNECT` concedida antes de `initialize()`. Óculos no rosto, sempre.

---

## T4. "Hey Meta, open the <nome> app" dispara LaunchApp?

**Objetivo.** Responder Q1 e fixar o nome do app.

**Procedimento.** Teste A/B/C com três nomes, cada um numa versão própria no canal beta, porque a versão é imutável. Candidatos sugeridos: `Garage`, `Car Mentor`, `Auto Mentor`. Se quiser testar a divergência de fontes, inclua um quarto com "AI" no nome: a documentação recomenda evitar, mas `alexsinkmeta` escreveu em #209 que nomes com "AI" são reconhecidos com mais confiabilidade.

Para cada nome, 20 tentativas, alternando duas frases: "Hey Meta, start <nome>" e "Hey Meta, open the <nome> app". A segunda forma foi a que funcionou no caso de #209.

**Instrumentação.** Contador de invocações recebidas em `VoiceInvocationsStream` contra tentativas faladas. Em #209 o desenvolvedor reportou a métrica certa: **7 admissões de wake word e 0 invocações**, o que separa "a Meta AI ouviu" de "o app foi chamado". Carimbe `elapsedRealtime` na chegada da intent e meça também o tempo da fala até o app em primeiro plano.

**Critério de sucesso.** Taxa de disparo acima de 80% para pelo menos um nome, com `LaunchApp` chegando e `sendSuccess` aceito.

**Se falhar com todos.** Confirme no Meta AI que "Launch with 'Hey Meta'" está habilitado para o app, remova e registre de novo, e confirme que o nome falado é exatamente o configurado. Depois disso, se ainda falhar, você tem um resultado publicável e um caso para abrir no repositório, como o coreano de #209.

---

## T5. A invocação funciona com nome em português?

**Objetivo.** Documentar o limite de idioma do gatilho. Este é o teste que o repositório ainda não tem para o português.

**Procedimento.** Nova versão no canal beta com nome em português, por exemplo `Mentor do Carro`. 20 tentativas com "Ei Meta, abrir Mentor do Carro" e variações. Teste também com o telefone em English (US) e em pt-BR, porque em #209 a mudança para English (US) foi o que fez funcionar.

**Critério de sucesso.** Qualquer disparo confirmado já é um achado inédito.

**Se falhar.** Esperado, pelo paralelo coreano. Registre e siga com o gatilho em inglês. Vale abrir uma discussão no repositório: em #209 `alexsinkmeta` escalou o caso coreano para a equipe de reconhecimento de voz e pediu para não repetir os testes até haver correção, então um caso brasileiro bem documentado soma evidência.

---

## T6. A capacidade Speech transcreve português?

**Objetivo.** Responder a primeira metade de Q2.

**Procedimento.** Corpus de 50 enunciados representativos do domínio, lidos duas vezes cada, em dois ambientes: parado em silêncio e dentro do carro em movimento. Enunciados do tipo "qual a pressão correta dos pneus", "o que significa a luz amarela do motor", "quando trocar o filtro de ar". Inclua números e unidades, que é onde o ASR erra mais e onde o domínio automotivo dói.

**Instrumentação.** Para cada `TranscriptionResult`, registre `text`, `isFinal`, `confidence` e o carimbo de tempo. Calcule WER contra a transcrição de referência. Lembre que `confidence` vem `-1.0` quando indisponível, e que parciais são substituídos: só conte como entrada o `isFinal`.

**Viés de contexto (adendo de 31/10/2026).** Conferir na API do `mwdat-speech` se existe dica de frases ou viés de contexto (o equivalente ao `initial_prompt` do Whisper). Se existir, repetir o corpus com o léxico da camada de vocabulário, pelo mesmo corte de `ferramentas/asr-vies.py`, e comparar pareado. Se não existir, a limitação vai declarada: a camada só age depois do reconhecimento. Motivo: no Whisper small, com WER de 22% no limpo, o roteamento do manual caiu de 8/24 para 2/24 (`2026-10-31-vies-do-asr.md`). Então a WER sozinha não descreve o sistema, e o T6 também reporta o roteamento sobre as transcrições.

**Idioma do Speech (adendo de 04/11/2026).** O Speech transcreve no idioma de interação do Meta AI, e `SpeechConfiguration` / `SpeechStartRequest` não têm campo de idioma (#209, relato de 23/10 confirmado pela Meta em 29/10; emenda de 04/11 à ADR 14). Então o T6 roda com o Meta AI em pt-BR, e o resultado se cruza com o T5. Se o T5 falhar em pt-BR e funcionar só com o Meta AI em inglês, o Speech não serve para a conversa e a pergunta vai por HFP. Antes do corpus, uma sonda de 5 minutos com o Meta AI em inglês: dizer "qual a pressão certa dos pneus" e registrar o `text`. Se voltar como inglês, como "클로드야" voltou "Claudia.", a limitação está reproduzida no português.

**Critério de sucesso.** WER abaixo de 15% em ambiente silencioso. Abaixo de 25% em movimento já viabiliza o produto com confirmação.

**Se falhar.** Siga com `EntradaHfpAndroid` e STT próprio, e reporte a comparação. Isso não enfraquece o trabalho, fortalece: você mediu o que a documentação não informa.

---

## T7. A capacidade Speech abre HFP?

**Objetivo.** O teste de maior retorno do plano. Decide se a voz do assistente sai em estéreo de 44,1 ou 48 kHz, ou em mono de voz.

**Por quê.** A documentação oficial afirma que HFP e A2DP são mutuamente exclusivos e que ativar HFP tira os óculos do A2DP, com a saída caindo para voz mono. Ela **não diz** se a capacidade Speech usa HFP por baixo. Se não usar, você tem captura de voz com saída em qualidade de música ao mesmo tempo, que é o equivalente prático do full duplex que #96 pediu e nunca foi respondido.

**Procedimento.** Com a sessão em `STARTED` e Speech ativa, capture três vezes, em momentos distintos:

```
adb shell dumpsys audio | grep -i -E "sco|communication|a2dp"
adb shell dumpsys bluetooth_manager | grep -i -A3 "RB Meta"
```

Momentos: antes de iniciar Speech, durante a transcrição ativa, e depois de parar. Em paralelo, toque um tom de referência de 440 Hz por `AudioTrack` durante a transcrição e grave com um microfone externo para medir a banda real do que sai dos óculos. O método do tom é o de `DylanWalch-Immerse` em #82, que foi como ele provou que o A2DP estava suspenso.

**Critério de interpretação.**
- `mScoAudioState: SCO_STATE_INACTIVE` durante a transcrição, com A2DP ativo e o tom saindo em banda larga: **Speech não abre HFP**. Melhor cenário. Documente com destaque.
- SCO ativo ou tom limitado a cerca de 4 kHz de banda: Speech usa HFP e a saída é mono.

**Se o resultado for o pior caso.** Avalie o áudio dentro do stream de câmera, que a documentação afirma não usar HFP, mantendo a saída em A2DP. Custo: beta, só canais dev e beta, e sem beamforming, o que num carro significa ruído de estrada em nível natural.

---

## T8. Latência ponta a ponta por provedor de TTS

**Objetivo.** Responder Q3 e produzir o gráfico principal do TCC.

**Procedimento.** 30 turnos por configuração, com o mesmo conjunto de 10 perguntas repetido três vezes. Configurações:

| Config | Entrada | TTS | Streaming |
|---|---|---|---|
| C1 | Speech nos óculos | ElevenLabs Flash | sim |
| C2 | HFP mais STT próprio | ElevenLabs Flash | sim |
| C3 | Speech nos óculos | Voicebox local | não |
| C4 | Speech nos óculos | TextToSpeech do Android | não |

**Instrumentação.** Os oito marcos da tabela de orçamento de latência da arquitetura, todos com `SystemClock.elapsedRealtime()`. A métrica principal é **time to first audio**, do fim de fala à primeira amostra audível, porque é o que o usuário sente. A ElevenLabs define TTFA exatamente assim na documentação de latência dela, e avisa que é sempre maior que a inferência do modelo, que para os modelos Flash fica em cerca de 75 ms para entradas curtas.

Teste também duas variações que estão sob o seu controle e que a própria ElevenLabs recomenda:
- **buffer de playback**, comparando o valor comum de cerca de 500 ms contra algo menor, medindo latência percebida e taxa de interrupção;
- **síntese a partir do primeiro token** do LLM contra esperar a resposta completa.

**Critério de sucesso.** Pelo menos uma configuração abaixo de 2 segundos de TTFA mediano. Reporte mediana e percentil 95, nunca só a média: numa distribuição com cauda longa a média esconde a experiência ruim.

---

## T9. Sessão longa, em movimento, com ruído

**Objetivo.** Validar o que ninguém no repositório validou: uso veicular real.

**Procedimento.** Três trajetos de 30 a 60 minutos, com um turno a cada dois minutos. Janelas fechadas, janelas abertas, e ar condicionado em potência alta. **Segurança: o motorista é outra pessoa, ou o veículo está parado.** Isso vai explícito na metodologia do TCC.

**Instrumentação.** Contagem de desconexões, `session.errors` registrados, taxa de rearme automático de Speech, WER por condição de ruído, e TTFA por turno ao longo do tempo para detectar degradação térmica.

**Critério de sucesso.** Menos de uma desconexão não recuperada por trajeto, e TTFA mediano estável entre o primeiro e o último terço do trajeto.

**Referência de comparação.** O maior tempo contínuo reportado no repositório é de cerca de 5,5 minutos, por `Asgermolgaard` em #130, com câmera e microfone simultâneos num Galaxy A25. Qualquer coisa acima disso, só com voz, já é dado novo.

---

## T10. Consumo de bateria

**Objetivo.** O relatório de setembro registrou que **ninguém no repositório citou um único número de bateria**. Com `Device.batteryLevel` e `chargingState` na 1.0, isso passou a ser medível de dentro do app.

**Procedimento.** Três cenários de 30 minutos: óculos ociosos com sessão aberta; Speech ativa continuamente; e o uso realista de um turno a cada dois minutos. Amostre `batteryLevel` a cada 30 s. Repita com o telefone também monitorado.

**Critério de sucesso.** Não há alvo externo, porque não existe base de comparação pública. O resultado é a contribuição.

**Cuidado metodológico.** `batteryLevel` costuma ter granularidade grosseira. Rode tempo suficiente para que a variação seja maior que o passo do indicador, e diga qual é o passo observado.

---

## T11. Interrupção por toque

**Objetivo.** Validar a ADR 5, barge-in por `Inputs` em vez de voz.

**Procedimento.** 30 tentativas de interromper a resposta com **double tap**, que gera `Select`. Meça o tempo do toque ao silêncio.

**Atenção.** A documentação de Inputs avisa: "Do not design an interaction around a single tap or tap and hold on the touchpad", porque esses dois são reservados pelo sistema para pausar, retomar e parar a sessão, e o app não os recebe. Se você testar toque simples e ele não chegar, não é bug.

**Critério de sucesso.** Acima de 90% de reconhecimento e silêncio em menos de 300 ms.

---

## T12, opcional. Câmera e voz simultâneos

Só se as fases anteriores estiverem fechadas. Aqui você entra no conflito de coexistência de rádio que o relatório de setembro documentou em detalhe: #130, #136, #82 e a issue #159, com resultados opostos entre um Galaxy A25 (Exynos) e um Redmi 10 (MediaTek), mesma configuração.

Se for fazer, use a regra de ordenação da documentação: estabilizar a rota HFP, esperar cerca de 2 segundos, verificar a rota, e só então iniciar o stream, porque iniciar antes "can cause the audio route to fail silently". E registre o SoC do telefone, que é o eixo que explicou a divergência.

---

## Esquema de coleta

Quatro arquivos CSV, todos com `id_bateria` e `id_turno` para junção.

**`ambiente.csv`**
```
id_bateria,data,sdk_dat,dat_oculos,firmware_oculos,meta_ai,telefone,soc,android,modo,regiao,observacao
```

**`turnos.csv`** uma linha por turno, é a tabela principal do TCC
```
id_bateria,id_turno,config,pergunta,t_fim_fala_ms,t_texto_final_ms,t_contexto_ms,
t_primeiro_token_ms,t_primeiro_byte_audio_ms,t_primeira_amostra_ms,
ttfa_ms,total_ms,confianca_asr,wer,fonte_manual,erro,interrompido
```

**`eventos.csv`** toda transição de estado e todo erro, carimbados
```
id_bateria,id_turno,elapsed_ms,componente,estado_ou_erro,detalhe
```

**`bateria.csv`**
```
id_bateria,cenario,elapsed_ms,battery_oculos,charging_oculos,battery_telefone,thermal_level,don_state
```

Métricas derivadas, calculadas sempre com a fórmula visível na planilha e não embutidas no código: `ttfa_ms = t_primeira_amostra_ms - t_fim_fala_ms`, mediana, p95, taxa de sucesso de invocação, WER por condição.

---

## Ordem de execução sugerida

| Semana | Testes | Porta de decisão |
|---|---|---|
| 1 | T0, T1, T2 | **T1 falhou? Reavaliar o recorte com o orientador antes de prosseguir** |
| 1 | T3 | sample oficial sobe |
| 2 | T4, T5 | nome do app fixado |
| 2 a 3 | T6, T7 | **T7 define a arquitetura de áudio definitiva** |
| 3 a 4 | T8 | gráfico principal |
| 5 | T9, T10, T11 | robustez |
| depois | T12 | só se houver tempo |

---

# Adendo de 16/10/2026: testes vindos do canvas do projeto

Três eixos do canvas não estavam no plano original: OBD-II, acurácia contra gabarito e naturalidade. Eles mudam também a ordem de execução, porque dois deles **não dependem dos óculos** e portanto não estão bloqueados pelo risco de T1.

---

## T13. Segundo domínio: o custo de estender a camada

**Objetivo.** Responder Q5, que é a pergunta que sustenta a tese do braço extensor. Substitui o antigo teste de OBD-II, retirado do escopo em 16/10/2026.

**Por que este teste é o mais importante do trabalho.** Latência e acurácia você mede sobre um domínio só, e qualquer aplicativo bem feito teria. O que diferencia este trabalho é a afirmação de que a interface serve para qualquer aplicação, e afirmação dessas só vale medida. A medida é o custo de plugar o segundo domínio.

**Procedimento.** Com o domínio do manual já funcionando e medido, implemente o `ProvedorDeDominio` da API do Conect2AI. **Cronometre de verdade**, do primeiro commit ao primeiro turno respondido, e registre tudo em um commit isolado para o `git diff --stat` ficar limpo.

**Medir:**

| Medida | Alvo |
|---|---|
| Linhas de código do provedor novo | sem alvo, é o custo |
| Linhas alteradas no aplicativo Android | **zero** |
| Linhas alteradas no servidor fora do provedor | pequeno, idealmente só o registro no roteador |
| Horas até o primeiro turno respondido | sem alvo, é o custo |
| TTFA mediano do domínio novo contra o do manual | mesma ordem de grandeza |
| Acurácia do domínio novo, com gabarito próprio | comparável |
| Acerto do roteador | acima de 95% com dois domínios tão distintos |

**Critério de sucesso.** Zero linha alterada no Android é o resultado que vai para a conclusão. Se der diferente de zero, **descreva exatamente o que vazou**: é um achado melhor que o sucesso, porque mostra onde a abstração falha de verdade.

**Nota de latência.** O Glasses2Car mediu medianas de 434 ms e 385 ms na camada de API, e 6,5 e 8,3 s no resumo de viagem, porque esse endpoint agrega a sessão inteira. Se o seu domínio de telemetria tiver a mesma assimetria, a causa é o escopo do serviço e não a camada de voz, e isso precisa ficar explícito na análise.

## T14. Acurácia contra o gabarito

**Objetivo.** Responder Q4, que é metade da pergunta de pesquisa. **Não depende dos óculos**, roda inteiro no computador, e por isso deve ser o primeiro teste que você executa de verdade.

**Procedimento.** Gabarito de 80 a 120 perguntas, construído conforme a seção 10.2 da arquitetura, incluindo a fatia de 15 a 20% de perguntas sem resposta no manual. Rodar em texto, sem voz, três vezes, para medir também a variabilidade do modelo entre execuções.

**Classificação.** As cinco classes da seção 10.2, com dois avaliadores quando possível e a divergência reportada. Reporte **por domínio**, nunca agregado: manual e telemetria são fenômenos diferentes, e misturá-los num número só apaga o resultado interessante.

**Modo de erro novo, que não existia com um domínio só:** o roteador mandar a pergunta ao provedor errado. A coluna `dominio_esperado` do gabarito existe para isso. Conte separado de erro de conteúdo, porque são camadas diferentes e se corrigem de formas diferentes.

**Critério de sucesso.** Acerto do roteador acima de 95%. Acurácia do manual acima de 70% de correta e fundamentada, e **incorreta abaixo de 5%**, que é o número de segurança. Recusa correta acima de 80% na fatia fora de escopo. No domínio de telemetria, a resposta vem pronta da API, então o que se mede ali é roteamento e formatação, não conteúdo.

**Se a taxa de incorreta ficar alta.** Antes de trocar de modelo, verifique a recuperação: a maior parte dos erros em sistemas assim vem de trecho errado recuperado, não de geração ruim. Meça os dois separados.

---

## T15. Naturalidade, de 1 a 5

**Objetivo.** O quarto eixo do canvas, e o único que depende de pessoas.

**Procedimento.** 20 respostas representativas, sintetizadas por cada provedor. Apresentação **cega e em ordem aleatória** a 8 a 10 avaliadores. Escala de 1 a 5. Colete também uma frase livre por amostra, que costuma explicar a nota melhor que a nota.

**Cuidado que decide a validade.** Sem cegamento o teste mede a sua expectativa. Randomize a ordem por avaliador e não diga qual é qual.

**Critério.** Não há alvo externo. O resultado é a comparação, e o achado provável é a troca entre naturalidade e latência, que você cruza com os dados de T8.

**Ética.** Avaliadores são participantes de pesquisa. Termo de consentimento, e confirme com o orientador se o desenho exige comitê de ética. Isso tem prazo e costuma ser o que atrasa defesa.

---

## Ordem revisada

A mudança de fundo: **T14 e T15 não dependem da Meta.** Mesmo no pior cenário de T1, em que o DAT não funcione para conta brasileira, metade da sua pergunta de pesquisa continua respondível. Comece por eles e o projeto deixa de ter um ponto único de falha.

| Fase | Testes | Depende dos óculos? |
|---|---|---|
| 0 | T0, T1, T2 | sim, e decide o recorte |
| 1 | **T14**, acurácia em texto no computador | **não** |
| 1 | T13, segundo domínio e custo de estender | **não** |
| 2 | T8 parcial, latência de STT e TTS em bancada, com o corpus fixo | não |
| 2 | **T15**, naturalidade | não |
| 3 | T3, sample oficial | sim |
| 4 | T4, T5, nome e idioma do gatilho | sim |
| 4 | T6, T7, Speech em português e HFP | sim |
| 5 | T8 completo, ponta a ponta | sim |
| 6 | T9, T10, T11, robustez no carro | sim |
| extra | T12, câmera e voz simultâneos | sim |

---

# Adendo 2, de 16/10/2026: alinhamento com o Glasses2Car

Depois da leitura de *Edge AI Smart Glasses Interface for Driver Experience* (Freire, Medeiros, Justino, Machado, Silva e Silva, IEEE WPMC 2026), três ajustes no plano. Eles não acrescentam trabalho: tornam o trabalho comparável, que é o que dá peso ao resultado.

## A. T8 passa a ter duas definições de TTFA

O artigo define `TTFA = t_API + t_format + t_TTS`, contando do **reconhecimento do comando** até o começo do áudio, e mede o ASR separado porque o `t_ASR` inclui o tempo de fala do motorista. Com essa definição eles obtiveram, em iOS:

| Consulta | n | ASR mediano | API mediano | TTFA mediano | IQR do TTFA |
|---|---|---|---|---|---|
| Driving Behavior | 12 | 2077 ms | 434 ms | **440 ms** | 399 a 478 ms |
| Emissions | 8 | 2173 ms | 385 ms | **390 ms** | 371 a 536 ms |
| Trip Summary | 2 | 1689 e 1704 ms | 6508 e 8317 ms | 6514 e 8327 ms | n/a |

Registre as três janelas em todo turno, como o `Cronometro` do esqueleto já faz: `ttfa_artigo_ms`, `ttfa_percebido_ms` e `asr_ms`. Reporte **mediana e IQR**, não média, pelo mesmo motivo que eles: n pequeno e cauda longa.

**Expectativa calibrada.** O TTFA deles cobre uma chamada de API e um template. O seu cobre recuperação, geração por LLM e síntese neural. Espere algo entre 1 e 1,5 s e trate a diferença como medida do custo de responder pergunta aberta, não como regressão.

## B. T16, novo: gatilho nativo contra wake word própria

**Por que existe.** O artigo afirma que a wake word nativa dos Ray-Ban Meta não é acessível a terceiros, e por isso implementou a própria, "Hey Conecta". Essa afirmação era verdadeira na DAT 0.8.0 e deixou de ser na 1.0, publicada seis dias antes da data do artigo. Medir o que mudou é a contribuição mais direta e mais barata que você tem.

**Procedimento.** Duas condições, 30 ativações cada, na mesma rota:

| Condição | Gatilho |
|---|---|
| A | voice invocation nativa da DAT 1.0 |
| B | wake word contínua própria, no telefone, como o Glasses2Car |

**Medir:** taxa de ativação correta; **falsos positivos por hora de direção**, que é o que mais incomoda na prática e que o artigo não reporta; tempo do fim da frase de ativação até o app em primeiro plano; e consumo de bateria do telefone nas duas condições, já que uma wake word contínua mantém microfone e processamento ligados o tempo todo.

**Resultado esperado e por que vale publicar.** A nativa deve gastar muito menos bateria, porque não mantém nada escutando do lado do app. Em troca, ela só foi validada em inglês. Esse é o trade-off, e ninguém o mediu ainda.

## C. T9 ganha prioridade e escopo

O artigo declara explicitamente que a robustez do reconhecimento de fala em cabine ruidosa **não foi avaliada**. É a lacuna mais visível que eles deixaram, e você tem o hardware para preenchê-la. Acrescente ao T9 a medição de WER por condição, com as três condições já previstas: janelas fechadas, janelas abertas e ar condicionado em potência alta, agora com a comparação explícita entre as duas pernas de entrada da ADR 2.

## D. Replicação, não invenção

Use a mesma rota de cerca de 6 km em Natal, com rotatórias, semáforos, faixas de pedestre, cruzamentos e curvas, e os scripts de análise do repositório público `conect2ai/WPMC-2026-Glasses2Car`. Rodar o mesmo script sobre os seus dados é o que torna a comparação real em vez de nominal. Se o veículo também puder ser o mesmo, melhor ainda: aí a única variável que muda é a plataforma e o pipeline, que é exatamente o que você quer isolar.


---

# Adendo 3, de 16/10/2026: caminho visual

A identificação da luz do painel passa a ter dois caminhos, conforme a ADR 9. Dois testes novos, e o primeiro deles bloqueia o desenho do resto.

## T17. A captura de foto exige stream ativo?

**Objetivo.** Responder a pergunta que decide o desenho inteiro da Fase 7. Faça antes de escrever a tela de captura.

**Contexto.** Na 0.9 a captura era `stream.capturePhoto()`, dependente de stream. O CHANGELOG da 1.0.0 lista `Camera.photo` e `PhotoCaptureData` como item separado, e o anúncio #193 fala em fotos em resolução total. Isso sugere um caminho independente, mas não está confirmado em fonte pública.

**Procedimento.** Com a sessão em `STARTED` e **sem** nenhum stream aberto, tentar capturar uma foto. Medir do pedido até a imagem em mãos. Repetir 20 vezes. Registrar também a resolução e o enquadramento efetivos.

**Por que o enquadramento importa.** A issue #140 mediu o stream em cerca de 53 graus horizontais contra cerca de 88 da captura nativa, com 720x1280 no modo HIGH contra 1552x2080 nativo. Se a foto da 1.0 herdar o corte do stream, enquadrar o painel inteiro pode ficar difícil, e isso muda a instrução que você dá ao motorista. Fotografe um alvo de dimensões conhecidas a distância conhecida e calcule o ângulo.

**Critérios.**

| Resultado | O que fazer |
|---|---|
| Foto sem stream, abaixo de 1,5 s | melhor caso. Câmera abre, captura, fecha. O risco de coexistência praticamente some |
| Foto sem stream, acima de 3 s | viável, mas o caminho B fica caro em latência. Avise o usuário com um som curto |
| Exige stream | abra **uma vez** por sessão e mantenha pausado. Nunca feche e reabra no mesmo processo: `removeStream()` colapsa o canal de mídia e a recuperação exige reiniciar o app, conforme #130 |

## T18. Caminho A contra caminho B na identificação da luz

**Objetivo.** O experimento mais interessante do trabalho, porque a resposta não é óbvia.

**Procedimento.** Conjunto de 15 a 20 luzes de advertência do veículo escolhido, acionadas ou simuladas de forma controlada, ou fotografadas de uma página do manual com o painel reproduzido quando não der para acender de verdade. Para cada uma, duas condições:

- **A, descrição:** o participante descreve a luz em voz alta, com as próprias palavras, e o sistema consulta a tabela de símbolos do manual.
- **B, imagem:** o sistema captura foto do painel e o modelo de visão identifica.

Use **participantes leigos**, não você: a premissa do slide 2 é sobre quem não é mecânico, e você já sabe os símbolos, o que contamina o caminho A por completo.

**Medir, por condição:** acurácia de identificação; TTFA; e, no caminho A, **a qualidade da descrição**, porque é a variável escondida. Vale classificar cada descrição em suficiente, ambígua ou errada, já que isso explica o resultado de A melhor que o número final.

**Variar no caminho B:** dia e noite, que é a condição que mais deve pesar, já que painel iluminado em ambiente escuro é fácil e painel sob sol forte é difícil.

**Critérios.**

| Medida | Expectativa | O que significa se der diferente |
|---|---|---|
| Acurácia de B maior que a de A | provável | se A empatar, a premissa do slide 2 precisa de matização no texto, e isso é achado |
| TTFA de A menor que o de B | quase certo | quantifique a diferença, é o preço da modalidade |
| B pior à noite ou sob sol forte | provável | vira limitação declarada e instrução de uso |

**Resultado esperado como contribuição.** O par acurácia e latência dos dois caminhos é um trade-off que ninguém mediu, e ele sustenta a recomendação de projeto: use A como piso sempre disponível e B quando a câmera estiver viável. Um assistente que degrada com elegância é melhor engenharia que um que depende da câmera para existir.

## Ajuste no T14

Acrescente ao gabarito uma coluna `modalidade`, com valores `texto` e `imagem`, e reporte a acurácia separada por modalidade. Perguntas que exigem imagem não devem entrar na média das que não exigem.

# Adendo 4, de 29/10/2026: ressalvas de método a declarar no TCC

## Licença das vozes

Conferido nas fontes em 29/10/2026:

| voz | onde está | licença | uso |
|---|---|---|---|
| Piper `pt_BR-faber-medium` (produto) | `servidor/ferramentas/voz/MODEL_CARD` | dataset da faber em CC0 (`github.com/OHF-Voice/voice-datasets`); o modelo foi **ajustado a partir da voz `en_US-lessac-medium`** | pesquisa |
| Piper `en_US-lessac-medium` (modelo de partida) | model card em `huggingface.co/rhasspy/piper-voices`, `en/en_US/lessac/medium/MODEL_CARD` | Lessac Blizzard 2013, licença em `cstr.ed.ac.uk/projects/blizzard/2013/lessac_blizzard2013/license.html` | **proíbe uso comercial**, inclusive o desenvolvimento ou a venda de produtos de síntese de voz |
| Kokoro-82M, vozes `pf_dora` e `pm_alex` (corpus de ASR) | model card em `huggingface.co/hexgrad/Kokoro-82M` | pesos sob Apache 2.0 | pesquisa e comercial |

Texto para a metodologia: "A voz do protótipo é a `pt_BR-faber-medium` do
Piper, cujo conjunto de dados é CC0, mas cujo modelo foi ajustado a partir da
voz `lessac`, treinada sobre dados licenciados apenas para uso não comercial.
O uso neste trabalho é de pesquisa. Um produto derivado precisaria trocar a
voz ou licenciar a de partida. O corpus sintético de ASR usa o Kokoro-82M,
de pesos sob Apache 2.0."

## Vocabulário e reserva nasceram no mesmo commit

O vocabulário de expansão (`servidor/dados/vocabulario.json`), o gabarito e a
divisão dev/reserva entraram no repositório no mesmo commit (9525f9e, 22/10
18:32), e nenhum dos três foi alterado depois. O histórico não diz qual veio
antes, e o autor não lembra se o vocabulário foi escrito antes de ver as
perguntas que viriam a ser da reserva. A isso se soma o vazamento já
declarado: o limiar de 22/10 foi escolhido sobre as 90 perguntas, com a
reserva dentro (README, "Ponto reescolhido do dev").

Texto para a metodologia: "A reserva não foi usada para escolher parâmetros
depois de 22/10/2026, e só é medida em marco. Não se pode afirmar, porém, que
o vocabulário de expansão foi escrito sem conhecer as perguntas da reserva:
os dois entraram no mesmo registro. O resultado na reserva mede, portanto,
generalização para perguntas não usadas no ajuste, e não independência total
do vocabulário."

---

# Adendo de 04/11/2026: sem acesso ao Polo

O veículo não está mais disponível. A validação passa a usar só o manual do
Polo, os dados que o repositório já tem e o que se pode obter de fonte pública.
Nenhum teste deste plano será feito dentro do carro. O que muda:

| Teste | Antes | Agora |
|---|---|---|
| T6, Speech em português | parado e em movimento | só parado; a condição "em movimento" vira o corpus com ruído de cabine real de terceiros (abaixo) |
| T9, sessão longa em movimento | três trajetos de 30 a 60 min | sessão longa **parada**, fora do carro, para desconexões, rearme e degradação térmica do TTFA; a robustez ao ruído sai do carro e vai para o corpus |
| C (T9 com WER por condição) | janelas, ar condicionado | ruído de cabine gravado de um carro de passeio (DEMAND, categoria TCAR, Zenodo 1227121), misturado ao corpus sintético com a SNR calibrada na banda da fala (plano `2026-11-04-ruido-de-cabine.md`) |
| D, replicar a rota de 6 km | mesma rota do Glasses2Car | **cancelado**; a comparação com o Glasses2Car fica na telemetria pública dele (domínio `conect2ai`) e no ruído de cabine, declarada como não replicação |
| T10, bateria | cenários de 30 min | os mesmos, fora do carro (não dependiam dele) |
| T18, luz do painel | luz acesa no carro ou foto do manual | só o ramo que já estava previsto: **foto da página do manual** com o símbolo reproduzido |
| T5, T7, T11, T17 | | inalterados; não dependiam do carro |

**Como se reporta.** "A avaliação em veículo não foi possível; a robustez ao
ruído de cabine foi medida com gravação pública de interior de carro de passeio
(DEMAND/TCAR), que não é o Polo, sobre voz sintética." A lacuna que o
Glasses2Car declarou (robustez em cabine ruidosa) fica parcialmente coberta:
o ruído é real, a voz e a cabine não são as do produto. Isso entra em
`docs/ameacas-a-validade.md`, E2.

## Adendo de 05/11/2026: correção da frase de licença do corpus de ASR

A frase sugerida acima para a metodologia diz que "o corpus sintético de ASR
usa o Kokoro-82M". Está errada para o corpus principal: o t2 e o corpus do
viés do ASR são do Piper (`pt_BR-faber-medium`, derivado da `lessac`, uso não
comercial; `ferramentas/asr-corpus.py`). Só os braços de voz e acento, cabine
e banda estreita (04/11 e 05/11) usam o Kokoro-82M (Apache 2.0). A frase
certa: "O corpus sintético principal de ASR usa o Piper `pt_BR-faber-medium`,
de uso não comercial, e os braços de voz de 04/11 em diante usam o
Kokoro-82M, de pesos sob Apache 2.0."
