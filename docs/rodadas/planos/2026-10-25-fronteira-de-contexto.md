# Plano: fronteira entre fundamentacao e latencia do LLM

**Data:** 25/10/2026. **Spec:** a ADR 11b em `docs/arquitetura-assistente-veicular.md`
(secao "ADR 11b. O que sobrevive do offline-first depois da medicao") e a fonte
de autoridade; este plano so diz como tornar aquela medida reproduzivel.

**Objetivo.** A tabela da ADR 11b foi medida com um script de pasta temporaria.
Ela e a figura principal do capitulo de resultados, entao precisa sair de uma
ferramenta do repositorio, que qualquer revisor rode, e que mede tambem um
provedor em nuvem com as MESMAS estrategias, para a unica variavel ser onde a
inferencia roda.

**Fora de escopo.** Mudar o que o servidor manda ao LLM em producao (continua 4
trechos). Estrategia adaptativa por confianca (a confianca e heuristica com
teto conhecido; ver comentario em `src/dominios/manual.js`). Trecho menor na
ingestao.

## Restricoes globais

- Node 22 ESM, sem dependencia nova. Codigo e comentarios em ASCII, sem acento;
  comentario diz POR QUE. Mensagens de commit em portugues, minusculas,
  `area: o que mudou`.
- So o conjunto DEV do gabarito. A reserva nunca e lida; a ferramenta recusa o
  argumento `reserva` com exit 1 e a mensagem propria, como `medir-latencia.mjs`.
- Nunca ajustar `gabarito.csv`, `vocabulario.json`, `indice.json` ou demais
  dados para mudar metrica.
- Texto que uma pessoa le nunca mostra traco solto nem vazio: diz o motivo
  ("nao informado pelo provedor", "nao medido"). No CSV, celula numerica vazia
  significa nao medido, documentado no README.
- `npm test` verde (hoje 204 testes, 194 passam, 10 pulados sem banco) e
  `npm run avaliar` igual ao baseline: roteamento 51/62, simbolo 19/20, pagina
  exata 32/35, +-2 33/35, fora de escopo 11/14, estabilidade 4/4. O
  `resultado-gabarito.csv` muda so em ms e e revertido antes do commit.
- Nunca imprimir nem commitar `servidor/.env` nem chave de API.

## Task 1. Montagem do contexto em modulo proprio, com as estrategias

**Arquivos.** Criar `servidor/src/dominios/contexto-manual.js`; alterar
`servidor/src/dominios/manual.js`; criar `servidor/test/contexto-manual.test.js`.

**O que fazer.**

1. Mover para `contexto-manual.js` a constante `SISTEMA` (com o comentario
   "Prompt medido, nao escrito de primeira" inteiro, que explica o porque) e a
   montagem das mensagens que hoje esta em `manual.js` (o `contextoTrechos` e o
   array `[{role:"system"}, {role:"user"}]`).
2. Exportar:
   - `SISTEMA`
   - `ESTRATEGIAS`: lista ordenada dos nomes `"trechos-4"`, `"frases"`,
     `"trechos-2"`, `"trechos-1"`.
   - `montarContexto(achados, pergunta, { estrategia = "trechos-4", expansor = null } = {})`
     devolve o texto dos trechos que vai no prompt.
     - `trechos-4`, `trechos-2`, `trechos-1`: os N primeiros achados, cada um
       como `[pagina P]\n<texto>`, unidos por linha em branco. Com menos achados
       que N, usa os que houver.
     - `frases`: de cada achado, so as frases (cortadas por `frasesDoTexto` de
       `src/conversa/frases.js`, com espacos do trecho colapsados) que tem ao
       menos um termo de `tokenizar(consulta)` em comum, onde `consulta` e
       `expansor.expandir(pergunta).consulta` quando ha expansor, senao a
       pergunta. Achado sem frase que case sai inteiro do contexto. Se nenhum
       achado sobrar, cai para o primeiro achado inteiro (nunca prompt vazio).
       Mantem o cabecalho `[pagina P]` de cada achado que sobrar.
     - Estrategia desconhecida lanca erro com a lista das aceitas.
   - `montarMensagens(achados, pergunta, opcoes)` devolve
     `[{ role: "system", content: SISTEMA }, { role: "user", content: \`Trechos do manual:\n\n${ctx}\n\nPergunta: ${pergunta}\` }]`
     com `ctx = montarContexto(...)`. Aceita `opcoes.marca` (string): quando
     presente, o conteudo do usuario comeca com `[${marca}] ` antes de
     "Trechos do manual". A marca existe so para a medicao derrotar o cache de
     prefixo; o servidor nunca passa marca.
3. `manual.js` passa a chamar `montarMensagens(achados, pergunta, { expansor })`
   com a estrategia padrao. O prompt de producao fica BYTE A BYTE igual ao de
   hoje.

**Testes (escrever antes, ver falhar por assercao).**

- Golden: para 3 perguntas do DEV (uma de cada pagina diferente), as mensagens
  que `manual.js` manda ao LLM depois da mudanca sao identicas as de antes.
  Capturar o "antes" rodando o codigo atual, gravar como literal no teste.
- `trechos-N` com N maior que o numero de achados usa o que houver.
- `frases` descarta frase sem termo em comum, mantem cabecalho de pagina, cai
  para o primeiro achado quando nada casa, e nunca devolve vazio.
- `marca` aparece no inicio do conteudo do usuario e nao aparece sem a opcao.
- Estrategia desconhecida lanca erro que lista as aceitas.

## Task 2. Ferramenta `npm run contexto`

**Arquivos.** Criar `servidor/ferramentas/medir-contexto.mjs`; alterar
`servidor/package.json` (script `"contexto"`); alterar
`servidor/src/provedores/llm.js` (uso de tokens, ver abaixo); criar
`servidor/test/medir-contexto.test.js`; alterar `servidor/README.md` (secao
nova perto da bancada de latencia).

**Uso.**

```
npm run contexto                                   (provedor local, todas as estrategias)
npm run contexto -- --provedor groq                (mesmas estrategias na nuvem)
npm run contexto -- --estrategias trechos-4,trechos-1 --max 5
npm run contexto -- --semente 7 --limite-ms 120000 --pausa-ms 2000
```

**Comportamento.**

1. Recusa `reserva` (qualquer caixa) com exit 1 e mensagem que diz que a
   reserva fica intocada. Argumento desconhecido: exit 1 listando os aceitos.
2. Le o gabarito com `lerCsv` de `src/api.js`, filtra `conjunto === "dev"`,
   `dominio_esperado === "manual"`, `fora_de_escopo === "nao"`. Aplica `--max`.
3. Monta o dominio do manual como o servidor (indice e vocabulario de
   `dados/`), so para RECUPERAR os achados (`recuperar(pergunta, 4)`).
4. Para cada pergunta, sorteia a ordem das estrategias com um gerador
   determinístico semeado por `--semente` (padrao fixo e impresso no
   resumo), e para cada estrategia:
   - monta as mensagens com `montarMensagens(..., { estrategia, expansor, marca })`,
     com `marca` unica por chamada (id do caso, estrategia, contador), para o
     cache de prefixo nunca reaproveitar trecho de outra chamada;
   - chama `criarLLM(provedor).responder(mensagens, { maxTokens: 8, sinal })`
     e mede no cliente o tempo ate o PRIMEIRO pedaco nao vazio (ttft_ms) com
     `performance.now()`; aborta em `--limite-ms` (padrao 120000) e registra
     como tempo esgotado, fora das estatisticas, com contagem;
   - calcula `pagina_ok` (alguma pagina de `fonte_canonica` aparece num
     cabecalho `[pagina P]` do contexto) e `cobertura` (fracao dos termos de
     `tokenizar(resposta_referencia)` presentes em `tokenizar(contexto)`; 1
     quando a referencia nao tem termo);
   - espera `--pausa-ms` (padrao 0) antes da proxima chamada, para limite de
     taxa de plano gratuito.
   - Antes da primeira medicao, uma chamada curta de aquecimento que nao entra
     na conta (carrega o modelo local).
5. Tokens do prompt: `llm.js` ganha a opcao `aoUso` em `responder`. Quando
   presente, o corpo da requisicao leva `stream_options: { include_usage: true }`
   e, ao ver um pedaco com `usage` (ou `x_groq.usage`), chama
   `aoUso({ prompt_tokens, completion_tokens })`. Sem `aoUso` o corpo da
   requisicao fica identico ao de hoje (teste prende isso). Provedor que nao
   informar uso: tokens ficam como "nao informado pelo provedor" no resumo e
   celula vazia no CSV, e `ms_por_token` tambem.
6. Saida:
   - CSV em `dados/latencia/contexto-<provedor>-AAAA-MM-DD-HHMMSS.csv` (pasta
     ja ignorada pelo git), hora de Natal (UTC-3), colunas
     `caso,estrategia,provedor,modelo,tokens_prompt,ttft_ms,ms_por_token,pagina_ok,cobertura,erro`.
   - Resumo por estrategia, na ordem de `ESTRATEGIAS`: n medido, tokens
     mediana, ttft mediana e p10 a p90, ms por token mediana, pagina canonica
     no prompt (%), cobertura media, e contagem de erros e tempos esgotados.
     Usar `percentil`/`mediana` de `src/telemetria/estatistica.js`. Nota quando
     n < 10, como a bancada de latencia faz.
   - Cabecalho do resumo diz provedor, modelo, semente, data em hora de Natal.
   - Exit 1 se nenhuma medicao valida; exit 0 caso contrario.
7. Sem chave do provedor pedido, sai com exit 1 e a mensagem do `criarLLM`
   (que diz qual variavel definir), sem stack trace.

**Testes.**

- Recusa da reserva (como `test/medir-latencia.test.js`) e argumento desconhecido.
- A logica de medir e de resumir fica em funcoes exportaveis ou num modulo
  separado e testavel com um LLM falso injetado: ordem sorteada e
  deterministica pela semente; toda chamada leva marca diferente; tempo
  esgotado entra na contagem e nao nas estatisticas; resumo nunca mostra traco
  solto; `pagina_ok` e `cobertura` em casos conhecidos.
- `llm.js`: sem `aoUso` o corpo enviado e identico ao de hoje; com `aoUso`
  leva `stream_options` e o callback recebe o uso de `usage` e de `x_groq.usage`
  (fetch falso).

**Verificacao ao vivo (controlador).** Com o container `ollama-tcc` ligado
(`docker start ollama-tcc`, `LLM_PROVEDOR=local`), `npm run contexto -- --max 3`
deve dar ms por token entre 15 e 40 para todas as estrategias e nenhum valor
abaixo de 5 ms por token (abaixo disso e cache, nao medida). Groq so quando o
Leo tiver a chave.
