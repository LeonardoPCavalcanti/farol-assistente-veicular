# Segundo domínio sob ruído de reconhecimento, e latência por domínio

**Data.** 31/10/2026, escrito antes de rodar. Continuação de
`2026-10-31-segundo-dominio.md`, que mediu o domínio de telemetria só com o
texto limpo do gabarito.

## Por quê

O domínio `conect2ai` reconhece a intenção por casamento de trecho de
palavra (`intencaoDe`, vocabulário do Glasses2Car), não por escore. Isso tem
duas consequências opostas sob ruído de reconhecimento: uma palavra-chave mal
ouvida derruba a pergunta inteira (não há escore parcial), e uma palavra-chave
ouvida onde não foi dita rouba a pergunta de outro domínio. O texto limpo não
mede nenhuma das duas.

## O que se mede

Ferramenta nova, `ferramentas/segundo-dominio-sob-ruido.mjs`, sem LLM, sem
embeddings, só o dev, sobre as transcrições reais do Whisper que já existem
(`dados/asr/transcricoes-dev-t2.json`: limpo, e SNR 20, 10, 5, 0 e -5 com 3
sementes de ruído; 16 por pergunta). Roteador da produção (`montarRoteador`,
com o domínio novo), conta de `pontuarCaso`.

1. **Roteamento por domínio esperado e condição**: conect2ai, manual,
   símbolos e nenhum, cada um com seu denominador fixo.
2. **Roubo**: transcrições de pergunta que não é de telemetria roteadas para
   `conect2ai`, por condição. Denominador fixo, 58 perguntas vezes o número de
   transcrições de cada condição.
3. **Destino do erro** das perguntas de telemetria: para onde vão quando não
   vão para `conect2ai`.
4. **Latência por domínio**, em processo: tempo de `rotear` em cada pergunta
   limpa do dev, 20 repetições depois de 3 de aquecimento, mediana e p95 por
   domínio obtido. É o custo do servidor sem LLM e sem voz; não é TTFA.

## Previsões registradas

- **N1.** Na condição limpa do Whisper, conect2ai roteia 3/4, como no texto
  do gabarito (o Whisper limpo não troca as palavras-chave).
- **N2.** O roubo é zero em todas as condições (0 de 58 x 16 = 928): o
  vocabulário do domínio novo não aparece por acaso em transcrição de
  pergunta sobre manual ou símbolo.
- **N3.** O domínio novo cai mais devagar que o manual até SNR 5 e mais
  depressa abaixo: até SNR 5 a fração certa de conect2ai fica a no máximo
  1 pergunta (25 pontos) da limpa, e em SNR -5 fica abaixo de 50%.
- **N4.** Latência mediana de `rotear` abaixo de 5 ms para os três domínios;
  conect2ai e símbolos abaixo de 1 ms; manual é o mais lento (busca lexical
  no índice).

Os números de N3 têm 4 perguntas por condição (12 transcrições por SNR).
Qualquer fração aqui sai com intervalo de Wilson e não sustenta afirmação de
acurácia, só de forma da curva; isso fica dito no resultado.

## Resultado (31/10/2026)

`node ferramentas/segundo-dominio-sob-ruido.mjs`, registro linhas 889 a 926.
Roteamento certo por domínio esperado, Wilson 95%:

| Condição | conect2ai | manual | símbolos | nenhum | roubo para conect2ai |
|---|---|---|---|---|---|
| limpo | 3/4 [30%, 95%] | 2/24 [2%, 26%] | 20/20 [84%, 100%] | 14/14 | 0/58 |
| SNR 20 | 9/12 [47%, 91%] | 6/72 | 60/60 | 42/42 | 0/174 |
| SNR 10 | 9/12 | 9/72 | 60/60 | 42/42 | 0/174 |
| SNR 5 | 8/12 [39%, 86%] | 8/72 | 59/60 | 42/42 | 0/174 |
| SNR 0 | 8/12 | 3/72 | 56/60 | 42/42 | 0/174 |
| SNR -5 | 4/12 [14%, 61%] | 5/72 | 41/60 [56%, 79%] | 42/42 | 1/174 |

Latência de `rotear` em processo (mediana / p95, ms): conect2ai 0,007 /
0,20; símbolos 0,022 / 0,030; manual 0,239 / 0,355; nenhum 0,246 / 0,380.

| Previsão | Medido | Situação |
|---|---|---|
| N1, limpo do Whisper 3/4 | 3/4 | confirmada |
| N2, roubo zero em todas as condições | 1 de 928, em SNR -5 | **falhou** |
| N3, até SNR 5 a no máximo 25 pontos da limpa; SNR -5 abaixo de 50% | 75, 75, 67% contra 75%; 33% | confirmada nos números; a comparação com o manual não se testa (ver abaixo) |
| N4, mediana abaixo de 5 ms; conect2ai e símbolos abaixo de 1 ms; manual o mais lento | todas abaixo de 0,25 ms; 0,007 e 0,022; manual empata com nenhum | confirmada |

**O medidor antes do número.** O manual em 2/24 no limpo, contra 8/24 da
ablação no texto do gabarito, parecia defeito da ferramenta. Controle: o
mesmo roteador, no texto do gabarito, dá 8/24, 20/20, 14/14 e 3/4, igual à
ablação. A queda é do reconhecimento: nenhuma das 62 transcrições limpas é
idêntica ao texto, e as seis perguntas de manual perdidas foram ouvidas
como "Fala testar o seta dos pneus do meu carro" (pressão certa), "como nigo
piloto-automático", "O querido SS" (o ESS), "caixa de fuziveis".

**Por que N2 falhou, e o que isso ensina.** A transcrição de G012 em SNR -5,
"Eu tenho um orgulho de vingança de condução de todo mundo", foi para o
domínio de telemetria porque `conducao` está no vocabulário de
comportamento, junto com `direcao`. Uma em 928 é pouco, mas a causa não é o
ruído: são palavras genéricas num carro. Conferido no roteador da produção
com três frases escritas para isto (sondas, não perguntas do gabarito):
"a direção está pesada" e "a direção elétrica falhou" vão para conect2ai;
"a luz da direção acendeu no painel" vai para símbolos, que vem antes. O dev
não tem pergunta assim, e por isso o 0/58 do texto limpo não viu. O
vocabulário fica como foi portado (regra 2 do plano do segundo domínio); o
caso entra em ameaças à validade como limite da generalização do 0/58.

**Por que a comparação de N3 com o manual não se testa.** O manual já está
no piso no limpo do Whisper (2/24), então não há queda para comparar. O
que se pode dizer é que o domínio por palavra-chave sobrevive melhor ao
reconhecimento ruim do que a busca lexical com corte de confiança, até SNR 0
(8/12 contra 3/72), com 4 perguntas e intervalo largo.

**Ressalva de sempre.** Whisper small sobre voz sintetizada pelo Piper não é
o reconhecedor do Android com a voz do motorista. Isto mede a forma da
curva, não o desempenho no carro.
