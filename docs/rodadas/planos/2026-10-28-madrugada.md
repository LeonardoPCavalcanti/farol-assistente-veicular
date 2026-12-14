# Madrugada de 28/10/2026: hipóteses e critérios, antes de medir

Registrado antes de qualquer rodada das trilhas abaixo. Tudo no dev (62
perguntas); a reserva continua fechada até o marco, que é decisão do Leo.

## Trilha 1: a medida decisiva do modo conectado

**Configuração.** LLM `groq openai/gpt-oss-20b`, raciocínio `low`, temperatura
0, 400 tokens, limiar 0,10, constante de massa 7. Duas rodadas que só diferem
na busca: lexical com vocabulário, e híbrida (e5-small local). Cada rodada
congela as 62 respostas com `congelar-respostas.mjs`.

**Recusa (14 fora de escopo).** Conta como recusa a pergunta que o roteador
recusou pelo limiar (automático, texto fixo) e a que chegou ao LLM e o texto
gerado recusou. A segunda parte é marcada pelo Leo, "recusou" ou "tentou
responder", sem ver rótulo de juiz. Até ele marcar, a recusa sai como faixa
(mínimo: nenhuma das que chegaram ao LLM recusou; máximo: todas).

**Atendimento (24 de manual).** Atendida corretamente é a resposta que o juiz A
classifica como `correta_fundamentada`. Denominador fixo 24: recusada conta como
não atendida. **Provisório** até o Leo julgar as 62 e o kappa Leo x A existir.
Só o agregado sai do lacre; a classe por pergunta continua lacrada.

**Critério.** O modo conectado passa se recusa ≥ 13/14 **e** atendimento ≥
14/24. Referência offline no ponto atual (0,275, sem LLM): recusa 14/14, manual
8/24.

**Latência.** TTFA do modo conectado com o híbrido ligado, voz Piper, perguntas
de manual do dev, pela bancada `npm run latencia -- --voz`. O tempo de embutir a
pergunta no e5 fica dentro do TTFA, porque a busca roda entre o comando
reconhecido e a primeira frase.

## Trilha 2: corpus de ASR real

**Corpus.** As 62 perguntas do dev, faladas pelo Piper (voz `pt_BR-faber-medium`,
a única instalada, parâmetros padrão). O texto pediu as 90; com a reserva
dentro, isso só no marco.

**Ruído.** Ruído rosa (1/f), gerado por código com semente fixa por pergunta,
nível e semente, somado ao áudio na SNR declarada. Cinco níveis: 20, 10, 5, 0 e
-5 dB, mais o áudio limpo como referência. Três sementes de ruído (1 a 3).

**Reconhecedor.** faster-whisper `small`, int8, CPU, idioma `pt`, feixe 5,
temperatura 0, sem condicionar no texto anterior, sem VAD. Decodificação
determinística: a variação entre sementes é só do ruído.

**Medidas.** As mesmas da robustez sintética, sobre a transcrição no lugar da
pergunta: recuperação top-1 e top-5 da página canônica (22 perguntas de manual
com fonte canônica) para lexical, lexical + vocabulário, vetorial e híbrido; e
ponta a ponta com o roteador do avaliar. Mais a taxa de erro de palavra (WER)
por nível, contra o texto do gabarito normalizado como o tokenizador normaliza.

**Pareamento com o sintético.** Cada nível sintético (leve, médio, pesado) é
pareado com o nível de SNR de WER média mais próxima, calculada a WER do
sintético da mesma forma. O pareamento usa só a WER e é feito pela ferramenta
antes de ler qualquer métrica de recuperação.

**H4.** Erro real de ASR machuca o vetorial mais que a corrupção de caractere.
Medida: dano relativo do vetorial = (perda de top-5 do vetorial) menos (perda de
top-5 do lexical + vocabulário), perdas contra o limpo do mesmo regime.
**Confirmada** se o dano relativo sob ASR for maior que sob o sintético pareado,
com IC 95% bootstrap (reamostrando perguntas) acima de zero, em ao menos 2 dos 3
pares. **Refutada** se o IC ficar abaixo de zero em 2 dos 3. O resto é
inconclusivo. Com 22 perguntas, inconclusivo é o resultado mais provável e é
registrado como tal.

**H5.** A ordem dos quatro métodos sob ASR difere da ordem sob o sintético.
Por par de métodos e por par de níveis: um método é "à frente" de outro num
regime quando a diferença pareada de top-5 tem IC 95% bootstrap acima de zero.
**Confirmada** se algum par de métodos estiver à frente num regime e com a
estimativa pontual invertida ou empatada no outro. **Refutada** se todo par à
frente num regime mantiver o sentido da estimativa no outro. Se H5 refutar, o
ruído sintético fica validado contra o real nesses pares; se confirmar, a tabela
sintética publicada perde valor como evidência de ordem.

Limitação declarada: uma voz sintética, ruído rosa estacionário e um
reconhecedor. Mede ASR real sobre fala sintetizada, não fala humana em cabine.

## Trilha 3: confiança calibrada contra a heurística

**Correção ao alvo proposto.** O texto propôs "a página citada está correta"
nos 42 casos. Os 42 são 22 perguntas de manual mais 20 de símbolo; a página do
símbolo vem do catálogo, não da confiança do manual, que é o que se quer
calibrar. E sem as fora de escopo o modelo nunca vê o caso que o limiar mais
precisa recusar (com w = 10, a recusa é o ponto). Alvo usado:

- as 22 perguntas de manual com fonte canônica: 1 se a página do primeiro
  trecho do domínio manual está entre as canônicas, 0 se não;
- as 14 fora de escopo: 0 sempre (qualquer citação é errada).

n = 36. Rótulo objetivo, sem julgamento humano.

**Features**, todas já calculadas pelo domínio manual: cobertura, bm25 do
vencedor, termos cobertos (a massa), número de trechos recuperados com escore
positivo, número de termos da pergunta.

**Modelos.** Regressão logística com regularização L2 padrão (C = 1), features
padronizadas dentro de cada dobra. Comparada com a heurística atual e com a
heurística passada por calibração de Platt (logística de uma feature), as duas
calibradas também dentro da dobra.

**Validação.** Deixa-um-fora. Métricas: AUC, Brier e log-loss, com IC 95%
bootstrap das diferenças (reamostrando perguntas). E o custo de decisão com
w = 10: responder quando P(acerto) > 10/11; na heurística crua, o limiar 0,275.

**H6.** A logística **não** bate a heurística no dev limpo além do ruído
amostral (IC da diferença de AUC contém zero), mas degrada menos sob ASR real:
treinada no limpo, testada nas transcrições da trilha 2, perde menos AUC que a
heurística em ao menos 3 dos 5 níveis de SNR. A segunda metade só se mede se a
trilha 2 terminar.

Comparação, não substituição: nada disto muda o roteador nesta noite.

## Trilha 4: tabela de TTS com o Kokoro

Pelo Voicebox, se o servidor dele estiver no ar. Em 28/10 o MCP do Voicebox
respondeu ECONNREFUSED (aplicativo fechado); sem ele, a trilha não roda.

**Acréscimo, antes de medir (28/10, madrugada).** O servidor HTTP do Voicebox
(API 0.5.0) subiu depois. O Kokoro tem três vozes em português: `pf_dora`,
`pm_alex`, `pm_santa`. Tabela descritiva, sem hipótese:

- vozes: Piper `pt_BR-faber-medium` (a do servidor) e Kokoro `pf_dora` e
  `pm_alex`;
- frases: as 62 perguntas do dev, texto do gabarito;
- medidas por voz: tempo de síntese aquecido (mediana e p90, a primeira frase
  descartada), fator de tempo real (síntese / duração do áudio) e
  inteligibilidade como WER do Whisper `small` (mesma configuração da trilha
  2) sobre o áudio limpo;
- só com a CPU livre: depois da trilha 2 e da bancada de latência, porque tempo
  medido com o Whisper rodando ao lado mede a disputa.

O Voicebox roda o Kokoro em CPU (sem GPU nesta máquina). Os perfis e o
histórico que a rodada cria no Voicebox são apagados no fim.

## Registro de experimentos

`servidor/dados/registro/experimentos.jsonl`, versionado e só de acréscimo. Uma
linha por métrica: data (Natal), commit (com `+mod` se a árvore estava suja),
ferramenta, configuração completa, conjunto, métrica, acertos, total, valor.
As ferramentas que medem gravam nele ao terminar.
