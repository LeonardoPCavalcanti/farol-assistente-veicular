# Viés do reconhecimento pelo léxico da camada, e um ASR maior

**Data.** 31/10/2026, escrito antes de transcrever qualquer pergunta do dev.

## Por quê

No corpus t2 (voz Piper `pt_BR-faber-medium`, Whisper small), o roteamento do
manual cai de 8/24 no texto do gabarito para 2/24 já no áudio limpo
(`2026-10-31-segundo-dominio-sob-ruido.md`). O controle sobre o texto
reproduziu a ablação, então a queda é do reconhecimento. Mas o número soma
três fraquezas que não são de produção: a voz (WER de 19,5% no Whisper small,
contra 10,2% do Kokoro `pf_dora`, registro linhas 235 e 240), o modelo small,
e a busca lexical sem embeddings em cima. Este plano separa duas delas.

Duas perguntas:

1. **Um ASR maior muda o número?** `whisper-large-v3-turbo` pela Groq, a mesma
   chave do LLM.
2. **O léxico da camada de vocabulário, passado ao ASR como `initial_prompt`,
   recupera o manual?** É o mesmo mecanismo da camada (como o motorista fala)
   agindo antes, na decodificação, e não só na consulta. O corretor por
   dicionário (`correcao-asr.mjs`) age depois e fez saldo de 18 em 992
   transcrições.

## Desenho, fixado agora

- **Áudio:** idêntico ao t2. Mesma voz, mesmo ruído rosa, mesma semente por
  (pergunta, SNR, semente) de `asr-corpus.py`, que a ferramenta nova importa.
- **Braços** (`ferramentas/asr-vies.py`):
  - `small`: Whisper small local, CONFIG do t2, sem prompt. É o **controle**:
    tem de reproduzir o t2.
  - `small-prompt`: o mesmo com `initial_prompt`.
  - `turbo` e `turbo-prompt`: Groq `whisper-large-v3-turbo`, `language=pt`,
    temperatura 0. Só a semente 1 de cada SNR (limite de 20 requisições por
    minuto do plano gratuito): 6 condições por pergunta, não 16.
- **Prompt:** "Perguntas de um motorista sobre o carro: " seguido das chaves
  de `expansoes` de `dados/vocabulario.json`, na ordem do arquivo, até o último
  termo que cabe em 220 tokens do tokenizador do Whisper (a Groq aceita 224).
  Cabem 49 das 73 chaves (218 tokens); ficam fora as 24 últimas, de
  `gasolina` a `gastar menos`. O corte é pela ordem do arquivo, não pelo
  gabarito. O vocabulário foi escrito como português automotivo geral, mas
  entrou junto com o gabarito (ameaça I1), e isso vale aqui também.
- **Medida** (`ferramentas/vies-asr.mjs`): o roteador de produção com os dois
  domínios, lexical, sem LLM, a mesma conta de `segundo-dominio-sob-ruido.mjs`.
  Por braço e condição: roteamento certo por domínio esperado, roubo para
  `conect2ai`, WER contra o texto do gabarito, e **eco do prompt**
  (transcrição que contém "perguntas de um" ou "motorista sobre", que não
  estão em pergunta nenhuma do dev). Pareado por (pergunta, condição,
  semente), McNemar exato entre braços.
- Só o dev. Nenhum vocabulário, limiar ou prompt muda depois de ver número.

**Teste de fumaça antes deste plano**, com uma frase fora do gabarito ("Isto
é um teste de conexão do reconhecimento"): os dois provedores respondem, e
o small com prompt escreveu "Perguntas de um teste..." em 2 das 3 sementes
de SNR -5. Por isso a métrica de eco existe, e V5 foi escrita depois de ver
isso.

## Previsões registradas

- **V1, controle.** O braço `small` reproduz o t2 em 992 de 992 textos (CPU,
  int8, temperatura 0, mesmo áudio).
- **V2, ASR maior.** `turbo` sem prompt tem WER média no limpo abaixo da
  metade da do `small`, e o manual no limpo sobe de 2/24 para pelo menos 5/24.
- **V3, viés no small.** `small-prompt` leva o manual no limpo a pelo menos
  4/24, sem passar do teto do texto (8/24).
- **V4, sem significância.** Nenhuma das diferenças de manual no limpo
  (`small` contra `small-prompt`, `turbo` contra `turbo-prompt`) sai de
  p < 0,05 com 24 pares.
- **V5, eco.** Com prompt, o small ecoa o prompt em pelo menos 10% das
  transcrições de SNR -5, e em 0 do limpo.
- **V6, fora de escopo.** No limpo, o prompt muda a recusa das 14 fora de
  escopo em no máximo 1, nos dois modelos.
- **V7, interferência.** O prompt não aumenta o roubo para `conect2ai`: o
  corte não inclui `direcao` nem `conducao`, que não são chaves do
  vocabulário do manual.

## O que fica de fora, e por quê

- **Kokoro.** O Voicebox não está aberto nesta máquina agora. A voz é a
  fraqueza maior das três; o braço Kokoro fica para quando o app abrir.
- **Gravação no Polo e `mwdat-speech`.** Não têm substituto em laboratório.
  O número de produção é o do reconhecedor do aparelho, e a pergunta
  "aceita viés de contexto?" vai para o plano dos óculos.

## Emenda, 31/10/2026: o Piper é estocástico, e V1 falhou antes de medir

Escrita depois da primeira pergunta e antes de qualquer número de roteamento.

**O que aconteceu.** Na primeira pergunta (G001), o braço `small` repetiu só
8 dos 16 textos do t2. O Whisper não era a causa: o áudio de G001 saiu com
2241 ms, e no t2 tem 2345. Quatro sínteses seguidas da mesma frase deram
51200, 51456, 52224 e 50688 amostras. O VITS do Piper sorteia o ruído dentro
do onnx, sem semente exposta (piper-tts 1.8.0, o mesmo instalado antes do
t2). Então:

- **V1 falhou como escrita**, e a premissa do desenho ("áudio idêntico ao t2")
  era falsa.
- **O t2 é um sorteio só da voz e não se regenera.** O hash em
  `entradas-locais.sha256` congela esse sorteio, mas ninguém consegue
  reproduzi-lo. Isso vira ameaça à validade (C3, agora também do lado da voz).
- Pior para este plano: como escrito, cada braço sortearia o próprio áudio, e
  o pareamento entre braços não valeria.

**Correção do desenho.** `asr-vies.py audio` sintetiza cada pergunta uma vez
e guarda o áudio limpo em `dados/asr/audio-vies/` (fora do git, como o resto
de `dados/asr`). Todos os braços leem dali; o ruído continua com a semente de
`asr-corpus.py`. As transcrições parciais da primeira tentativa foram
apagadas antes de qualquer medida.

**V1 refeita.** O `small` sobre o áudio novo e o t2 são o mesmo ASR em dois
sorteios da voz. Previsão: o manual no limpo do `small` fica entre 0/24 e
5/24. A diferença para o 2/24 é a variação de sorteio que o número do t2
carrega sem dizer.

## Resultado (31/10/2026)

`node ferramentas/vies-asr.mjs`, registro linhas 962 a 1196. A
conferência refaz as 235 linhas: 335/335 iguais em 12 conferências, e o hash
das quatro transcrições novas está em `entradas-locais.sha256`. Controle de
instrumento: a linha do t2 nesta ferramenta dá manual limpo 2/24, telemetria
3/4 e roubo 1/174 em SNR -5, os mesmos números de `segundo-dominio-sob-ruido`.

**Roteamento certo do manual no limpo** (24 perguntas; no texto do
gabarito, 8/24):

| Braço | Manual limpo | WER limpo | Fora de escopo recusado |
|---|---|---|---|
| t2 (sorteio de 28/10, small) | 2/24 | 22,3% | 14/14 |
| small (sorteio novo) | 3/24 [4%, 31%] | 22,0% | 14/14 |
| small-prompt | 5/24 [9%, 40%] | 20,2% | 14/14 |
| turbo | 5/24 [9%, 40%] | 14,1% | 14/14 |
| turbo-prompt | 5/24 [9%, 40%] | 14,0% | 14/14 |

Pareados no limpo (McNemar exato, a pergunta como unidade):
- `small` contra `small-prompt`: b 0, c 2, p = 0,50.
- `turbo` contra `turbo-prompt`: b 0, c 0, p = 1,0.
- `small` contra `turbo`: b 0, c 2, p = 0,50.

A ferramenta também imprime o pareado juntando todas as condições
(`small` 39/384 contra `small-prompt` 64/384, b 1 c 26). Esse p não vale
como teste: a mesma pergunta entra 16 vezes, e a unidade fixada no plano de
rigor é a pergunta. Fica como descrição. A direção é a mesma em todas as
SNRs de 20 a -5 (manual 12 contra 14, 8 contra 15, 9 contra 14, 3 contra 9,
4 contra 7, em 72).

| Previsão | Medido | Situação |
|---|---|---|
| V1 como escrita, small reproduz o t2 | o Piper é estocástico; 163/992 textos iguais entre os dois sorteios | **falhou** (emenda acima) |
| V1 refeita, small no sorteio novo entre 0/24 e 5/24 | 3/24 | confirmada |
| V2, turbo com WER abaixo da metade e manual de pelo menos 5/24 | WER 14,1% contra 22,0% (64%, não menos de 50%); manual 5/24 | **falhou** na WER, confirmada no manual |
| V3, small-prompt entre 4/24 e 8/24 | 5/24 | confirmada |
| V4, nenhuma diferença significativa no limpo | p de 0,50 a 1,0 | confirmada |
| V5, eco em pelo menos 10% de SNR -5 e 0 no limpo | 9/186 (4,8%) em SNR -5, 1/186 em SNR 0, 0 no limpo | **falhou** (menos eco que o previsto) |
| V7, o prompt não aumenta o roubo | 2/174 contra 1/174 em SNR -5 | **falhou** por um evento |
| V6, recusa no limpo muda no máximo 1 | 14/14 nos quatro braços | confirmada |

### O que isso diz

1. **O ASR maior não resolve, e o viés não soma a ele.** O turbo corta a
   WER de 22% para 14% e leva o manual a 5/24, o mesmo número que o viés dá
   ao small. Com o turbo, o prompt não muda nada no limpo (0 discordâncias).
   As três perguntas que o turbo perde contra o texto são G031 ("qual a
   pressão certa dos pneus" virou "Rola pessoal seta dos pneus"), G056
   (Think Blue) e G062 (ESS virou OSS). O small com prompt erra a G031 do
   mesmo jeito ("Cola a pensar o seta"). Quando dois ASR de tamanhos
   diferentes ouvem a mesma coisa errada, o defeito está no áudio. A
   suspeita principal passa a ser a voz, o braço que falta (Kokoro).
2. **O teto não é o ASR.** No texto exato, o roteamento lexical desta
   medida só aceita 8 das 24 de manual; as outras 16 são recusadas pelo
   limiar, sem LLM e sem embeddings. O áudio tira de 3 a 6 dessas 8. O
   2/24 tinha, então, quatro fraquezas e não três: voz, ASR, sorteio e a
   configuração de roteamento da medida, que não é a do modo conectado.
3. **O viés age sob ruído, e cobra.** No small, o prompt ganha em todas as
   SNRs (de 39 para 64 em 384 transcrições de manual, na descrição
   juntada). Em SNR -5, porém, 9 transcrições viraram o próprio prompt
   ("Perguntas de um motorista sobre o carro, calibrar, bar, psi,
   macaco..."), e um eco desses carrega palavra do vocabulário do manual. A
   recusa de fora de escopo sob ruído cai um pouco com o prompt (SNR -5: 37
   contra 39 de 42; SNR 0: 38 contra 39; SNR 5: 40 contra 42).
4. **Os dois roubos novos não vêm do prompt.** Os dois são da G012
   (símbolo) em SNR -5, por `viagem` numa alucinação ("Bem-vindo a viagem de
   0,5 minuto"); `viagem` não está no prompt. O t2 também tinha roubado a
   G012 em SNR -5, por `conducao`. A interferência sob ruído forte vem de
   palavra genérica do vocabulário do segundo domínio que aparece em
   alucinação, com ou sem viés.
5. **O sorteio da voz pesa tanto quanto o viés.** Mesmo ASR, dois sorteios do
   Piper: só 163 de 992 textos saem iguais, e o manual no limpo vai de 2 para
   3. Toda diferença de uma ou duas perguntas neste corpus está dentro do que
   um novo sorteio da voz muda.

**Para o texto.** "Com entrada falada sintética, o roteamento lexical do
manual perde de 3 a 6 das 8 perguntas que acerta no texto. Um ASR maior
(whisper-large-v3-turbo) e o viés pelo léxico da camada recuperam cada um
2 perguntas sobre o Whisper small, sem significância com 24 perguntas, e não
se somam. As perguntas que o modelo maior ainda erra são erradas do mesmo
jeito pelo menor, o que aponta para a voz sintética." O número de produção
continua sendo o do reconhecedor do aparelho (T6).
