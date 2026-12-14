# Resposta em fluxo, protocolo do WebSocket e voz no servidor

Data: 24/10/2026 (horário de Natal). Escrito sem consulta prévia ao Leo, que
pediu para seguir o desenvolvimento e deixar para o fim o que depende dele.
Toda decisão abaixo marcada **(decisão minha)** é para ele revisar.

## Por que agora

Três lacunas no caminho da resposta, verificadas no código em 24/10:

1. **O texto não flui.** `src/provedores/llm.js` já gera em streaming, mas
   `src/dominios/manual.js` acumula a resposta inteira antes de devolver, e o
   WebSocket manda uma única mensagem `resposta` no fim. A ADR 7 aponta
   "começar a sintetizar no primeiro token" como a alavanca que mais rende,
   costumando valer mais de um segundo de TTFA.
2. **O TTFA nunca é medido.** Ninguém marca `PRIMEIRO_AUDIO` nem
   `PRIMEIRO_TOKEN_LLM`; `ttfa_artigo_ms` e `ttfa_percebido_ms` saem sempre
   `null`. O número 1 da pergunta de pesquisa não tem dado.
3. **Não há voz no servidor.** A porta `SaidaDeVoz` da ADR 4 não existe.

E uma razão de calendário que torna isto urgente: **o contrato do domínio e o
protocolo do WebSocket precisam estar estáveis antes de o aplicativo existir.**
Pelo protocolo de congelamento (NOTAS.md, seção 7), o binário do aplicativo é
marcado com tag e não é recompilado para o segundo domínio. Mudar o protocolo
depois disso invalida a medida do custo de estender. Então tudo que o
aplicativo vai precisar do servidor (fluxo, interrupção, telemetria, áudio)
entra no protocolo agora, numa versão 1.

## Objetivos

- O motorista começa a receber a resposta na primeira frase pronta, não no fim.
- TTFA medido no servidor, por turno, com marcos que separam LLM, frase e áudio.
- Protocolo do WebSocket versão 1, documentado, que cubra o aplicativo inteiro.
- Voz sintetizada no servidor por uma porta com mais de uma implementação,
  incluindo uma que roda sem rede e sem chave.
- Uma ferramenta de bancada que gera dados de latência sem o aplicativo.

## Fora de escopo

- O aplicativo Android. Ele consome este protocolo; não é escrito aqui.
- O domínio C1, que só entra depois do congelamento.
- ElevenLabs implementado e medido: precisa de chave, que é ação do Leo. A
  porta fica pronta para ele; a implementação entra quando a chave existir.
- STT no servidor (perna HFP da ADR 2). O aplicativo manda texto.

## Restrições que continuam valendo

- O texto que o motorista ouve sai do manual; o alerta é determinístico.
- O domínio não conhece voz. Fluxo de **texto** não é voz: um domínio pode
  entregar texto em pedaços sem saber que alguém vai falar esses pedaços.
- Métricas do DEV iguais às de hoje (roteamento 51/62, símbolo 19/20, página
  exata 32/35, ±2 33/35, fora de escopo 11/14, estabilidade 4/4). Sem LLM
  nada flui, então o avaliador não pode mudar.
- O servidor funciona sem chave, sem banco e sem voz, como hoje.
- Falha de voz nunca derruba a resposta em texto.
- O motorista nunca fica sem fala útil (regra de 23/10): fluxo vazio vira o
  pedido para repetir.

## Desenho

### 1. Contrato do domínio: campo opcional `fluxo`

`Resposta` ganha `fluxo?: AsyncIterable<string>`. Quando presente, o texto vem
pelos pedaços do fluxo e `texto` fica vazio até ele terminar. **Domínio que não
gera em pedaços não muda nada** (símbolos, recusa do roteador).
**(decisão minha)** Opcional, e não obrigatório, porque o C1 mede quanto custa
plugar um domínio: obrigar todo domínio novo a produzir fluxo aumentaria esse
custo sem necessidade.

Tudo que hoje lê `resposta.texto` (avaliador, console, banco) passa a usar
`textoCompleto(resposta)` de `base.js`, que drena o fluxo quando ele existe.

`Contexto` ganha `sinal?: AbortSignal`, para a interrupção (seção 3) chegar ao
LLM. Domínio que não usa não precisa olhar.

Confiança e `suportada` continuam sendo decididas **antes** do fluxo: o
domínio do manual já calcula a confiança heurística antes de chamar o LLM, e o
roteador decide com ela. Isso preserva o comportamento atual do roteador.

O pedido para repetir de `dialogo.js` passa a valer também para fluxo: se o
fluxo terminar sem nenhum caractere visível, sai `TEXTO_SEM_RESPOSTA`.

### 2. Frases

`src/conversa/frases.js`: `emFrases(fluxo)` transforma o fluxo de pedaços em
fluxo de frases completas. A frase é a unidade natural de síntese: sintetizar
pedaço a pedaço quebra a entonação, e esperar o texto inteiro joga fora o
ganho do fluxo. Regras **(decisão minha)**:

- Corta depois de `.`, `!` ou `?` seguidos de espaço ou do fim.
- Não corta dentro de número (`2.5`, `1.0`) nem em abreviação comum do manual
  (`p.`, `pág.`, `km/h` não tem ponto mas `aprox.` tem).
- Frase com menos de 12 caracteres espera a próxima, para não sintetizar "Sim."
  isolado com o custo fixo de uma chamada.
- Sem pontuação por 160 caracteres, corta na última vírgula ou espaço: o
  modelo pequeno às vezes não pontua, e a voz não pode esperar o fim.
- O que sobrar no fim sai como última frase.

### 3. Protocolo do WebSocket, versão 1

Documentado em `servidor/README.md`, seção "Protocolo do WebSocket". `/saude`
passa a devolver `protocolo: 1`. **Toda mensagem do servidor carrega
`id_turno`**: hoje nenhuma carrega, e com turnos em paralelo o aplicativo não
tem como saber a qual pergunta uma resposta pertence.

Do aplicativo para o servidor:

| `tipo` | Campos | Novo? |
|---|---|---|
| `pergunta` | `texto`, `id_turno`, `id_sessao`, `origem`, `confianca_asr`, `inicio_de_fala_ms`, `idioma`, `id_bateria`, `observacao`, `voz` | `voz` é novo: `true` pede áudio do servidor |
| `interromper` | `id_turno` | novo |
| `telemetria` | `id_turno`, `id_sessao`, `marcos` (ms medidos no relógio do aplicativo) | novo |

Do servidor para o aplicativo, na ordem em que saem num turno:

| `tipo` | Campos | Novo? |
|---|---|---|
| `sessao` | `id_sessao` | como hoje |
| `alerta` | `id_turno`, `texto` | ganha `id_turno` |
| `parcial` | `id_turno`, `seq`, `texto` | novo: uma por frase, em ordem |
| `audio` | `id_turno`, `seq`, `formato`, `dados` (base64) | novo: só com `voz: true` e voz ligada |
| `resposta` | `id_turno`, `texto`, `fonte`, `dominio`, `confianca`, `id_sessao` | ganha `id_turno`; texto completo |
| `fim` | `id_turno`, `interrompido`, `telemetria` | ganha `id_turno` e `interrompido` |
| `erro` | `id_turno` (quando houver), `erro` | ganha `id_turno` |

Regras:

- Domínio sem fluxo também gera `parcial`, com as frases do texto inteiro. O
  aplicativo trata todo turno do mesmo jeito: fala cada `parcial` assim que
  chega. **(decisão minha)** Um caminho só no aplicativo é menos código no
  binário congelado, e o domínio continua sem saber de voz.
- `resposta` continua existindo, com o texto completo, para o console e para
  quem não fala em pedaços.
- `interromper` aborta o LLM (pelo `sinal`) e a síntese daquele turno. O turno
  termina com `fim` e `interrompido: true`, e é gravado com o texto que chegou
  a ser gerado. Interrupção não é erro.
- `telemetria` é como o aplicativo devolve o que só ele mede (primeira amostra
  audível, fim de fala). O servidor anexa esses marcos ao turno já gravado,
  pelo par `id_sessao` e `id_turno`. **(decisão minha)** Os relógios do
  aplicativo e do servidor não são comparáveis, então o servidor não mistura:
  guarda os marcos do aplicativo em `marcos.aplicativo`, e o TTFA percebido do
  TCC é calculado só com o relógio do aplicativo.
- Falha no meio do fluxo: o que já saiu como `parcial` fica; sai `erro` com
  `id_turno`, e o turno é gravado com o erro e o texto parcial.

### 4. Marcos novos

No servidor, carimbados pelo `Cronometro`:

| Marco | Quando |
|---|---|
| `primeiro_token_llm` | primeiro pedaço não vazio do fluxo |
| `primeira_frase` | primeira `parcial` enviada |
| `primeiro_audio_enviado` | primeiro `audio` enviado |
| `fim_da_resposta` | `fim` enviado |

`ttfa_artigo_ms` no servidor passa a ser **comando reconhecido até o primeiro
áudio enviado**, e fica `null` sem voz. **(decisão minha)** É a parte da
janela do artigo que o servidor enxerga; a primeira amostra audível só o
aplicativo vê, e chega pela `telemetria`. O resumo também ganha
`ttft_ms` (comando até primeiro token) e `primeira_frase_ms`.

### 5. Voz no servidor

Porta em `src/provedores/voz.js`, no mesmo molde de `llm.js`:

```
criarVoz(nome) -> { nome, formato, async *sintetizar(frase, { sinal }) }
```

`formato` descreve o áudio (`pcm_s16le`, taxa, canais) para o aplicativo tocar
sem adivinhar. Implementações:

- **`nenhum`** (padrão): o servidor não sintetiza; o aplicativo fala as
  `parcial` com o TTS do Android, que é o P3 da ADR 4.
- **`piper`**: síntese local, sem rede e sem chave, com voz pt-BR. Roda como
  processo Python (`piper-tts`), recebendo uma frase e devolvendo PCM.
- **`elevenlabs`**: a linha de base de nuvem da ADR 4. A porta prevê; a
  implementação espera a chave do Leo.

**(decisão minha, que muda a ADR 4)** A ADR 4 lista Voicebox como P2. O
próprio texto da ADR registra que o Voicebox não sintetiza em streaming e é um
estúdio de desktop, não um serviço. O Piper cumpre o papel que a ADR quer do
P2 (local, sem nuvem, alinhado com a ADR 11) e sintetiza uma frase em fração
de segundo em CPU, o que casa com a síntese por frase da seção 2. Proponho
registrar como ADR 4b: "P2 é o Piper; o Voicebox fica para frases
pré-geradas, se um dia fizer falta". Isso é texto para a revisão
redigir; aqui fica a proposta.

Síntese por frase, em ordem: a frase n+1 começa a sintetizar enquanto a n é
enviada, mas o áudio sai na ordem das frases. Falha da voz numa frase: o turno
segue em texto (as `parcial` já saíram), loga o erro e não manda mais `audio`
naquele turno.

### 6. Banco

Migração `003`: `turno.interrompido boolean not null default false`. Os
marcos novos e os do aplicativo entram na coluna `marcos`, que já é jsonb.
O texto gravado é o texto completo que foi gerado (inclusive o parcial de um
turno interrompido ou com erro).

### 7. Bancada de latência

`ferramentas/medir-latencia.mjs` (`npm run latencia`): faz as perguntas do DEV
pelo WebSocket, como o aplicativo faria, e grava por pergunta os marcos do
servidor (TTFT, primeira frase, primeiro áudio, fim). Com `--voz` liga a
síntese. Imprime mediana e p90 por domínio. Nunca roda a reserva. É o dado de
latência que dá para produzir hoje, sem aplicativo nem óculos, e a mesma
ferramenta compara provedores de LLM e de voz trocando variável de ambiente.

## Como se verifica

- Testes unitários para `emFrases`, `textoCompleto`, o pedido para repetir com
  fluxo, a interrupção abortando o fluxo, a ordem das mensagens do protocolo
  num turno e a voz com falha no meio.
- Métricas do DEV iguais às de hoje.
- Ao vivo, com o Qwen 1.5B local no Docker: um turno do manual chega em várias
  `parcial`, com `primeiro_token_llm` antes de `dominio_respondeu` deixar de
  significar "texto pronto"; interrupção no meio para o fluxo.
- Com Piper: `audio` chega em ordem e o PCM toca.

## O que fica para o Leo

- Revisar as decisões marcadas.
- Chave da ElevenLabs, se quiser a linha de base de nuvem medida.
- Escrever o texto da ADR 4b.
