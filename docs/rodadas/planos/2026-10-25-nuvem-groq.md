# Plano: modelo padrao do Groq e a celula da nuvem na fronteira de contexto

**Data:** 25/10/2026. **Spec:** a ADR 11b em `docs/arquitetura-assistente-veicular.md`
(a escolha do provedor e eixo de experimento, as mesmas estrategias de prompt
medidas na nuvem). As restricoes globais do plano
`docs/rodadas/planos/2026-10-25-fronteira-de-contexto.md` valem aqui sem
mudanca.

**Por que.** A chave gratuita do Leo foi conferida em 25/10 com
`GET /openai/v1/models` e chamadas curtas:

- `llama-3.3-70b-versatile` (padrao atual de `GROQ_MODELO`) e
  `llama-3.1-8b-instant` respondem `404 model_not_found`. Com o provedor
  padrao, toda pergunta aberta do servidor quebraria.
- Os modelos de chat que a chave alcanca sao `allam-2-7b` (sem raciocinio,
  contexto de 4.096), `qwen/qwen3.8-27b` (preview; sem raciocinio com
  `reasoning_effort: "none"`), `openai/gpt-oss-20b` e `openai/gpt-oss-120b`
  (raciocinio no campo `delta.reasoning`, antes do `delta.content`).
- O limite real da chave e de 8.000 tokens por minuto (6.000 no `allam-2-7b`),
  lido dos cabecalhos `x-ratelimit-*`; um prompt de 4 trechos tem cerca de
  1.400 tokens, entao uma rodada leva HTTP 429 depois de umas 5 chamadas.
- Sondado com o prompt de producao em 8 perguntas do DEV,
  `openai/gpt-oss-20b` com `reasoning_effort: "low"` respondeu em portugues,
  com 39 a 93 tokens de saida, todas com `finish_reason: stop`, conteudo entre
  0,48 e 0,75 s e raciocinio comecando de 0 a 110 ms antes.

Num modelo de raciocinio, o primeiro token de QUALQUER tipo marca o fim da
leitura do prompt (o raciocinio nao comeca antes dela) e e o que se compara com
a CPU; o primeiro token de conteudo e a latencia percebida pelo motorista. A
ferramenta passa a medir os dois.

**Fora de escopo.** Mudar o prompt de producao. Outros provedores (Cerebras,
OpenRouter).

## Task 1. Modelo padrao do Groq, raciocinio e erro com status no llm.js

**Arquivos.** `servidor/src/config.js`, `servidor/src/provedores/llm.js`,
`servidor/.env.example`, `servidor/README.md` (onde fala do Groq e do
`GROQ_MODELO`), testes de `llm.js` existentes ou novos em `servidor/test/`.

1. `config.llm.groq.modelo` passa a ter padrao `"openai/gpt-oss-20b"`. Nova
   chave `config.llm.groq.raciocinio = process.env.GROQ_RACIOCINIO ?? "low"`.
   `GROQ_RACIOCINIO` vazio desliga (o campo nao vai no corpo). `openai` e
   `local` nao ganham `raciocinio`.
2. `criarLLM(nomeProvedor, { modelo, raciocinio } = {})`. O raciocinio efetivo
   e: a opcao `raciocinio`, se vier; senao, se `modelo` veio, nenhum (o
   `reasoning_effort` da config vale para o modelo da config; `allam-2-7b`, por
   exemplo, nao aceita o campo); senao, o da config. O objeto devolvido expoe
   `raciocinio` (string ou `null`).
3. O corpo leva `reasoning_effort: <raciocinio efetivo>` so quando ele e string
   nao vazia. Sem raciocinio, o corpo fica byte a byte igual ao de hoje (os
   testes de corpo existentes continuam passando para `local`).
4. `responder` ganha a opcao `aoRaciocinio`: chamada uma vez por pedaco que
   tenha `delta.reasoning` nao vazio, fora do `try` do parse (como `aoUso`). O
   raciocinio nunca e devolvido como texto: o `yield` continua so com
   `delta.content`. Sem `aoRaciocinio`, nada muda.
5. Resposta HTTP nao ok continua lancando `Error` com a mesma mensagem de hoje,
   agora com `status` (numero) e `esperarMs` (do cabecalho `retry-after`, em
   segundos, convertido para ms; `null` quando o cabecalho falta ou nao e
   numero).
6. `.env.example`: `GROQ_MODELO=openai/gpt-oss-20b`, linha nova
   `GROQ_RACIOCINIO=low` com o porque (modelo de raciocinio; `low` para o
   primeiro token de conteudo nao demorar; vazio desliga), e o comentario do
   Groq troca "limite generoso" pelo limite medido (8.000 tokens por minuto na
   chave gratuita, em 25/10). README no mesmo tom, sem afirmar o que nao foi
   medido.

**Testes (falhar por assercao antes).** Com `fetch` falso: corpo do `groq`
padrao com `model: "openai/gpt-oss-20b"` e `reasoning_effort: "low"`;
`modelo` sobrescrito sem `raciocinio` nao leva `reasoning_effort`; `modelo` e
`raciocinio: "none"` levam os dois; `GROQ_RACIOCINIO` vazio (config com
`raciocinio: ""`) nao leva o campo; corpo do `local` identico ao de hoje;
`aoRaciocinio` chamado para pedaco com `reasoning` e o texto devolvido so com o
`content`; erro 429 com `retry-after: 7` traz `status 429` e `esperarMs 7000`,
e sem o cabecalho `esperarMs null`.

**Verificacao ao vivo (controlador).** Tres perguntas do DEV pelo caminho do
servidor com `LLM_PROVEDOR=groq` e o modelo padrao: resposta em portugues,
nao vazia.

## Task 2. Medicao com raciocinio, espera no 429 e intervalo robusto

**Arquivos.** `servidor/ferramentas/contexto-nucleo.mjs`,
`servidor/ferramentas/medir-contexto.mjs`, `servidor/src/telemetria/estatistica.js`,
`servidor/README.md`, `servidor/test/medir-contexto.test.js` e o teste de
`estatistica.js`.

1. `--raciocinio <valor>` passa para `criarLLM(..., { modelo, raciocinio })`.
   Vazio ou so espacos sai com exit 1 e mensagem propria, como `--modelo`. O
   raciocinio efetivo (`llm.raciocinio`, ou "nenhum") aparece no cabecalho do
   resumo e numa coluna `raciocinio` do CSV. No nome do arquivo, quando ha
   raciocinio, ele entra depois do modelo saneado, saneado do mesmo jeito:
   `contexto-groq-openai-gpt-oss-20b-low-AAAA-MM-DD-HHMMSS.csv`.
2. `medirChamada` mede dois tempos no cliente: `ttft_qualquer_ms`, ate o
   primeiro pedaco de raciocinio OU de conteudo (via `aoRaciocinio` e o
   primeiro `yield`), e `ttft_ms`, ate o primeiro pedaco de conteudo, como
   hoje. Sem raciocinio os dois coincidem. Continua drenando ate o fim para
   receber o uso de tokens. `maxTokens` e 8 sem raciocinio e 400 com raciocinio
   (com 8 o raciocinio gasta tudo e o conteudo nao chega). Tempo esgotado
   depois do primeiro token de qualquer tipo, mas antes do conteudo, registra
   `ttft_qualquer_ms` e deixa `ttft_ms` vazio com erro "sem conteudo antes do
   limite".
3. Espera no 429: quando a chamada (medida ou aquecimento) falha com
   `status === 429`, espera `esperarMs` (10.000 ms quando `null`, teto de
   120.000 ms) e repete, ate 6 vezes por chamada. A espera usa o `dormir`
   injetavel (os testes nao esperam de verdade) e nao entra no ttft. O resumo
   conta as repeticoes por estrategia; esgotadas as 6, a linha vai com o erro
   do 429.
4. `regressaoLinear` ganha o erro-padrao robusto HC1 (White com correcao
   n/(n-2)): `erroInterceptoRobusto`, `erroInclinacaoRobusto`,
   `ic95InterceptoRobusto`, `ic95InclinacaoRobusto` (1,96 vezes o erro). O
   resumo imprime os dois intervalos e o ajuste usa `ttft_qualquer_ms` (leitura
   do prompt); com raciocinio, imprime tambem o ajuste do `ttft_ms`.
5. Colunas do CSV: `raciocinio` depois de `modelo`, `ttft_qualquer_ms` antes de
   `ttft_ms`. O README documenta as duas medidas, o `--raciocinio`, a espera no
   429 e que, com 8.000 tokens por minuto, uma rodada completa (5 estrategias x
   24 perguntas, ~100 mil tokens de prompt) leva uns 15 minutos de espera.

**Testes (falhar por assercao antes).**

- HC1 contra valores calculados a mao. Pontos x = 0,1,2,3,4 e y = 1,3,2,5,9:
  intercepto 0,4, inclinacao 1,8, erroIntercepto 1,23288, erroInclinacao
  0,50332, erroInterceptoRobusto 0,88544, erroInclinacaoRobusto 0,41952
  (tolerancia 1e-4).
- `medirChamada` com LLM falso que chama `aoRaciocinio` antes do primeiro
  `yield`: `ttft_qualquer_ms` < `ttft_ms`; sem raciocinio, iguais; `maxTokens`
  400 com raciocinio e 8 sem.
- 429: LLM falso que falha duas vezes com `status 429, esperarMs 5000` e depois
  responde; a linha sai valida, o `dormir` falso recebe 5000 duas vezes, o
  resumo conta 2 repeticoes; com 7 falhas seguidas a linha sai com erro.
- Nome do arquivo com e sem raciocinio; `--raciocinio ""` com exit 1 (provedor
  local numa porta morta, `--max 1`, `--saida` temporaria, como o teste do
  `--modelo` vazio).

**Verificacao ao vivo (controlador).** Rodadas completas no Groq com
`allam-2-7b` (sem raciocinio), `qwen/qwen3.8-27b --raciocinio none` e
`openai/gpt-oss-20b --raciocinio low`; ADR 11b com a tabela da nuvem, o custo
fixo em tres niveis (teto observado, HC1, por que difere do MQO) e o nome
"rede, fila e escalonamento do provedor" para o intercepto da nuvem.
