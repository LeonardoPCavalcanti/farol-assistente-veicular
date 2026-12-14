# Banda estreita: o microfone dos óculos chega a 8 kHz

**Data.** 05/11/2026, escrito antes de transcrever o braço estreito e antes de
qualquer teste a seco. Só o dev. Sem acesso ao Polo.

## Por quê

A página oficial do Wearables Device Access Toolkit ("Integration overview",
atualizada em 24/09/2026,
https://wearables.developer.meta.com/docs/develop/dat/build-overview/) diz, na
seção de microfones: "To use the device's microphones for input, use HFP
(Hands-Free Profile). Audio is streamed as 8 kHz mono from the device to your
app." Conferido na página em 05/11.

Todo o corpus de ASR do trabalho (Piper, Kokoro, ruído rosa, cabine) foi
transcrito a 16 kHz. A 8 kHz o conteúdo útil vai só até 4 kHz, e as
consoantes fricativas ("s", "f", "x") têm energia acima disso. O que o TCC
reporta de reconhecimento, portanto, mede um canal melhor que o dos óculos. A
literatura de fala em banda estreita espera WER pior (Seltzer e Acero, ICASSP
2005, DOI 10.1109/ICASSP.2005.1415265), e a norma de viva-voz veicular de hoje
pede banda larga (ITU-T P.1110, 50 a 7.000 Hz).

## Desenho

- **Áudio e ruído:** os mesmos do plano de cabine (Kokoro `pf_dora` com o texto
  acentuado, DEMAND TCAR na mesma SNR da banda de 300 a 3400 Hz, mesmas
  sementes).
- **Larga:** os braços já medidos, `transcricoes-dev-voz-kokoro-acento-cabine-{small,turbo}.json`.
- **Estreita:** `RUIDO=cabine BANDA=estreita asr-vies.py`, saída em
  `transcricoes-dev-voz-kokoro-acento-cabine-estreita-{turbo,small}.json`.
  Depois do ruído, que é acústico e entra antes do microfone, cada clipe (o
  limpo inclusive) desce a 8 kHz com o filtro anti-alias do `resample_poly` e
  volta a 16 kHz para o Whisper. Conferido com ruído branco: a energia de 100 a
  3400 Hz passa inteira (razão 1,00), de 3400 a 3800 Hz fica 0,72, e acima de
  4200 Hz sobra 0,001.
- **Sem codec.** O HFP usa CVSD ou mSBC, e eles não estão aqui. O canal medido é
  o melhor caso da banda estreita; o real só pode ser igual ou pior.
- **Medida:** `ferramentas/banda-asr.mjs`, a mesma conta do `cabine-asr.mjs`
  (roteador da produção de 05/11, lexical, sem LLM; WER, roteamento por
  domínio, roubo, McNemar pareado no manual).
- **Ordem:** o turbo primeiro (API, um sorteio por SNR). O small (local, 3
  sorteios) roda depois, e só entra no resultado se terminar; se a máquina o
  interromper, retoma do ponto, como no plano de cabine.
- **Teste a seco:** depois deste commit, com 3 perguntas, só para conferir a
  ferramenta.

## Previsões, escritas antes de medir

- **B1.** No limpo, o canal sozinho muda pouco: no turbo, a WER estreita fica
  a no máximo 2 pontos da larga (2,5%) e o manual a no máximo 1 pergunta de
  6/24.
- **B2.** A WER estreita é maior que a larga em pelo menos 4 das 5 condições
  ruidosas do turbo.
- **B3.** No SNR -5 do turbo, a WER estreita fica pelo menos 3 pontos acima da
  larga (7,7%, então 10,7% ou mais).
- **B4.** No SNR -5 do turbo, o manual estreito fica igual ou abaixo do largo
  (7/24).
- **B5.** Símbolos 20/20, fora de escopo pelo menos 13/14 e roubo zero em toda
  condição do turbo estreito.
- **B6, se o small terminar.** No SNR -5 do small, WER estreita de 25% ou
  mais (larga: 21,6%).

## O que não se responde aqui

O codec do HFP, a posição do microfone na haste, e a fala humana. Esses três
só se medem com os óculos.

## Resultados do turbo (05/11/2026, registro linhas 2063 a 2164, commit bb6de90)

| Condição | WER larga | WER estreita | Manual larga | Manual estreita |
|---|---|---|---|---|
| limpo | 2,5% | 2,5% | 6/24 | 6/24 |
| snr20 | 2,3% | 1,8% | 7/24 | 7/24 |
| snr10 | 2,0% | 2,8% | 7/24 | 7/24 |
| snr5 | 2,3% | 2,3% | 8/24 | 8/24 |
| snr0 | 3,0% | 3,0% | 6/24 | 7/24 |
| snr-5 | 7,7% | 20,6% | 7/24 | 3/24 (b 4, c 0, p 0,125) |

Em toda condição: símbolos 20/20 e roubo 0/58. Fora de escopo: 14/14, menos
na estreita em snr-5, que dá 12/14. No limpo, 53 de 62 textos saíram iguais
entre as bandas.

**Previsões:**

- **B1, confirmada.** No limpo, o canal sozinho não muda a WER (2,5% contra
  2,5%) nem o manual (6/24).
- **B2, falhou.** A estreita só fica pior em 2 das 5 condições ruidosas
  (snr10 e snr-5). Até o snr0, as duas bandas ficam juntas.
- **B3, confirmada, e muito acima do previsto.** No snr-5 a WER quase
  triplica: de 7,7% para 20,6% (linhas 2152 e 2158).
- **B4, confirmada.** No snr-5 o manual cai de 7/24 para 3/24 (linhas 2147 e
  2153). As 4 perguntas discordantes vão todas para o mesmo lado. O McNemar dá
  0,125 (mid-p 0,0625), porque 4 discordantes não chegam a 0,05 (plano
  `2026-11-05-mcnemar-mid-p.md`).
- **B5, falhou.** Na estreita em snr-5, o fora de escopo dá 12/14, uma
  pergunta abaixo do piso de 13. Símbolos e roubo se mantiveram.
- **B6.** Fica para quando o small terminar.

**Leitura para o texto.** O canal de 8 kHz quase não custa nada até 0 dB.
O custo aparece no ruído extremo, que é onde a cabine com janela aberta ou ar
no máximo pode estar. Lá, a WER da banda estreita triplica e o manual perde
mais da metade das respostas. Esta é a primeira medida do trabalho que liga
o óculos real (HFP de 8 kHz) a uma perda de desempenho. Ela continua sendo de
bancada: voz sintética, e um canal simulado por reamostragem, sem codec.

## Resultados do small (05/11/2026, registro linhas 2263 a 2364, commit 6ffc77e)

| Condição | WER larga | WER estreita | Manual larga | Manual estreita |
|---|---|---|---|---|
| limpo | 5,6% | 5,5% | 6/24 | 6/24 |
| snr20 | 5,4% | 5,6% | 17/72 | 18/72 |
| snr10 | 5,9% | 7,1% | 18/72 | 18/72 |
| snr5 | 6,4% | 9,9% | 18/72 | 18/72 |
| snr0 | 9,2% | 16,8% | 17/72 | 12/72 |
| snr-5 | 21,6% | 67,3% | 8/72 | 6/72 |

As contagens de 72 juntam 3 sorteios por pergunta, então os p delas são
descritivos.

- **B6, confirmada, e muito além do previsto.** No snr-5 do small, a WER
  estreita é de 67,3%, contra o piso previsto de 25%.
- **O small sente o canal antes do turbo.** No turbo, as bandas empatam até
  0 dB. No small, a estreita já piora a partir de 5 dB (6,4% para 9,9%), e em
  0 dB quase dobra (9,2% para 16,8%). Nesse ponto o manual cai de 17/72 para
  12/72.

**Leitura para o texto.** Com o canal de 8 kHz dos óculos, o Whisper local
pequeno fica inutilizável no ruído forte de cabine. O turbo na nuvem aguenta
até 0 dB. A escolha do reconhecedor no caminho HFP deixa de ser só uma
questão de latência ou de custo: ela decide se o sistema funciona com o
carro barulhento.
