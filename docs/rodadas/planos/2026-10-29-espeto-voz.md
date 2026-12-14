# Espeto de voz nos óculos, antes do app de celular (29/10, escrito antes de codar)

## Por que primeiro

O app e os óculos são o item de maior prazo que sobrou, e o único com
incógnitas que não comprimem: SDK em beta, Developer Mode mutuamente
exclusivo com release channel no Android, invocação por voz validada só em
English (US). E a arquitetura do app depende de uma pergunta sobre os óculos
ainda sem resposta: **o ASR dos óculos serve português?**

- Se serve, o app manda texto, o protocolo v1 basta e o app é simples
  (`EntradaSpeechDAT`, ADR 2).
- Se não serve, o áudio precisa chegar a algo que transcreva pt-BR
  (`EntradaHfpAndroid`): ou o reconhecedor do próprio telefone, que mantém o
  v1, ou o servidor, que é protocolo v2, com captura, envio e buffer.

Construir o app de celular antes de saber qual dos dois é construir sobre
fundação não decidida.

## Duas correções ao pedido da revisão

1. **`VoiceInvocationsStream` não responde a pergunta do idioma.** Ele é o
   lançamento por nome ("Hey Meta, start ..."), não captura de fala. E ele
   **não dispara em Developer Mode** (ADR 1; #209: 7 admissões de wake word,
   0 invocações): exige release channel, app próprio no Developer Center e
   nome em inglês (cartões B0.1 e B0.2, que dependem do Leo). Quem decide v1
   ou v2 é a capacidade **Speech** (`mwdat-speech`), e ela funciona em
   Developer Mode. A invocação vira o passo 4 do espeto, depois do B0.2.
2. **A conexão do DAT foi provada na 0.9.0, que não tem Speech.** O
   `CameraAccess` que roda hoje está em `mwdat = "0.9.0"` e resolve
   dependências pelo GitHub Packages com um PAT. Speech, Inputs, Motion e voice
   invocation só existem a partir da 1.0. Então o primeiro passo é o B0.3.
   Conferido em 29/10: `mwdat-core`, `mwdat-camera`, `mwdat-speech` e
   `mwdat-mockdevice` 1.0.1 estão no Maven Central, sem token nenhum.

## O espeto

App próprio em `aplicativo/espeto-voz/`, com o package name definitivo (o
registro no Developer Center é por package name e não muda depois). DAT
1.0.1 pelo Maven Central. Uma tela, quatro botões, tudo registrado em log:

1. **Registrar e abrir sessão.** Com `BLUETOOTH_CONNECT` e `BLUETOOTH_SCAN`
   pedidas antes de `Wearables.initialize()` (seção 4.1).
2. **Speech.** Inicia a capacidade e mostra cada `TranscriptionResult`:
   texto, `isFinal`, `confidence`. Observa `SpeechState` e `SpeechError`
   separados (a capacidade para em silêncio, ADR 2).
3. **HFP.** Grava 5 s pelo microfone dos óculos (`AudioRecord`, SCO) num WAV
   no armazenamento do app, para puxar com `adb pull` e ouvir.
4. **Invocação** (só depois do B0.2): loga cada `LaunchApp` e responde uma
   vez.

Durante o Speech, o espeto registra também a rota de áudio
(`AudioManager.getCommunicationDevice()`): responde ao mesmo tempo se o Speech
abre HFP por baixo (teste T7, ADR 3).

## Perguntas e leituras, fixadas agora

Frases fixas, ditas em português pelo Leo com os óculos no rosto, três vezes
cada, carro parado. São perguntas do **dev**, nunca da reserva:

- "acendeu uma luz amarela de pneu"
- "onde fica o macaco do carro"
- "qual a pressão correta do pneu"
- "como troco um pneu furado"
- "posso continuar dirigindo"

1. **Speech transcreve pt-BR?** Sim se pelo menos 4 das 5 saírem
   reconhecíveis em português em pelo menos 2 das 3 tentativas (as palavras de
   conteúdo certas; acento e pontuação não contam). Sim: app v1 com
   `EntradaSpeechDAT`. Não (texto em inglês, vazio ou sem sentido): app pela
   HFP.
2. **HFP grava?** Sim se o WAV tiver as cinco frases audíveis. Se 1 falhar e
   2 passar, o reconhecedor do telefone em pt-BR é testado no mesmo áudio
   antes de decidir pelo v2: se ele servir, o protocolo continua v1.
3. **Speech abre HFP?** Lido na rota registrada. Decide se a voz do
   assistente sai em qualidade de música ou de ligação (ADR 3).
4. **Invocação dispara** com o nome em inglês, em release channel. Só depois
   do B0.2, e não bloqueia o app: se falhar, o gatilho vira botão (ADR 1).

Se 1 e 2 falharem os dois, o trabalho com os óculos para aí e a decisão volta
para o Leo e o orientador, com os logs.

## O que depende do Leo

- O cabo, com depuração USB, instalar via USB e depuração USB (configurações
  de segurança) ligadas, e a chave RSA aceita.
- Os óculos pareados no Meta AI do Poco, com Developer Mode ligado.
- Confirmar o package name definitivo (proposta: `br.ufrn.assistenteveicular`).
- Dizer as cinco frases quando o espeto estiver instalado.
- B0.1 (a Meta AI responde nos óculos no Brasil) e B0.2 (app no Developer
  Center), só para o passo 4.
