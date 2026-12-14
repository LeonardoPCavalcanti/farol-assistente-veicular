# Relatório da madrugada de 28/10/2026

Ramo `madrugada-28-10`, sem mesclar na main e sem push. Plano em
`docs/rodadas/planos/2026-10-28-madrugada.md`, commitado (e6b4f1f, adendo
da trilha 4 em 92a0f20) com as hipóteses antes de qualquer medida. Tudo no dev
(62 perguntas); a reserva não foi aberta. Nenhum rótulo individual dos juízes
aparece aqui, só contagens agregadas, e só dos arquivos novos desta noite.

As quatro trilhas rodaram. Toda medida foi para o registro
`servidor/dados/registro/experimentos.jsonl` (250 linhas, só acréscimo).

## O que mudou em relação à proposta

- **Só o dev.** A proposta falava em 90 perguntas; a reserva (28) só abre em
  marco, e marco é decisão sua.
- **O alvo da trilha 3 não são as 42.** As 42 com página canônica são 22 do
  manual e 20 de símbolo. Símbolo não passa pela confiança da mesma forma, então
  a calibração usa as 22 do manual como positivas candidatas e as 14 fora de
  escopo como negativas: n = 36, 12 positivas.
- **Recusa e atendimento separados, como a proposta pediu, mas a recusa sai em
  faixa.** Pergunta fora de escopo que chega ao LLM só vira recusa ou tentativa
  pela sua marcação; até lá a ferramenta mostra o intervalo, nunca um número.
- **Atendimento é provisório.** Conta `correta_fundamentada` do juiz A. Vale até
  o seu julgamento cego.

## 1. Modo conectado no limiar 0,10 (temperatura 0)

Critério pré-registrado: recusa >= 13/14 E atendimento >= 14/24.

| Busca | recusa (faixa) | fora de escopo que chegou ao LLM | atendimento provisório |
|---|---|---|---|
| lexical | 10 a 14 / 14 | 4 (sem marcação) | 12/24 |
| híbrida (e5) | 10 a 14 / 14 | 4 (sem marcação) | 11/24 |

Nas duas o atendimento fica abaixo de 14/24, então o critério não passa nem no
melhor caso da recusa. A híbrida não ganhou da lexical aqui (11 contra 12, n =
24, empate na prática).

Quatro perguntas do manual são recusadas no 0,10 na híbrida (G031, G050, G052,
G061). **Corrigido depois:** a primeira versão deste parágrafo dizia que a
confiança delas nem chegava perto do limiar e que o problema era da busca. Não
foi medido, e está errado; ver "Adendo" no fim.

**Latência, híbrida + Piper**, 24 perguntas do manual com voz, pausa de 25 s:

| Grupo | TTFT mediana / p90 | TTFA mediana / p90 | fim mediana / p90 |
|---|---|---|---|
| todas as 24 | | 962 / 1487 ms | |
| as 20 que chegaram ao LLM | 688 / 1204 ms | 1003 / 1593 ms | 1202 / 1594 ms |

O embutir da pergunta no e5 custa 7,2 ms de mediana (p90 10,2), menos de 1% do
TTFA. Os 914 ms de TTFA medidos em rodada anterior não são pareados com os
1003 ms de agora (outra sessão, outra rede, outra amostra); a diferença não
pode ser atribuída ao e5, e a medida direta mostra que o e5 não a explica.

## 2. Corpus de ASR real (Piper, ruído rosa, Whisper small)

WER médio por condição:

| sintético | leve | médio | pesado |
|---|---|---|---|
| WER | 6,0% | 12,2% | 42,1% |

| ASR | limpo | snr20 | snr10 | snr5 | snr0 | snr-5 |
|---|---|---|---|---|---|---|
| WER | 22,3% | 25,5% | 28,7% | 72,7% | 129,9% | 187,4% |

Acima de 100% é alucinação do Whisper sobre ruído.

**O achado principal: o ASR real já estraga a busca com áudio limpo.**

| Métrica | texto | ASR limpo |
|---|---|---|
| vocabulário top1 | 54,5 | 22,7 |
| híbrida top5 | 90,9 | 54,5 |
| vetorial top5 | 68,2 | 22,7 |
| página fixa | 61,9 | 42,9 |
| identificação | 95 | 80 |

A recusa fica em 100% em todos os níveis. O snr20 sai um pouco acima do limpo,
o que é ruído de amostra (n = 22).

**Pareamento colapsou.** O piso de WER do ASR (22%) é maior que o médio
sintético (12%), então leve e médio parearam ambos com snr20 e pesado com snr10.
É falha do desenho, achada medindo: o ruído sintético por palavra não alcança o
tipo de erro do Whisper.

- **H4 inconclusiva.** O dano relativo (perda top5 vetorial menos perda top5
  vocabulário) tem IC contendo 0 nos 3 pares.
- **H5 confirmada pela regra, mas fraca.** De 18 comparações, 16 relações "à
  frente" e 2 contradições, ambas em pesado/snr10: vocabulário contra vetorial
  fica à frente no ASR (24,2 [3,0; 47,0]) e não no sintético; vocabulário
  contra híbrida fica à frente no sintético e empata (0,0) no ASR. Sem correção
  de multiplicidade.

## 3. Confiança calibrada (n = 36, 12 positivas, LOO)

Corte por custo w = 10: responder só se P > 10/11 (0,909). Heurística no limiar
atual 0,275.

| Escore | AUC | Brier | custo | respostas |
|---|---|---|---|---|
| heurística | 0,823 | 0,192 | 16 | 7 (6 certas, 1 errada) |
| Platt | 0,778 | 0,169 | 11 | 1 |
| logística | 0,903 | 0,124 | 11 | 1 |

Recusar tudo custa 12. **Com w = 10 a heurística no 0,275 é pior que recusar
tudo.** O Platt sai com AUC abaixo da heurística crua por artefato do LOO (cada
dobra reajusta a reta e a ordem entre dobras não se preserva).

Diferença de AUC logística menos heurística: +0,080 [-0,062; +0,237].

Sob ASR (AUC heurística / logística): snr20 0,837/0,897, snr10 0,856/0,936,
snr5 0,780/0,895, snr0 0,833/0,942, snr-5 0,702/0,894. A logística perde menos
em 4 de 5 níveis.

**H6 confirmada nas duas metades pela regra**, com ressalvas: a metade do ASR
não tem IC; as 3 sementes são pseudorréplicas da mesma síntese; as positivas por
nível são 21, 18, 17, 10 e 4 de 108; a margem do snr10 é 0,001; e a AUC sob
ruído passa a do limpo, sinal de que a mistura de classes mudou com o ruído.

## 4. Tabela de TTS (CPU livre)

| Voz | síntese mediana | p90 | RTF | WER (Whisper) | sem erro |
|---|---|---|---|---|---|
| Piper faber | 103 ms | 143 ms | 0,05 | 19,5% | 20/62 |
| Kokoro pf_dora | 952 ms | 1379 ms | 0,40 | 10,2% | 41/62 |
| Kokoro pm_alex | 1014 ms | 1377 ms | 0,40 | 12,3% | 39/62 |

O tempo do Kokoro inclui o HTTP local do Voicebox. O Kokoro é metade do WER e
nove vezes mais lento; no orçamento de TTFA de ~1 s ele não cabe sem fluxo por
frase.

## Ressalvas de proveniência

- **Quase todo o registro desta noite saiu `+mod`.** Causa achada e corrigida
  (6ce6cb9): `versao.js` aparava a saída do `git status --porcelain`, a primeira
  linha perdia o espaço inicial do status e o corte por posição comia a
  primeira letra do caminho; arquivo gerado contava como mudança. O defeito é
  anterior a esta noite e também atingia `resultado-gabarito.csv`. O registro é
  só acréscimo e não foi reescrito; as linhas ficam com `+mod` e esta nota
  explica. Teste novo reprova com o código antigo de volta. Em alguns trechos o
  `t1/` e o `__pycache__` ainda não rastreados também sujavam a árvore de fato.
- **Congelado híbrido em `92a0f20+mod`**: a ferramenta de TTS estava sem commit
  no início; o código de congelar é idêntico de 9a25de0 em diante.
- **Meta do congelado lexical remendada**: limiar 0,1 e busca lexical gravados
  depois, com a nota `limiar_busca_registrados_depois`, porque a versão que
  congelou só os punha na chave (corrigido em 9a25de0, com teste).
- **Piper não é determinístico**: a mesma frase dá PCM diferente a cada chamada
  (3 hashes distintos). Por isso o WER do Piper na trilha 4 (19,5%) difere do
  limpo da trilha 2 (22,3%). Dentro de uma rodada cada pergunta foi sintetizada
  uma vez e reaproveitada em todos os níveis e sementes.

## Adendo (28/10, depois da revisão)

Três pontos da revisão foram conferidos nos dados antes de virar conclusão.

**As 4 recusas da híbrida são por limiar, e quem as causa é a híbrida.** O
congelado grava confiança 1 em toda recusa (é a confiança do objeto `recusa()`,
não a do domínio), e foi isso que enganou a primeira versão. Medida direta da
confiança heurística do domínio do manual:

| Pergunta | lexical | híbrida |
|---|---|---|
| G031 | 0,362 | 0,091 |
| G050 | 0,139 | 0,019 |
| G052 | 0,086 | 0,086 |
| G061 | 0,133 | 0,030 |

Na lexical só a G052 fica abaixo de 0,10. A busca híbrida troca os trechos e a
cobertura, calculada sobre eles, despenca: é o "híbrido descalibra a confiança
sem LLM" já registrado em 26/10, agora com tamanho. Então "nenhum limiar
resolve" não vale: o problema é a confiança heurística não servir à híbrida.

**Decomposição do atendimento** (juiz A, provisória; a página canônica conferida
nos 4 trechos enviados ao LLM, não num top-5):

| Busca | não chegam ao LLM | certas, página nos trechos | certas, página fora | falhas, página nos trechos | falhas, página fora |
|---|---|---|---|---|---|
| lexical | 1 | 11 | 1 | 6 | 5 |
| híbrida | 4 | 9 | 2 | 6 | 3 |

As falhas se dividem quase ao meio entre geração (a página chegou) e
recuperação (não chegou). "Página nos trechos" é condição necessária, não
suficiente: o trecho da página pode não conter a frase da resposta.

**Varredura do w (heurística, 36 perguntas, corte escolhido na própria amostra,
portanto otimista).** Responder custa w por resposta errada; recusar pergunta
respondível custa 1; recusar tudo custa 12.

| w | 1 | 2 | 3 | 4 | 5 | 6 | 8 | 10 |
|---|---|---|---|---|---|---|---|---|
| melhor corte | 7 | 8 | 9 | 9 | 9 | 9 | 9 | 9 |
| corte 0,275 | 7 | 8 | 9 | 10 | 11 | 12 | 14 | 16 |

O 0,275 empata com recusar tudo em w = 6. Mas no w = 10 a política nula não é
a ótima: a partir de 0,373 a heurística responde 3 e não erra nenhuma (custo 9).
Como existe corte sem erro, "o maior w em que responder ainda bate recusar
tudo" não tem teto nestes dados, e o critério proposto não define w. O que o w
alto mostra é outra coisa: a política ótima atende 3 de 12, e a função de custo
não tem como dizer que isso é pouco. Esse limite é um piso de atendimento, uma
restrição separada, e o w continua precisando vir do domínio antes dos dados.

**Corpus com Kokoro.** O raciocínio do piso da voz se sustenta na direção
(trocar a voz mudou o WER de 19,5% para 10,2% com o mesmo Whisper), mas os 10,2%
ainda somam voz e ASR, e nada aqui mede fala humana: chamar a coluna "ASR limpo"
de pessimista é hipótese. Regerar custa a transcrição, não a síntese: a trilha 2
levou 37 minutos de Whisper (01:18 a 01:55) para 62 perguntas x 16 condições. Com
piso de ~10%, o médio (12%) e o pesado passam a parear; o leve (6%) continua
abaixo do piso. O áudio da trilha 2 não foi gravado em disco, só as
transcrições (`dados/asr/transcricoes-dev-t2.json`, fora do git); esse arquivo é
o artefato que reproduz a trilha 2 e deveria ser versionado.

### Segunda revisão, conferida

- **"A confiança mede o oposto do que a híbrida acha" vale em 1 das 4.** A
  confiança lê só o primeiro trecho. Na G031 (canônica p.211) a híbrida põe a
  p.211 em primeiro, com 0,091, e a lexical põe a p.204, errada, com 0,362: a
  tese em estado puro. Nas outras três o vencedor da híbrida também é página
  errada (G050 canônica 69, vence 72; G052 canônica 96, vence 94 nas duas;
  G061 canônica 68, vence 61), e confiança baixa ali é recusa defensável.
- **As 6 falhas com a página nos trechos (lexical) são 5 incorretas e 1 recusa
  incorreta**; na híbrida, 4 incorretas e 2 corretas sem fundamento. O LLM
  responde errado com a página na mão, o que aponta para geração, com a
  ressalva de que página certa não garante a frase certa no trecho. Há também
  3 (lexical) e 2 (híbrida) corretas sem fundamento com a página fora: o LLM
  acertou de conhecimento próprio.
- **O prompt foi iterado, mas para o SLM de 1,5B** (`contexto-manual.js`), não
  para o gpt-oss-20b do modo conectado.
- **Top-5 contra 4 trechos confirmado**: `robustez.mjs` mede top-5 e
  `responder` envia `recuperar(pergunta, 4)`.
- **Quais SNR pareiam com médio e pesado só se sabe depois de transcrever.**
  Economia equivalente: uma semente nas 6 condições (cerca de 1/3 do tempo),
  depois as demais só onde parear.
- **Áudio**: basta guardar o limpo; o ruído é derivado do limpo por semente
  fixa (crc32 de id, snr e semente).

### Terceira revisão, conferida

- **Teste de seleção invertida (diagnóstico, não pré-registrado).** As 22 do
  manual com página canônica, confiança heurística sem LLM, acerto = página
  canônica no 1º trecho (o trecho que a confiança lê):

  | | lexical | híbrida |
  |---|---|---|
  | acerta no top-1 | 12/22 | 11/22 |
  | confiança mediana quando acerta | 0,281 | 0,296 |
  | confiança mediana quando erra | 0,165 | 0,117 |

  Nas 8 em que as duas acertam, a confiança é idêntica (mesmo trecho). Nas 3
  em que só a híbrida acerta: 0,091, 0,157 e 0,180. Nas 4 em que só a lexical
  acerta: 0,104, 0,127, 0,231 e 0,114. A confiança não pune a híbrida quando
  ela acerta; as perguntas em que os métodos discordam têm confiança baixa nos
  dois. A tese "a confiança mede o oposto do que a híbrida acha" não se
  sustenta com estes dados (n de 3 e 4, sem força para mais que isso); a G031
  é o único caso abaixo de 0,10. A primeira tentativa deste teste rodou com o
  servidor de embeddings ainda subindo, a busca caiu em silêncio na lexical e
  deu duas colunas idênticas; foi descartada e refeita com sonda que aborta.
- **O critério pré-registrado já conta só `correta_fundamentada`** (plano,
  seção da trilha 1). Os 12/24 e 11/24 já excluem as corretas sem fundamento;
  não há troca de critério a fazer.
- **Ruído determinístico:** gerador local `np.random.default_rng` semeado por
  crc32, sem estado global. O NumPy não garante o mesmo fluxo do `Generator`
  entre versões, então a versão (2.5.4) tem de ir junto do áudio limpo.

## Linha de base sem recuperação (manhã de 28/10)

Plano registrado antes (fdc635e); ferramentas em 199afbe; recusa com a
confiança do domínio em 43840a0; top-4 na robustez em fc4d92e. O gpt-oss-20b
respondeu as 24 de manual sem trecho nenhum, com prompt de boa-fé que nomeia
o Polo 1.0 TSI 2019 automático, mesmos parâmetros da trilha 1. O juiz de
quatro desfechos (juiz A, provisório) julgou a linha de base e as mesmas 24 do
sistema lexical no 0,10, com a mesma régua.

| | correta | incorreta | desvio | recusa |
|---|---|---|---|---|
| linha de base | 10 | 10 | 4 | 0 |
| sistema (lexical, 0,10) | 8 | 6 | 8 | 2 |

1. **Incorreta, pareada:** as duas 4, só a linha de base 6, só o sistema 2. A
   linha de base afirma mais coisa errada (10 contra 6), mas os 6 contra 2
   discordantes dão p = 0,29 no teste do sinal: direção a favor do sistema,
   sem força para ser conclusão com n = 24.
2. **Correta, pareada:** as duas 5, só a linha de base 5, só o sistema 3. A
   linha de base acerta mais. **Pela leitura registrada, o resultado é
   ambíguo**: não separa "o modelo sabe" de "o prompt dela informa mais", e
   pede a segunda rodada com a informação de veículo pareada.
3. **Das 10 que a linha de base acerta**, no sistema (cinco classes): 4
   fundamentadas, 2 sem fundamento, 4 em outra classe. Há resposta que o
   modelo dá de cabeça e o sistema recebe crédito de fundamento por ela, e há
   resposta que o modelo sabe e o sistema erra.

**O instrumento discorda de si mesmo, e isso pesa mais que os números
acima.** O mesmo juiz A deu ao sistema 15 corretas com as cinco classes (12
fundamentadas e 3 sem fundamento) e 8 com as quatro. Cruzando as duas réguas
nas mesmas 24 respostas, elas concordam em 17 e divergem em 7, e 6 das 7 são
fundamentada virando desvio: respostas certas e incompletas. A régua de cinco,
que vê os trechos, aceita; a de quatro, sem trecho, cobra o essencial inteiro.
E a definição registrada de desvio ("não responde o essencial e não
contradiz") põe a resposta incompleta junto do encaminhamento, o que é falha
do desenho, não do código. Consequências:
- a comparação pareada continua válida, porque as duas pontas usam a mesma
  régua; o número absoluto de corretas de cada régua não se compara com o da
  outra;
- incompleta precisava de classe própria, separada de desvio; fica para a
  segunda rodada, registrada antes;
- a instabilidade do juiz entre rubricas reforça que o julgamento cego do
  Leo é o que decide; o juiz A sozinho não sustenta nenhuma destas leituras.

Proveniência: o registro desta medida saiu `199afbe+mod` só porque o arquivo
de respostas da linha de base ainda não estava no git; o código era o 199afbe.

## Para você

1. Marcar as 4 + 4 fora de escopo que chegaram ao LLM (r = recusou, t = tentou):
   ```
   cd servidor
   node ferramentas/marcar-recusa.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json
   node ferramentas/marcar-recusa.mjs --congelado dados/julgamento/t1/respostas-dev-hibrido-010.json
   node ferramentas/medida-conectado.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json
   node ferramentas/medida-conectado.mjs --congelado dados/julgamento/t1/respostas-dev-hibrido-010.json
   ```
2. Julgar as 62 às cegas; só então o atendimento deixa de ser provisório.
3. Decidir se há marco (abre a reserva).
4. Autorizar, em separado, o merge e o push de `madrugada-28-10`.
5. Pendências anteriores: como o vocabulário foi escrito, a nota de licença da
   voz, as linhas 133/159 do `NOTAS.md`, e as fora de escopo parecidas com
   alerta, escritas antes de qualquer medida e partidas por sorteio.
