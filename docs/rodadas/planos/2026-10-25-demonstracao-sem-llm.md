# Plano: demonstracao sem LLM por padrao, citando a pagina

**Data:** 25/10/2026. **Spec:** ADR 11b em `docs/arquitetura-assistente-veicular.md`
("O caminho sem geracao e o principal") e a decisao do Leo de 25/10: a
demonstracao da banca roda sem LLM por padrao, e pergunta do manual sem LLM
responde com a citacao da pagina, nao com o trecho bruto. As restricoes globais
do plano `docs/rodadas/planos/2026-10-25-fronteira-de-contexto.md` valem aqui.

**Por que.** Sem LLM, o dominio do manual fala hoje os primeiros 400 caracteres
do trecho do PDF. Medido em 25/10 em quatro perguntas do DEV: sai codigo de
pagina ("192.5B1.POL.66"), coluna misturada, hifenizacao quebrada e palavra
cortada no meio. Na voz isso soa pior do que nao responder. O indice nao guarda
nome de secao (cada passagem tem so `id`, `pagina`, `pagina_pdf`, `texto`),
entao a fala cita so a pagina e nao inventa secao.

**Fora de escopo.** Mudar o caminho com LLM, o dominio de simbolos, o prompt ou
a recuperacao. Cair para o caminho sem LLM quando o LLM falha (continua o
`TEXTO_DE_ERRO`).

## Task 1. Provedor "nenhum" como padrao e fala de citacao

**Arquivos.** `servidor/src/config.js`, `servidor/src/servidor.js`,
`servidor/src/dominios/manual.js`, `servidor/.env.example`, `servidor/README.md`,
testes em `servidor/test/`, e `servidor/dados/resultado-gabarito.csv`
(regenerado pelo `avaliar`, ver abaixo).

1. `config.llm.provedor` passa a ter padrao `"nenhum"`. `nenhum` (qualquer
   caixa) e um valor aceito, nao um erro: `servidor.js` nao chama `criarLLM`,
   deixa `llm = null` e loga `LLM desligado por escolha (LLM_PROVEDOR=nenhum):
   pergunta do manual responde com a pagina.` O aviso atual de falha
   (`LLM desligado: <motivo>`) continua para provedor com erro, por exemplo
   chave faltando. `criarLLM("nenhum")` continua lancando, porque quem pede
   LLM e recebe nenhum deve saber.
2. `manual.js`, ramo `if (!llm)`: `texto` passa a ser
   `Isso está no manual do Polo, na página ${achados[0].pagina}.`
   (fala "Isso está no manual do Polo, na página 163."). O acento vai por escape
   `\u00XX`, como em `src/conversa/frases.js`, para o fonte ficar em ASCII e a
   voz pronunciar "está" e "página" certo. Sem travessao. A pagina e a do primeiro achado, que e a que conta como canonica
   nas metricas. `fonte` continua com as duas paginas, e o sufixo passa a `(sem LLM)`, porque
   `(trecho bruto, sem LLM)` deixou de ser verdade (ajuste da revisao de 25/10). O
   trecho cru continua disponivel num campo novo `trecho` (os mesmos
   400 caracteres de hoje), para medicao e depuracao, e nao e falado. `alerta`
   ("Nao prosseguir") nao muda.
3. `.env.example`: `LLM_PROVEDOR=nenhum` com o porque (demonstracao e caminho
   principal sem rede; `groq` liga a resposta redigida; `local` e a linha de
   base da CPU). README: onde diz que sem LLM "devolve o trecho bruto", passa a
   dizer que cita a pagina, que o trecho fica no campo `trecho`, e que o padrao
   agora e `nenhum`.
4. `npm run avaliar`: as seis metricas tem que ficar iguais ao baseline. A
   coluna `texto` do `resultado-gabarito.csv` muda nas linhas do manual (vira a
   citacao), e so ela, o sufixo da `fonte` e os ms podem mudar. Neste plano o CSV regenerado E
   commitado, porque o texto registrado passou a ser outro de proposito;
   conferir com `git diff --word-diff` que nenhuma outra coluna mudou.

**Testes (falhar por assercao antes).**

- Sem LLM, `responder` de uma pergunta do manual devolve
  `texto === "Isso está no manual do Polo, na página <p>."` com `p` igual a
  pagina do primeiro trecho, `trecho` com o texto cru (ate 400 caracteres) e
  `fonte` como hoje.
- Com LLM (falso), nada muda: `texto` vazio e `fluxo` presente, sem `trecho`.
- `config` sem `LLM_PROVEDOR` no ambiente tem `provedor === "nenhum"`
  (independente do shell, como o teste do padrao do Groq em
  `test/llm.test.js`).
- O servidor com `LLM_PROVEDOR=nenhum` sobe, `GET /saude` diz `llm: null`, e
  `/perguntar` de uma pergunta do manual devolve a citacao. Ver
  `test/ws.test.js` para como ele sobe o servidor em teste.
- A fala nunca fica vazia: pergunta do manual sem achado continua no
  `naoSuportada` de hoje.

**Verificacao ao vivo (controlador).**

1. `npm start` sem `LLM_PROVEDOR` e as quatro perguntas de 25/10 (macaco,
   calibragem, cadeirinha, oleo): fala de citacao com a pagina canonica.
2. Bancada `npm run latencia` com a voz Piper e sem LLM, no DEV: comparar o
   `ttfa_artigo` com os 161 ms da ADR 4b. A fala ficou mais curta, entao o
   numero pode mudar; registrar antes e depois na ADR.
3. A mesma bancada com `LLM_PROVEDOR=groq`: o TTFA da nuvem, decomposto em
   primeiro token, primeira frase e primeiro audio, para a pendencia da ADR
   11b ("a conclusao definitiva vem do ttfa com a nuvem ligada").
