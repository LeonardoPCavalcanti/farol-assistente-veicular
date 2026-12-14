# Ruído de cabine real contra ruído rosa, na mesma SNR da banda da fala

**Data.** 04/11/2026, escrito antes de transcrever os braços de cabine. Só o
dev. Sem acesso ao Polo (adendo de 04/11 ao plano de validação).

## Por quê

A curva de robustez do TCAR inteiro foi medida com ruído rosa sintético. O
Glasses2Car declarou que não avaliou ruído de cabine, e sem o carro não há como
gravar a cabine do Polo. O que existe de público e real: a DEMAND (Thiemann,
Ito e Vincent, 2013), com 300 s de interior de carro de passeio (TCAR), 16
microfones, gravada em Rennes. Fonte, licença e MD5 em
`servidor/dados/ruido/ORIGEM.txt`. O áudio fica fora do git.

Pergunta: **na mesma SNR da banda da fala, o ruído de cabine real atrapalha o
reconhecimento e o roteamento mais ou menos que o ruído rosa?**

## Controle feito antes deste plano

1. **A SNR de banda larga não serve para este ruído.** 97% da energia do
   canal 1 do TCAR está abaixo de 60 Hz, e 36% abaixo de 20 Hz. Na SNR nominal
   de -5 dB, a fala fica 27 dB acima da cabine na banda de 300 a 3400 Hz,
   contra 0,1 dB do ruído rosa. Comparar pela SNR nominal mediria o espectro,
   não a dificuldade.
2. **Calibração adotada.** Para cada clipe (pergunta, SNR, semente) mede-se a
   SNR na banda de 300 a 3400 Hz que o ruído rosa daquele mesmo sorteio
   produz, e o trecho de cabine (início sorteado com a mesma semente,
   passa-alta de 80 Hz, o corte típico de microfone de telefone) é escalado
   para dar a mesma SNR na banda. Nos 930 clipes ruidosos, a diferença entre
   as duas SNRs na banda foi 0,0 dB, e o mesmo sorteio repete o mesmo áudio.
3. Depois do passa-alta, 96% da energia da cabine fica entre 80 e 300 Hz,
   logo abaixo da banda da fala. Esse é o caráter do ruído que o rosa não tem.
4. **Teste a seco, e o que ele mostrou.** Com 3 perguntas (G001, G031, G076)
   nos dois ASRs, a ferramenta rodou, o controle do limpo deu 3/3 nos dois, e
   o arquivo de cabine recusou retomar com `RUIDO=rosa`. Achou um defeito
   (o braço rosa contava as 62 perguntas contra 3 da cabine), corrigido antes
   da medida. **Declaração:** esse teste me deixou ver, em 3 perguntas, a WER
   da cabine abaixo da do rosa no SNR -5. As previsões abaixo foram escritas
   depois disso, e por isso a direção da WER (K3) vale como previsão fraca.

## Desenho, fixado agora

- **Áudio:** Kokoro `pf_dora` com o texto acentuado (`audio-voz-kokoro-acento`),
  o instrumento mais limpo do plano de voz e acento.
- **Rosa:** os braços já medidos, `transcricoes-dev-voz-kokoro-acento-{small,turbo}.json`.
- **Cabine:** `RUIDO=cabine asr-vies.py {small,turbo}`, saída em
  `transcricoes-dev-voz-kokoro-acento-cabine-{small,turbo}.json`. Mesmas SNRs
  nominais e sementes; cada linha grava `snr_banda_db`.
- **Medida:** `ferramentas/cabine-asr.mjs`, roteador da produção com os dois
  domínios, lexical, sem LLM. Por ASR e condição: WER, roteamento por domínio,
  roubo para o `conect2ai`, e McNemar exato pareado no manual por (pergunta,
  condição, semente). No small cada condição ruidosa tem 72 pares, 3 por
  pergunta: o p ali é descritivo, porque a unidade é a pergunta. No turbo cada
  condição tem 24 pares, um por pergunta.

## Previsões, escritas antes de medir

- **K1, controle.** No limpo os dois braços leem o mesmo áudio: o small dá
  62/62 textos iguais; o turbo, 58/62 ou mais.
- **K2, controle.** A SNR mediana na banda da cabine por condição fica a 0,1
  dB da do rosa (25,2; 15,1; 10,0; 5,2; 0,1).
- **K3, fraca.** A WER da cabine é menor ou igual à do rosa nas 10 células
  ruidosas (5 condições, 2 ASRs), e estritamente menor em pelo menos 8.
- **K4.** No SNR nominal -5 (banda 0 dB), o manual sob cabine fica igual ou
  acima do rosa nos dois ASRs.
- **K5.** Sob cabine: símbolos 20/20 no turbo e pelo menos 59/60 no small em
  toda condição; fora de escopo pelo menos 13/14 (turbo) e 40/42 (small) em
  toda condição; roubo para o `conect2ai` zero em toda condição.
- **K6.** A curva da cabine é quase plana: no SNR -5, o manual sob cabine
  fica a no máximo 2 perguntas do próprio limpo no turbo (6/24, então 4/24 ou
  mais) e em 12/72 ou mais no small.

## O que não se responde aqui

Qual SNR na banda a cabine do Polo produz no microfone dos óculos. Sem o
carro, o nível realista só pode vir de literatura publicada sobre SNR de fala
em veículo, e entra como faixa de referência, não como medida.

## Emenda antes dos resultados: a escala de um carro real

Escrita com os braços ainda transcrevendo, sem ter visto nenhum número deles.

A CAVEMOVE (Stefanakis e outros, arXiv 2508.19691, 2025, CC BY 4.0) mede a
SNR **ponderada em A** com voz de esforço normal no banco do motorista, num
microfone de referência da cabine, em quatro carros, um deles um VW. Para pôr
as condições deste plano na mesma escala, calculei a SNR ponderada em A dos
clipes (mediana das 62 perguntas, semente 1). É propriedade do estímulo, não
do resultado.

| Condição | Banda 300 a 3400 Hz | Ponderada em A, rosa | Ponderada em A, cabine |
|---|---|---|---|
| snr20 | 25,2 | 22,4 | 20,8 |
| snr10 | 15,1 | 12,5 | 10,9 |
| snr5 | 10,0 | 7,3 | 5,9 |
| snr0 | 5,2 | 2,5 | 0,3 |
| snr-5 | 0,1 | -2,6 | -4,0 |

No VW da CAVEMOVE, com janelas fechadas e ventilação desligada: 21,1 dB
parado, 4,3 a 40 km/h, 1,0 a 70 km/h, -1,1 a 90 km/h. Janela da frente aberta
a 50 km/h: -3,1. Ventilação no nível 2, parado: 0,2. Então **snr5 a snr-5 da
cabine cobrem a cidade e a estrada com janelas fechadas**, e snr-5 chega à
janela aberta a 50 km/h.

Ressalva: o microfone da CAVEMOVE fica na cabine, e o dos óculos fica a uns
10 cm da boca, o que deve dar SNR maior. A tradução é, portanto, pessimista
para o produto. Nenhuma previsão muda com esta emenda.

## Resultados

Medido entre 04/11 e 05/11/2026, commit 2633066. As duas transcrições foram
interrompidas uma vez por falta de memória na máquina (small em 30/62, turbo
em 48/62) e retomadas do ponto em que pararam, com a mesma configuração (o
script recusa retomar com outra). Registro nas linhas 1685 a 1888
(ferramenta `cabine-asr`). Saída completa: `node ferramentas/cabine-asr.mjs`.

| Condição (banda) | small WER rosa / cabine | small manual rosa / cabine | turbo WER rosa / cabine | turbo manual rosa / cabine |
|---|---|---|---|---|
| limpo | 5,6% / 5,6% | 6/24 / 6/24 | 2,5% / 2,5% | 6/24 / 6/24 |
| snr20 (25 dB) | 5,3% / 5,4% | 18/72 / 17/72 | 2,5% / 2,3% | 6/24 / 7/24 |
| snr10 (15 dB) | 5,4% / 5,9% | 18/72 / 18/72 | 2,1% / 2,0% | 8/24 / 7/24 |
| snr5 (10 dB) | 7,4% / 6,4% | 20/72 / 18/72 | 3,8% / 2,3% | 7/24 / 8/24 |
| snr0 (5 dB) | 16,6% / 9,2% | 14/72 / 17/72 | 3,8% / 3,0% | 6/24 / 6/24 |
| snr-5 (0 dB) | 42,6% / 21,6% | 1/72 / 8/72 | 18,5% / 7,7% | 3/24 / 7/24 |

Símbolos 20/20 (60/60 no small), telemetria 3/4, roubo zero em todas as
condições dos dois ruídos.

### Previsões

- **K1, confirmada.** Textos iguais no limpo: 62/62 no small e 62/62 no turbo.
- **K2, confirmada.** SNR mediana na banda da cabine: 25,1; 15,2; 10,1; 5,2;
  0,1 no small e 25,2; 15,1; 10,0; 5,2; 0,1 no turbo.
- **K3, falhou.** A WER da cabine não ficou abaixo ou igual nas 10 células:
  no small, snr20 (5,4% contra 5,3%) e snr10 (5,9% contra 5,4%) ficaram um
  pouco acima. A segunda metade se manteve: estritamente menor em 8 das 10.
- **K4, confirmada.** No SNR -5 o manual sob cabine fica acima nos dois:
  8/72 contra 1/72 no small (b 0, c 7, p 0,016 descritivo, 3 pares por
  pergunta) e 7/24 contra 3/24 no turbo (b 1, c 5, p 0,22).
- **K5, confirmada.** Símbolos 20/20 e 60/60, fora de escopo de 41/42 a 42/42
  no small e 14/14 no turbo, roubo zero.
- **K6, metade.** No turbo confirmada: 7/24 no SNR -5, acima do próprio limpo
  (6/24). No small **falhou**: 8/72, abaixo dos 12/72 previstos.

### Leitura

1. **Na mesma SNR da banda, a cabine real atrapalha menos que o ruído rosa
   quando o ruído é forte, e igual quando é fraco.** Até a banda de 15 dB as
   duas WERs ficam a menos de meio ponto uma da outra. Na banda de 0 dB a
   cabine dá metade da WER do rosa nos dois reconhecedores (21,6% contra
   42,6% no small, 7,7% contra 18,5% no turbo). A explicação provável é o
   espectro: dentro da banda, a energia da cabine fica concentrada no começo
   (300 a 1000 Hz), e o rosa espalha energia nas consoantes, mais acima. É
   leitura, não medida.
2. **O turbo é praticamente plano sob a cabine.** Do limpo ao SNR -5 o manual
   vai de 6/24 a 7/24 e a WER de 2,5% a 7,7%. Na escala da emenda, isso cobre
   o VW da CAVEMOVE de 40 a 90 km/h com janelas fechadas.
3. **O small ainda cai no fim.** Com WER de 21,6% no SNR -5 o manual vai a
   8/72, então o reconhecedor local pequeno é o elo fraco em cabine ruidosa,
   e o grande não.
4. **O que não muda:** os números são de voz sintética. A curva de robustez
   que o texto reportava com o ruído rosa e o Piper era pessimista por dois
   motivos, a voz (plano de voz e acento) e o espectro do ruído (este plano).
