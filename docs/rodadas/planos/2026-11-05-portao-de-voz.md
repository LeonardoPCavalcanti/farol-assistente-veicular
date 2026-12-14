# Portão de voz: um detector de fala antes do reconhecedor

**Data.** 05/11/2026, escrito antes de medir. Só o dev, sem LLM e sem Polo.

## Por quê

O plano das entradas sem fala (`2026-11-05-entradas-sem-fala.md`) mostrou que
o microfone aberto sem ninguém falando vira texto em 310/310 clipes no turbo e
em 199/310 no small. A recusa segurou todos, mas o motorista ouviria uma
recusa a uma pergunta que não fez. O filtro pelo `no_speech_prob` não existe
na Groq. A proposta daquele plano foi um detector de voz (VAD) antes do
reconhecedor, no caminho do STT próprio pelo HFP (Q2). Este plano mede esse
portão dos dois lados: quanto ele barra do que não é fala e quanto ele perde
do que é fala.

## Desenho

- **Detector:** o Silero VAD v6 que vem dentro do faster-whisper 1.2.1
  (`faster_whisper.vad.get_speech_timestamps`, `silero_vad_v6.onnx`), com as
  opções padrão da biblioteca (`VadOptions()`: limiar 0,5, `min_speech_duration_ms`
  0, `speech_pad_ms` 400). Nenhum ajuste. Nada de rede, roda local.
- **Regra do portão, fixada agora:** o clipe passa para o reconhecedor se o
  detector achar pelo menos um trecho de fala; senão, é descartado e o
  assistente não fala nada.
- **Lado sem fala:** os mesmos 310 clipes do plano anterior, regerados pela
  mesma função (`ruido_sem_fala` de `asr-sem-fala.py`): silêncio digital,
  rosa e cabine no nível do snr20 e do snr-5.
- **Lado com fala:** as 62 perguntas do dev na voz Kokoro com acento
  (`audio-voz-kokoro-acento`), com o mesmo ruído somado, nas condições limpo,
  rosa snr20, rosa snr-5, cabine snr20 e cabine snr-5. É o mesmo sinal que o
  reconhecedor ouviu nas medidas de cabine e de voz.
- **Canal:** cada clipe nos dois canais, banda larga (16 kHz) e banda
  estreita (16 para 8 para 16 kHz, `canal_hfp`), porque o HFP é 8 kHz.
- São 620 clipes por canal, 1240 no total. Ferramentas:
  `ferramentas/vad-portao.py` (detecta e grava `dados/asr/vad-portao.json`) e
  `ferramentas/vad-portao.mjs` (conta e registra).
- **Medidas, por canal e condição:** clipes sem fala que passam o portão
  (falso aceite) e clipes com fala barrados (fala perdida), com Wilson.

## Previsões, escritas antes de medir

- **P1.** Silêncio digital: 0/62 passam, nos dois canais.
- **P2.** Ruído no nível do snr20 (rosa e cabine): no máximo 3/62 (5%) sem fala
  passam, nos dois canais.
- **P3.** Ruído no nível do snr-5: no máximo 12/62 (20%) sem fala passam, em
  cada tipo de ruído e canal. O Silero foi treinado para ruído estacionário,
  mas aqui o ruído está 5 dB acima de onde a fala estaria.
- **P4.** Fala limpa e em snr20: 62/62 passam, nos dois canais.
- **P5.** Fala em snr-5: pelo menos 56/62 (90%) passam, em cada tipo de ruído
  e canal.
- **P6.** O canal estreito não muda o resultado em mais de 3 clipes em
  nenhuma condição, de nenhum lado.

## Leitura que se compromete agora

Se P1 a P5 se confirmarem, o portão entra como requisito do caminho HFP com
custo medido. Se P5 falhar, o portão troca turno fantasma por pergunta
perdida no ruído forte. Nesse caso o texto do TCC tem que dizer qual dos dois
erros é pior para o motorista, e o limiar fica como trabalho futuro. O limiar
não se ajusta nestes clipes, porque o ajuste e a medida seriam o mesmo
conjunto.

## O que não se responde aqui

A fala de passageiro, de rádio ou de navegador (que é fala, e o portão deixa
passar por construção). O silêncio antes e depois da pergunta, que no carro
existe e aqui não, porque cada clipe tem o comprimento da pergunta. O efeito
do recorte do VAD na WER, porque o portão decide sobre o clipe inteiro e não o
corta. O microfone dos óculos e o do carro.

## Resultados (05/11/2026, registro linhas 2391 a 2410, commit e50528c)

| Lado | Condição | Banda larga | Banda estreita |
|---|---|---|---|
| sem fala, passa (falso aceite) | silêncio digital | 0/62 | 0/62 |
| | rosa snr20 | 0/62 | 0/62 |
| | rosa snr-5 | 0/62 | 0/62 |
| | cabine snr20 | 0/62 | 1/62 (G006) |
| | cabine snr-5 | 0/62 | 0/62 |
| com fala, barrada (fala perdida) | limpo | 0/62 | 0/62 |
| | rosa snr20 | 0/62 | 0/62 |
| | rosa snr-5 | 0/62 | 0/62 |
| | cabine snr20 | 0/62 | 0/62 |
| | cabine snr-5 | 13/62 [13%, 33%] | 27/62 [32%, 56%] |

- **P1, confirmada.** O silêncio digital nunca passa.
- **P2, confirmada.** No nível do snr20, passou 1 clipe sem fala em 248 (cabine
  em banda estreita).
- **P3, confirmada, e muito abaixo do limite.** No nível do snr-5, nenhum
  clipe sem fala passou, em nenhum ruído ou canal. O limite previsto era 12.
- **P4, confirmada.** Fala limpa e em snr20 passam 62/62 nos dois canais.
- **P5, falhou na cabine.** No ruído rosa em snr-5 a fala passa 62/62. Na
  cabine em snr-5 o portão barra 13/62 em banda larga e 27/62 em banda
  estreita, contra o mínimo previsto de 56/62 passando.
- **P6, falhou.** Na cabine em snr-5 o canal estreito barra 14 perguntas a
  mais que o largo, e o limite previsto era 3.

**Depois de ver, descritivo (linhas 2411 a 2414).** O custo do portão não é
o número de barradas, porque parte delas o reconhecedor já perdia. No mesmo
áudio, sem portão, o turbo roteia certo 44/62 na cabine em snr-5 em banda
larga e 38/62 em banda estreita. Das 13 barradas em banda larga, o turbo
acertava 7. Das 27 em banda estreita, acertava 13. O 44/62 bate com a soma
das linhas 1877 a 1880 da medida de cabine (7 + 20 + 3 + 14), o que confere o
caminho.

**Leitura para o texto.** O portão faz o que o plano das entradas sem fala
pedia: o microfone aberto deixa de virar fala do assistente em 619 de 620
clipes sem fala, nos dois canais. O custo aparece só onde o ruído da cabine
é mais forte que a voz, e é maior justamente no canal do HFP. Ali o portão
cala o assistente em 27 de 62 perguntas, e 13 delas o turbo teria acertado.
O ruído rosa no mesmo nível não custa nada. Uma explicação possível, que não
foi medida: a cabine concentra energia nas baixas frequências, onde está a
voz, e o canal de 8 kHz tira a parte alta da voz, onde ela ainda se separava
do ruído.

O portão troca um erro por outro. Sem ele, o motorista que não perguntou nada
ouve uma recusa. Com ele, o motorista que perguntou em ruído forte não ouve
nada. A saída fácil, falar "não ouvi, pode repetir?" quando houver som e
nenhum trecho de fala, não resolve: os clipes de ruído sem fala também têm
som, e o assistente voltaria a falar sozinho em todos eles. O que este plano
dá ao texto é o tamanho de cada lado da troca, medido no mesmo áudio: 310 de
310 recusas faladas sem pergunta no turbo (plano das entradas sem fala)
contra 0 de 310 com o portão, e 13 de 62 perguntas que o turbo acertaria e
que o portão cala na cabine em snr-5 pelo canal do HFP. Escolher entre os
dois é decisão de projeto. O limiar do Silero fica como trabalho futuro,
porque ajustá-lo nestes clipes mediria o ajuste no próprio conjunto. No
produto de hoje, o reconhecedor do Android decide o fim da fala sozinho, e
nada disso se aplica.
