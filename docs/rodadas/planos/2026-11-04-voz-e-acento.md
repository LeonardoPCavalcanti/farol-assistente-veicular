# Voz e acento: quanto do manual falado se perde antes do reconhecedor

**Data.** 04/11/2026, escrito antes de sintetizar ou transcrever qualquer
pergunta nos braços novos.

## Por quê

O plano do viés do ASR (31/10) terminou com o manual limpo em 3/24 no
Whisper small e 5/24 no `whisper-large-v3-turbo`, contra 8/24 no texto do
gabarito. As perguntas que o turbo perde contra o texto são três:

| Pergunta | Texto do gabarito | O que o turbo ouviu |
|---|---|---|
| G031 | qual a pressao certa dos pneus do meu carro | Rola pessoal seta dos pneus do meu carro. |
| G056 | o que e o Think Blue | Ok, ouvinte do Lou. |
| G062 | o que e o ESS | O que é o OSS? |

A G031 é ouvida errada do mesmo jeito pelo small ("Fala pensar o seta"), e a
leitura de 31/10 foi "aponta para a voz". Há uma causa mais estreita que não
foi testada: **o texto que a voz lê está sem acento**, porque o gabarito é
escrito sem acento. O Piper lê "pressao", não "pressão", e "o que e", não "o
que é". Duas das três perdas do turbo têm acento no meio. Nenhum motorista
fala sem acento, então essa perda é do instrumento, não do produto.

Duas perguntas:

1. **A voz muda o número?** Kokoro `pf_dora` pelo Voicebox, a voz de menor
   WER na tabela de TTS de 28/10 (10,2% no small, linha 240), contra o Piper.
2. **O acento muda o número?** O mesmo texto com os acentos de volta.

## Controle feito antes deste plano

Antes de escrever o plano, conferi se o Kokoro repete o áudio, porque o Piper
não repete (emenda de 31/10). Três sínteses de "qual a pressao certa dos pneus
do meu carro" com semente 1 deram os mesmos 128.444 bytes e o mesmo hash, e o
mesmo com o texto acentuado (126.044 bytes, outro hash). O Kokoro com semente
é determinístico, e o acento muda o áudio.

## Desenho, fixado agora

- **Texto lido** (`dados/falas-acentuadas.json`, commitado com este plano):
  o texto do gabarito de cada uma das 62 perguntas do dev com os acentos de
  volta. 31 das 62 mudam. `asr-vies.py` recusa a fala que, sem os acentos, não
  sai igual ao gabarito letra por letra; conferido com um mutante ("correta"
  no lugar de "certa" na G031), que é recusado. O roteamento e a WER continuam
  contra o gabarito, com a normalização sem acento de `comparar-asr`.
- **Áudio** (`asr-vies.py audio-voz`), em cache fora do git:
  - `piper`: o áudio de 31/10 (`audio-vies`), sem refazer;
  - `piper-acento`: Piper sobre as falas acentuadas, um sorteio;
  - `kokoro` e `kokoro-acento`: Kokoro `pf_dora`, semente 1.
- **ASR:** `small` (local, CONFIG do t2, 16 sementes por SNR) e `turbo` (Groq,
  semente 1 de cada SNR), os dois sem prompt. São 6 braços novos, mais os 2 de
  31/10 que entram como Piper sem acento.
- **Medida** (`ferramentas/voz-asr.mjs`): o roteador da produção com os dois
  domínios, lexical, sem LLM, como em `vies-asr.mjs`. Por braço e condição:
  roteamento por domínio, roubo para o `conect2ai` e WER. No limpo, a lista
  das perguntas de manual que cada braço acerta e o que cada um ouviu nas 8
  que o texto acerta. McNemar exato pareado no manual, por ASR: Piper contra
  Piper com acento, Kokoro contra Kokoro com acento, Piper contra Kokoro,
  Piper contra Kokoro com acento; no limpo e em todas as condições (a última é
  descritiva, porque a mesma pergunta se repete).
- **Teste a seco:** com só os dois braços de 31/10, a ferramenta reproduziu
  3/24 (small) e 5/24 (turbo) no manual limpo, com o registro desviado.

**Confusão que fica:** Piper com e sem acento são dois sorteios diferentes da
voz. A diferença entre eles soma acento e sorteio. Por isso o efeito do acento
se lê no Kokoro, que não sorteia, e no Piper só como confirmação.

## Previsões, escritas antes de medir

- **A1.** O cache do Kokoro se confere: ressintetizar 3 perguntas no fim dá
  bytes iguais aos do cache.
- **A2.** WER limpa no small: Kokoro sem acento abaixo de 15% (Piper 22,0%).
- **A3.** O acento devolve a G031: com acento, o turbo acerta a G031 nas duas
  vozes.
- **A4.** O acento, sozinho, rende mais que a voz sozinha no manual limpo do
  turbo: Kokoro com acento menos Kokoro sem acento é maior que Kokoro sem
  acento menos Piper sem acento.
- **A5.** O melhor braço (Kokoro com acento, turbo) fica entre 6/24 e 8/24 no
  manual limpo. Não passa do texto, porque o teto é o roteamento lexical.
- **A6.** A G056 ("Think Blue") continua errada em todos os braços: é nome em
  inglês lido por voz em português, e o acento do "é" não ajuda nisso.
- **A7.** Fora de escopo fica em 14/14 no limpo em todos os braços, e o roubo
  para o `conect2ai` fica em 0/58 no limpo.
- **A8.** Nenhum par fica com p abaixo de 0,05 no manual limpo (24 perguntas).

## Resultados

Medido em 04/11/2026, 21h44, commit f88f1cb com o registro modificado
(linhas 1203 a 1554, ferramenta `voz-asr`). Saída completa: `node
ferramentas/voz-asr.mjs`.

**Emenda ao desenho.** O desenho diz "16 sementes por SNR" no small. Está
errado: a CONFIG do t2 tem 3 sementes de ruído por SNR, e 16 é o número de
transcrições por pergunta (o limpo mais 5 SNR vezes 3 sementes). Por isso o
small soma 384 pares em todas as condições (24 no limpo mais 5 vezes 72) e o
turbo, com uma semente, 144. Nada foi medido de outro jeito: só a frase do
plano estava errada.

### Manual no limpo (24 perguntas) e WER no limpo (62)

| Áudio | small | WER small | turbo | WER turbo |
|---|---|---|---|---|
| Piper (31/10) | 3/24 | 22,0% | 5/24 | 14,1% |
| Piper com acento | 5/24 | 15,5% | 6/24 | 10,6% |
| Kokoro | 4/24 | 10,2% | 7/24 | 6,4% |
| Kokoro com acento | 6/24 | 5,6% | 6/24 | 2,5% |
| texto do gabarito | 8/24 | | 8/24 | |

Símbolos 20/20, telemetria 3/4, fora de escopo 14/14 e roubo 0/58 no limpo
nos oito braços.

### Previsões

- **A1, confirmada.** Ressintetizei G031, G056 e G076 numa pasta nova depois
  de todas as transcrições, com e sem acento: 6/6 iguais ao cache, amostra por
  amostra.
- **A2, confirmada.** WER limpa do Kokoro sem acento no small: 10,2%, abaixo
  de 15%.
- **A3, confirmada.** Com acento, o turbo ouve "Qual a pressão certa dos
  pneus do meu carro?" nas duas vozes. Mas o Kokoro sem acento também acerta
  a G031 no turbo, então no Kokoro a G031 não precisava do acento.
- **A4, falhou.** No turbo, o acento sozinho (Kokoro com acento menos Kokoro)
  deu 6 menos 7, ou seja, menos 1. A voz sozinha (Kokoro menos Piper) deu 7
  menos 5, ou seja, mais 2. Previ o contrário. A diferença é uma pergunta só,
  a G043 ("como engato o freio de mao"), que o texto do gabarito erra: sem
  acento o turbo ouviu "freio de mal" e o erro caiu na rota certa; com acento
  ouviu "freio de mão", certo, e errou a rota como o texto erra.
- **A5, número confirmado, premissa falhou.** Kokoro com acento no turbo deu
  6/24, dentro de 6 a 8. Mas não é o melhor braço: o melhor foi Kokoro sem
  acento no turbo, com 7/24, e pela G043, que é acerto por acaso.
- **A6, confirmada.** A G056 erra nos oito braços. O mais perto foi Kokoro
  com acento no turbo, que ouviu "O que é o ThinkBlue?", com as duas palavras
  coladas, e mesmo assim não roteou.
- **A7, confirmada.** 14/14 e 0/58 no limpo nos oito braços.
- **A8, confirmada.** O menor p no manual limpo foi 0,25 (Piper contra Kokoro
  com acento, no small, b 0 e c 3).

### Leitura

1. **A voz e o acento mudam muito a WER e pouco o roteamento.** No turbo a
   WER limpa cai de 14,1% para 2,5% (quase seis vezes), e o manual sobe de
   5/24 para 6/24. No small cai de 22,0% para 5,6%, e o manual sobe de 3/24
   para 6/24. Nenhuma diferença no manual limpo é significativa, então a
   leitura honesta é que o efeito sobre o roteamento não se distingue de zero
   com 24 perguntas.
2. **A perda de 8/24 para 3/24 (31/10) era, em boa parte, do instrumento.**
   Com a voz mais limpa e o texto acentuado, os dois reconhecedores param em
   6/24. O que sobra contra o texto são a G056 ("Think Blue") e a G062
   ("ESS"), as duas nomes ou siglas estrangeiras. Essa perda parece do
   reconhecedor de verdade, e é a que se espera ver no carro.
3. **Sob ruído, a voz domina.** No SNR -5, a WER do turbo é 94,9% com o
   Piper e 18,5% com o Kokoro com acento (24,5% sem acento), e os símbolos
   ficam em 13/20 contra 20/20. A curva de robustez medida com o Piper é pessimista por causa da
   voz, não só do ruído. Isso não vira número do TCC sem a gravação real do
   Polo; fica como ameaça ao instrumento.
4. **Agregado de todas as condições, só descritivo.** No small, o acento
   ganha no Kokoro (54/384 para 77/384, b 5 e c 28) e no Piper (39/384 para
   57/384). A mesma pergunta se repete 16 vezes, então o p desse agregado não
   é teste.
5. **Hipótese nova, sem mexer em nada agora:** "ThinkBlue" colado não casa
   com "think blue" do vocabulário. Separar nome colado na normalização seria
   uma mudança de código, que só vale com plano próprio e medida no dev; o
   vocabulário não se edita para isso.

### O que muda no texto

- O número de reconhecimento de voz sintética do TCC passa a ser reportado
  com Kokoro e texto acentuado, ao lado do Piper, e com a voz declarada como
  ameaça ao instrumento.
- A frase de 31/10 "o Whisper derruba o manual de 8/24 para 3/24" precisa da
  ressalva de que, com outra voz e o texto acentuado, o mesmo Whisper fica em
  6/24.
