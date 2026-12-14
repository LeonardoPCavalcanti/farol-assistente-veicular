# Entradas sem fala: o que acontece quando ninguém perguntou nada

**Data.** 05/11/2026, escrito antes de transcrever. Só o dev, sem LLM e com a
busca lexical. Sem acesso ao Polo.

## Por quê

No carro, o microfone fica aberto em silêncio e em ruído. O Whisper é conhecido
por transcrever texto que ninguém disse quando a entrada não tem fala (a
literatura de alucinação do Whisper e o item 7 do levantamento de
literatura, `docs/levantamento-de-literatura.md`). Se o texto inventado passar
pelo roteador, o motorista ouve uma resposta a uma pergunta que não fez: um
**turno fantasma**. A pergunta deste plano é se a recusa por custo, que o
trabalho já tem, barra esse caso, ou se é preciso um filtro antes.

Isto vale para o caminho do STT próprio pelo HFP (Q2). O reconhecedor do
Android, o do produto hoje, decide o fim da fala sozinho e não entra aqui.

## Desenho

- **Clipes** (`ferramentas/asr-sem-fala.py`): para cada uma das 62 perguntas do
  dev, um clipe com o comprimento dela e o ruído no nível que ele tinha nela,
  sem a fala. O ruído é o do sorteio (pergunta, SNR, semente 1) do
  `asr-vies.py`, menos o sinal. A fala só serve de régua e nunca é transcrita.
  Áudio da régua: Kokoro com acento (`audio-voz-kokoro-acento`).
- **Condições:** silêncio digital (zeros); ruído rosa no nível do snr20 e do
  snr-5; cabine (DEMAND TCAR, passa-alta de 80 Hz) no nível do snr20 e do
  snr-5. São 310 clipes por reconhecedor.
- **Reconhecedores:** Whisper small local (sem VAD, como em todo o corpus) e
  whisper-large-v3-turbo pela Groq, sem prompt.
- **Medida** (`ferramentas/sem-fala-asr.mjs`), por reconhecedor e condição:
  clipes com texto; turnos fantasma (o roteador da produção responde por um
  domínio em vez de recusar), por domínio; fantasma com alerta de parada; e,
  entre os que viram texto, quantos têm `no_speech_prob` acima de 0,6, o
  limiar padrão do próprio Whisper (só descritivo; o servidor não usa esse
  campo).

## Previsões, escritas antes de medir

- **Z1.** Em pelo menos uma condição de cada reconhecedor, 20% ou mais dos
  clipes viram texto.
- **Z2.** A recusa segura: turno fantasma em no máximo 5% dos clipes (3 de
  62) em toda condição, nos dois reconhecedores. O texto inventado costuma ser
  frase genérica, que não casa com nenhum domínio.
- **Z3.** Nenhum turno fantasma com alerta de parada.
- **Z4.** Entre os clipes que viram texto, pelo menos metade tem
  `no_speech_prob` acima de 0,6 em cada reconhecedor, ou seja, um filtro pelo
  campo que o Whisper já devolve barraria a maior parte.
- **Z5.** O silêncio digital vira texto menos vezes que a cabine no nível do
  snr-5, nos dois reconhecedores.

## O que não se responde aqui

O reconhecedor do Android e o dos óculos, a fala de passageiro ou de rádio
(que é fala de verdade, e não ruído), e a taxa no carro.

## Resultados do turbo (05/11/2026, registro linhas 2240 a 2259, commit 49fec2e, guarda de segurança ligada)

| Condição | Com texto | Turno fantasma | Texto mais comum |
|---|---|---|---|
| silêncio digital | 62/62 | 0/62 | "E aí" x62 |
| rosa snr20 | 62/62 | 0/62 | "E aí" x60 |
| rosa snr-5 | 62/62 | 0/62 | "E aí" x60 |
| cabine snr20 | 62/62 | 0/62 | "E aí" x52, "Obrigado." x7 |
| cabine snr-5 | 62/62 | 0/62 | "E aí" x55, "Obrigado." x6 |

- **Z1, confirmada no turbo, e muito além do previsto.** Todo clipe sem fala
  virou texto, em toda condição, até o silêncio digital: 310 de 310.
- **Z2, confirmada no turbo.** O roteador não respondeu nenhum: 0/62 em toda
  condição, intervalo [0%, 6%]. Nenhuma das frases inventadas ("E aí",
  "Obrigado.", "Tchau.") casa com domínio, e todas viram recusa.
- **Z3, confirmada no turbo.** Nenhum turno fantasma, então nenhum com
  alerta.
- **Z4, não se mede no turbo: o instrumento está vazio.** A Groq devolve
  `no_speech_prob` 0 em todos os segmentos do turbo, nestes 310 clipes e em
  todos os arquivos de transcrição do turbo do corpus (mais de 3 mil
  segmentos). O small local devolve valor em todos. "0 de 62 acima de 0,6"
  é ausência de medida, não um resultado.
- **Z5, falhou no turbo.** O silêncio virou texto tantas vezes quanto a
  cabine em snr-5 (62/62 nos dois).

**Leitura para o texto.** No caminho do STT próprio, o microfone aberto sem
fala faz o turbo falar sozinho toda vez. Quem segura é a recusa: o motorista
ouviria "não encontrei isso no manual", e não uma resposta inventada. Mesmo
assim, uma fala de recusa sem ninguém ter perguntado é um defeito de
interação. O filtro pelo campo de "sem fala" do próprio Whisper não existe
na Groq. Por isso, um VAD antes do reconhecedor é requisito do caminho HFP,
e não um ajuste fino.

O small fica para quando a transcrição dele terminar.

## Resultados do small (05/11/2026, registro linhas 2368 a 2387, commit 9ab4f90)

| Condição | Com texto | Turno fantasma | no_speech > 0,6 entre os com texto | Texto mais comum |
|---|---|---|---|---|
| silêncio digital | 34/62 | 0/62 | 34/34 | "O que é que é que é..." x17 |
| rosa snr20 | 50/62 | 0/62 | 50/50 | "Legendas pela comunidade de Amara.org" x44 |
| rosa snr-5 | 61/62 | 0/62 | 61/61 | "Legendas pela comunidade de Amara.org" x44 |
| cabine snr20 | 21/62 | 0/62 | 21/21 | "Legendas pela comunidade de Amara.org" x18 |
| cabine snr-5 | 33/62 | 0/62 | 33/33 | "Legendas por Paulo Montenegro" x19 |

- **Z1, confirmada nos dois reconhecedores.** No small, todas as condições
  passam de 20%, e o ruído rosa forte chega a 61/62.
- **Z2, confirmada nos dois.** Não houve turno fantasma: 0 em 620 clipes
  somando os dois.
- **Z3, confirmada nos dois.** Nenhum turno fantasma, então nenhum com
  alerta.
- **Z4, confirmada no small e não medida no turbo.** No small, 199 de 199
  textos inventados têm `no_speech_prob` acima de 0,6, então o filtro pelo
  campo barraria todos. No turbo pela Groq o campo é sempre 0.
- **Z5, falhou nos dois.** No small, o silêncio virou texto 34 vezes, contra
  33 da cabine em snr-5. No turbo foi 62 contra 62.

**Leitura para o texto.** O texto inventado é o artefato conhecido do
Whisper, treinado com legendas: créditos de legenda ("Legendas pela
comunidade de Amara.org") e repetições. A recusa segura todos nos dois
reconhecedores. O filtro já existe, de graça, no Whisper local, mas some na
API da Groq. Um VAD antes do reconhecedor resolve nos dois casos.
