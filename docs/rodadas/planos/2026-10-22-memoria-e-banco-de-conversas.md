# Memória de conversa e banco de conversas: plano de implementação

**Goal:** Fechar a pergunta de volta do domínio de símbolos com uma memória curta por sessão, e gravar sessões, turnos e julgamentos num Postgres opcional em Docker.

**Architecture:** A memória fica no processo (`src/conversa/`), entre o servidor e o roteador: o roteador ganha só um `obter(nome)`, e o domínio continua recebendo texto e `contexto.extras`. A gravação fica em `src/banco/`, atrás de um gravador que, sem `DATABASE_URL`, é um objeto nulo que não faz nada. Tudo o que decide formato (linha do turno, CSV) é função pura, testada sem banco.

**Tech Stack:** Node 22 em ESM, `node:test`, `ws` 8.18.0, `pg` (node-postgres) 8.x, Postgres 16 em Docker Compose.

**Spec:** `docs/rodadas/projetos/2026-10-22-memoria-e-banco-de-conversas-design.md`

## Global Constraints

- O servidor sobe e responde sem `DATABASE_URL` e sem Docker; avisa no início "banco desligado: defina DATABASE_URL para gravar as conversas".
- Falha do banco nunca muda nem atrasa a resposta: gravação depois do `fim`, erro só no log.
- `npm run avaliar` (DEV) igual ao commit 099e3b6: roteamento 51/62, símbolo 19/20, página exata 32/35, ±2 33/35, fora de escopo 11/14, estabilidade 4/4. Rodar antes da Task 1 e depois das Tasks 2 e 8.
- Não editar `gabarito.csv`, `vocabulario.json`, `aparencia.json`, `orientacao.json`. Não rodar a reserva.
- Pendência: um turno e 60 000 ms.
- Sem áudio e sem imagem no banco. Sem chave de API em nenhum dado gravado.
- Única dependência nova: `pg`.
- Identificadores e comentários sem acento; comentário diz o porquê, com número medido quando houver; sem travessão em prosa.
- Quando uma métrica mover, antes e depois na mensagem do commit.
- O `.env` não é carregado por nada no servidor hoje. Não passar a carregá-lo: mudaria o provedor de LLM em uso e, com ele, as respostas. `DATABASE_URL` vem do ambiente do shell.

## Review Focus

1. **Fala de continuação que não ajuda** ("não sei", "sei lá") depois de "como é o desenho?": tem de cair no roteamento normal e não ser respondida como símbolo. Teste na Task 3.
2. **Pergunta nova depois de uma pergunta de volta** ("qual a pressão dos pneus" logo após "acendeu uma luz amarela"): a pendência não pode sequestrar a pergunta para o domínio de símbolos. Teste na Task 3.
3. **Duas sessões ao mesmo tempo**: a pendência de uma não vaza para a outra. Teste na Task 1.
4. **Banco cai no meio da sessão**: a resposta sai igual e o processo não morre por rejeição não tratada. Teste na Task 5 (gravador com conexão inválida).
5. **Texto com vírgula, aspas e quebra de linha no CSV** (respostas do manual têm vírgula): a planilha tem de abrir uma linha por turno. Teste na Task 8.

---

### Task 1: Memória da sessão e executor de testes

**Files:**
- Create: `servidor/src/conversa/memoria.js`
- Create: `servidor/test/memoria.test.js`
- Modify: `servidor/package.json` (script `"test": "node --test test/"`)

**Interfaces:**
- Produces:
  - `criarMemoriaDeSessao({ validadeMs = 60000, agora = () => Date.now() } = {})` retornando:
    - `abrir(idSessao: string, pendencia: object): void`, que grava `{ ...pendencia, aberta_em: agora() }`.
    - `tomar(idSessao): object | null`, que remove e devolve a pendência, ou `null` se não houver ou se `agora() - aberta_em > validadeMs`.
    - `proximoSeq(idSessao): number`, que conta 1, 2, 3 por sessão.
    - `encerrar(idSessao): void`, que apaga pendência e contador.
  - Formato da pendência, usado nas Tasks 2 e 3: `{ dominio: string, pergunta: string, cor: string | null, candidatos: number[] | null, aberta_em: number }`.

- [ ] **Step 1: Medir a linha de base.** Rode `npm run avaliar` em `servidor/` e confira os números das Global Constraints. Se diferirem, pare e reporte.
- [ ] **Step 2: Escrever os testes que falham** em `test/memoria.test.js`, com relógio falso (`let t = 0; agora: () => t`):
  - `tomar devolve a pendencia aberta e depois null`: `abrir("s1", p)`, então `tomar("s1").pergunta === p.pergunta` e um segundo `tomar("s1") === null`.
  - `pendencia vence depois de 60 segundos`: abre em `t = 0`, com `t = 60001` `tomar` dá `null`; com `t = 60000`, não dá `null`.
  - `sessoes nao se misturam`: abre em `"s1"`, então `tomar("s2") === null` e `tomar("s1") !== null`.
  - `proximoSeq conta por sessao`: `s1, s1, s2` dá `1, 2, 1`; depois de `encerrar("s1")`, `proximoSeq("s1") === 1`.
- [ ] **Step 3: Rodar** `npm test` e ver falhar porque `src/conversa/memoria.js` não existe.
- [ ] **Step 4: Implementar** `criarMemoriaDeSessao` com dois `Map`.
- [ ] **Step 5: Rodar** `npm test`. Esperado: 4 testes passando.
- [ ] **Step 6: Commit** `conversa: memoria curta por sessao, com validade de 60 s`.

### Task 2: Domínio de símbolos devolve e usa a pendência

**Files:**
- Modify: `servidor/src/dominios/simbolos.js:139-280` (`ranquear` e `responder`)
- Modify: `servidor/src/dominios/base.js` (documentar `pendencia` em `Resposta` e `extras.pendencia` em `Contexto`)
- Create: `servidor/test/simbolos-pendencia.test.js`

**Interfaces:**
- Consumes: o formato da pendência da Task 1, sem `aberta_em`, que quem abre carimba.
- Produces:
  - `ranquear(pergunta: string, somente: number[] | null = null)`, que, quando `somente` vem, pontua só os símbolos com esses ids.
  - `Resposta.pendencia` no pedido de descrição: `{ dominio: "simbolos", pergunta, cor, candidatos: null }`.
  - `Resposta.pendencia` no caso de duas luzes (`ambiguo && segundo`): `{ dominio: "simbolos", pergunta, cor, candidatos: [melhor.s.id, segundo.s.id] }`.
  - Em `responder`, `contexto.extras?.pendencia?.candidatos` é passado como `somente` para `ranquear`.

- [ ] **Step 1: Escrever os testes que falham.** Monte o domínio como em `ferramentas/testar-simbolos.mjs`. As frases abaixo são de teste, não do gabarito.
  - `pedido de descricao abre pendencia`: `responder("acendeu uma luz amarela", {})` tem `pendencia` igual a `{ dominio: "simbolos", pergunta: "acendeu uma luz amarela", cor: "amarelo", candidatos: null }`.
  - `fala juntada identifica o pneu`: `responder("acendeu uma luz amarela parece um pneu", {})` tem `simbolo.id === 20`, `ambiguo === false` e nenhuma `pendencia`.
  - `duas luzes abrem pendencia com candidatos`: `responder("apareceu uma luz amarela de carro derrapando", {})` tem `ambiguo === true` e `pendencia.candidatos` igual a `[12, 13]`.
  - `candidatos restringem a escolha`: `responder("apareceu uma luz amarela de carro derrapando a que tem OFF escrito", { extras: { pendencia: { dominio: "simbolos", candidatos: [12, 13] } } })` tem `simbolo.id === 13`, e todo id em `candidatos` está em `[12, 13]`.
  - `resposta identificada nao abre pendencia`: `responder("acendeu uma luz amarela de abs", {}).pendencia === undefined`.
- [ ] **Step 2: Rodar** `npm test` e ver falharem os testes de `pendencia` e de restrição.
- [ ] **Step 3: Implementar** as três mudanças do bloco Interfaces. Atualize os JSDoc de `base.js`: `pendencia` é opcional e quem não pergunta de volta não muda nada.
- [ ] **Step 4: Rodar** `npm test`. Esperado: todos passando.
- [ ] **Step 5: Rodar** `npm run avaliar`. Esperado: números idênticos aos da Task 1, porque o avaliador não passa `extras`.
- [ ] **Step 6: Commit** `simbolos: pergunta de volta devolve pendencia (metricas do dev iguais: roteamento 51/62, simbolo 19/20)`.

### Task 3: Diálogo, a pendência entre um turno e o seguinte

**Files:**
- Modify: `servidor/src/dominios/roteador.js` (acrescentar `obter`)
- Create: `servidor/src/conversa/dialogo.js`
- Create: `servidor/test/dialogo.test.js`

**Interfaces:**
- Consumes: `criarMemoriaDeSessao` (Task 1) e `Resposta.pendencia` (Task 2).
- Produces:
  - `roteador.obter(nome: string): ProvedorDeDominio | undefined`.
  - `criarDialogo({ roteador, memoria })` retornando `responder(idSessao: string, fala: string, contexto = {})`, que devolve `Promise<{ resultado, seq: number, pergunta_combinada: string | null, abriu_pendencia: boolean, fechou_pendencia: boolean }>`. `resultado` tem a forma de `roteador.rotear`: `{ resposta, dominio, tentados, motivo? }`.

Regra de `responder`, como na seção 5.3 do desenho:

```
seq = memoria.proximoSeq(id); p = memoria.tomar(id)
se p e a fala comeca com palavra de pergunta nova: descarta p   (ver abaixo)
se p e roteador.obter(p.dominio):
  combinada = p.pergunta + " " + fala
  r = dominio.responder(combinada, { ...contexto, extras: { ...contexto.extras, pendencia: p } })
  se r.suportada e !r.ambiguo e r.confianca >= config.limiarConfianca:
    resultado = { resposta: r, dominio: p.dominio, tentados: [p.dominio] }; fechou = true
se nao fechou: resultado = roteador.rotear(fala, contexto); combinada = null
se resultado.resposta.pendencia: memoria.abrir(id, resultado.resposta.pendencia); abriu = true
```

**Pergunta nova.** Medido em 22/10, antes deste plano: `"acendeu uma luz amarela qual a pressao correta do pneu"` é identificado como a luz dos pneus com confiança 0,95. Só a regra da seção 5.3 deixaria a pergunta nova ser tomada pela pendência. Por isso, se a fala começa com uma destas palavras, a pendência é descartada antes: `qual`, `quais`, `quanto`, `quanta`, `quantos`, `quantas`, `onde`, `quando`, `por que`, `porque`, `posso`, `devo`, `o que`. Fica de fora `como`, porque "como se fosse um pneu" é resposta, não pergunta. Expor como `ehPerguntaNova(fala: string): boolean` em `dialogo.js`. *Regra proposta, aguardando o Leo.*

- [ ] **Step 1: Escrever os testes que falham.** Os três primeiros usam o roteador real com os dois domínios (como em `ferramentas/avaliar.mjs`, com `llm` nulo); o último usa um domínio falso.
  - `resposta ao pedido de descricao fecha a pendencia`: em `"s1"`, `"acendeu uma luz amarela"` dá `abriu_pendencia === true`; em seguida, `"parece um pneu"` dá `fechou_pendencia === true`, `resultado.resposta.simbolo.id === 20`, `pergunta_combinada === "acendeu uma luz amarela parece um pneu"` e `seq === 2`.
  - `fala que nao ajuda cai no roteamento normal`: depois de `"acendeu uma luz amarela"`, `"sei la"` dá `fechou_pendencia === false` e `pergunta_combinada === null`.
  - `pergunta nova nao e sequestrada`: depois de `"acendeu uma luz amarela"`, `"qual a pressao correta do pneu"` dá `fechou_pendencia === false`, `pergunta_combinada === null` e `resultado.dominio === "manual"`.
  - `ehPerguntaNova`: `true` para `"qual a pressao"`, `"o que faco"` e `"Posso seguir?"`; `false` para `"parece um pneu"`, `"como se fosse um pneu"` e `"a que tem OFF"`.
  - `pendencia so vale um turno`: um domínio falso devolve `pendencia` na primeira chamada e não suporta nada depois. Três falas seguidas dão `abriu_pendencia` true, false, false, e na terceira o domínio falso não é chamado com `extras.pendencia`.
- [ ] **Step 2: Rodar** `npm test` e ver falhar porque `dialogo.js` não existe.
- [ ] **Step 3: Implementar** `obter` e `criarDialogo`.
- [ ] **Step 4: Rodar** `npm test`. Esperado: todos passando.
- [ ] **Step 5: Commit** `conversa: dialogo junta a resposta da pergunta de volta com a pergunta original`.

### Task 4: Servidor fala em sessões

**Files:**
- Modify: `servidor/src/servidor.js:120-170` (handler do WS e `/perguntar`)
- Modify: `servidor/web/console.html` (aba Testar, a `fetch` da linha 517)
- Create: `servidor/ferramentas/conversar.mjs` (cliente WS de linha de comando)
- Modify: `servidor/package.json` (script `"conversar": "node ferramentas/conversar.mjs"`)

**Interfaces:**
- Consumes: `criarDialogo` (Task 3).
- Produces:
  - WS `pergunta` aceita `id_sessao?: string`, `origem?: "aplicativo" | "oculos"`, `confianca_asr?: number`, e no primeiro turno `id_bateria?: string` e `observacao?: string`, que vão para a sessão. `conversar.mjs` aceita `--bateria X` e `--obs "texto"` para preencher esses dois. Sem `id_sessao`, o servidor usa `crypto.randomUUID()` por conexão e envia `{ tipo: "sessao", id_sessao }` antes do primeiro `resposta`. A mensagem `resposta` ganha `id_sessao`.
  - `/perguntar` aceita `?sessao=` e `?origem=console`. Sem `sessao`, gera um id por chamada. A resposta JSON ganha `id_sessao`, `abriu_pendencia` e `fechou_pendencia`.
  - Ao fechar o WS, `memoria.encerrar` em toda sessão usada por aquela conexão.
  - Um ponto único `aoTerminarTurno(registro)` no servidor, chamado depois do `fim` (WS) ou depois do `res.end` (HTTP), com `{ idSessao, origem, seq, pergunta, confianca_asr, idTurnoApp, saida, crono, erro }`, em que `saida` é o retorno de `dialogo.responder`. Nesta task ele não faz nada; a Task 6 o liga ao gravador.
  - `conversar.mjs`: lê linhas do terminal, manda cada uma como `pergunta` com um `id_sessao` fixo e imprime `texto`, `dominio` e o `fim`.
  - Console: a aba Testar gera um `sessao` com `crypto.randomUUID()` ao abrir e o manda em toda chamada, com `origem=console`; mostra "fechou a pergunta de volta" quando `fechou_pendencia`.

- [ ] **Step 1: Implementar** o bloco Interfaces. O `fim` continua levando `crono.resumo()` e é enviado antes de `aoTerminarTurno`.
- [ ] **Step 2: Verificar no ar.** Pare o servidor que estiver rodando na 8787 (confira o PID: o `npm` sai e o `node` filho fica), rode `npm start` e depois `npm run conversar`. Digite `acendeu uma luz amarela`, depois `parece um pneu`. Esperado: a segunda resposta é a luz dos pneus.
- [ ] **Step 3: Verificar a validade.** Na mesma sessão, `acendeu uma luz amarela`, espere 61 s, `parece um pneu`. Esperado: a segunda não é a luz dos pneus.
- [ ] **Step 4: Verificar o console.** Em `http://localhost:8787`, aba Testar, mesma sequência da Step 2. Esperado: luz dos pneus e a marca "fechou a pergunta de volta".
- [ ] **Step 5: Rodar** `npm test`. Esperado: todos passando.
- [ ] **Step 6: Commit** `servidor: sessao no websocket, no /perguntar e no console`.

### Task 5: Banco em Docker, migração e gravador

**Files:**
- Create: `servidor/docker-compose.yml`
- Create: `servidor/banco/migracoes/001_inicial.sql`
- Create: `servidor/src/banco/migrar.js` (função e CLI)
- Create: `servidor/src/banco/linhas.js` (funções puras)
- Create: `servidor/src/banco/gravador.js`
- Create: `servidor/src/banco/versao.js`
- Create: `servidor/test/linhas.test.js`, `servidor/test/gravador.test.js`
- Modify: `servidor/package.json` (dependência `pg`; script `"banco:migrar": "node src/banco/migrar.js"`)
- Modify: `servidor/.env.example` (bloco do banco)

**Interfaces:**
- Consumes: o registro de `aoTerminarTurno` (Task 4).
- Produces:
  - `versaoDoCodigo(): string`, que devolve `git rev-parse --short HEAD`, com `+mod` quando `git status --porcelain` não é vazio, e `"desconhecida"` se o git falhar. Calculada uma vez no início.
  - `linhaDaSessao({ id, origem, commit, config, id_bateria = null, observacao = null })`, com `config` reduzido a `{ limiar, estrategia, llm: "<provedor>/<modelo>" | null, embeddings }`, sem chave.
  - `linhaDoTurno(registro)`, que devolve um objeto com exatamente as colunas da tabela `turno` abaixo, menos `id` e `em`. `candidatos` só com os ids; `marcos` é o `crono.resumo()`.
  - `criarGravador({ url, aoErrar = console.error })` retornando `{ ativo: boolean, abrirSessao(linha), gravarTurno(linha), encerrarSessao(id), julgamentos, fechar() }`. Todo método é `async`, nunca rejeita, e entrega o erro a `aoErrar`. Com `url` vazio, `ativo` é `false` e tudo é no-op. `abrirSessao` usa `on conflict (id) do nothing`. `julgamentos` é definido na Task 7.
  - `aplicarMigracoes(url)`, que aplica em ordem os `.sql` ainda não registrados em `migracao(nome, em)`.

Esquema, que é o contrato desta task:

```sql
create table migracao (nome text primary key, em timestamptz not null default now());

create table sessao (
  id text primary key,
  origem text not null check (origem in ('gabarito','console','http','aplicativo','oculos')),
  commit_git text not null,
  config jsonb not null,
  id_bateria text,
  observacao text,
  iniciada_em timestamptz not null default now(),
  encerrada_em timestamptz
);

create table turno (
  id bigserial primary key,
  id_sessao text not null references sessao(id),
  seq int not null,
  id_turno_app text,
  pergunta text not null,
  confianca_asr real,
  pergunta_combinada text,
  dominio text,
  texto text,
  fonte text,
  fonte_orientacao text,
  confianca real,
  suportada boolean,
  ambiguo boolean,
  urgencia text,
  alerta text,
  simbolo_id int,
  candidatos int[],
  abriu_pendencia boolean not null default false,
  fechou_pendencia boolean not null default false,
  marcos jsonb,
  id_pergunta_gabarito text,
  erro text,
  em timestamptz not null default now(),
  unique (id_sessao, seq)
);

create table julgamento (
  id bigserial primary key,
  id_turno bigint references turno(id),
  id_pergunta_gabarito text,
  commit_git text not null,
  avaliador text not null,
  classe text not null,
  nota text not null default '',
  em timestamptz not null default now(),
  check (id_turno is not null or id_pergunta_gabarito is not null)
);
create unique index julgamento_gabarito on julgamento (avaliador, id_pergunta_gabarito) where id_turno is null;
create unique index julgamento_turno on julgamento (avaliador, id_turno) where id_turno is not null;
```

`docker-compose.yml`: serviço `banco`, imagem `postgres:16-alpine`, `POSTGRES_DB=assistente`, `POSTGRES_USER=assistente`, `POSTGRES_PASSWORD=${BANCO_SENHA}` (o Compose lê o `.env` da pasta sozinho), porta `127.0.0.1:5432:5432`, volume nomeado `dados_banco` e healthcheck com `pg_isready`.

- [ ] **Step 1: Escrever os testes que falham** em `test/linhas.test.js`:
  - `linhaDoTurno mapeia a resposta de simbolo`: um registro com `saida.resultado.resposta` de símbolo dá `simbolo_id`, `urgencia`, `fonte_orientacao`, `candidatos` como lista de ids, e `abriu_pendencia` e `fechou_pendencia` copiados de `saida`.
  - `linhaDoTurno de recusa`: `dominio === null`, `suportada === false`, `simbolo_id === null`.
  - `linhaDaSessao nao leva chave`: com `OPENAI_API_KEY` definida no ambiente do teste, `JSON.stringify(linha)` não contém o valor dela.
- [ ] **Step 2: Escrever os testes que falham** em `test/gravador.test.js`:
  - `sem url o gravador fica inativo`: `criarGravador({ url: "" }).ativo === false`, e `gravarTurno({})` resolve sem erro.
  - `banco fora do ar nao derruba nada`: com `url: "postgres://x:y@127.0.0.1:1/z"` e `aoErrar` coletando erros, `gravarTurno` resolve (não rejeita) e o coletor recebe 1 erro.
  - `grava e le de volta` (com `{ skip: !process.env.DATABASE_URL_TESTE }`): aplica as migrações, abre uma sessão, grava dois turnos, e `select count(*) from turno where id_sessao = $1` dá `2`.
- [ ] **Step 3: Rodar** `npm test` e ver falharem.
- [ ] **Step 4: Implementar** `versao.js`, `linhas.js`, `gravador.js`, `migrar.js`, a migração e o Compose; `npm install pg`. No `.env.example`, acrescentar `BANCO_SENHA=` e um comentário com o `DATABASE_URL` correspondente e como defini-lo no PowerShell (`$env:DATABASE_URL="postgres://assistente:<senha>@127.0.0.1:5432/assistente"`).
- [ ] **Step 5: Subir o banco e migrar.** `docker compose up -d`, aguardar `healthy` em `docker compose ps`, definir `DATABASE_URL` e `DATABASE_URL_TESTE` e rodar `npm run banco:migrar` duas vezes. Esperado: a primeira aplica `001_inicial.sql`, a segunda diz que não há nada a aplicar.
- [ ] **Step 6: Rodar** `npm test` com `DATABASE_URL_TESTE` definido. Esperado: todos passando, nenhum `skip`.
- [ ] **Step 7: Commit** `banco: postgres em docker, migracao inicial e gravador que nunca derruba a resposta`.

### Task 6: Gravar as conversas

**Files:**
- Modify: `servidor/src/servidor.js` (criar gravador, abrir sessão no primeiro turno, `aoTerminarTurno`, encerrar no fechamento do WS)

**Interfaces:**
- Consumes: `criarGravador`, `linhaDaSessao`, `linhaDoTurno`, `versaoDoCodigo` (Task 5) e `aoTerminarTurno` (Task 4).
- Produces: nada novo para outras tasks; o gravador é passado também para `criarApi` na Task 7.

- [ ] **Step 1: Implementar.** No início, sem `DATABASE_URL`, imprimir `banco desligado: defina DATABASE_URL para gravar as conversas`; com ela, `banco: gravando conversas (commit <versao>)`. A sessão é aberta no primeiro turno com a origem dele: `aplicativo` ou `oculos` no WS, `console` ou `http` no `/perguntar`. O WS fechado chama `encerrarSessao`. Nada em `aoTerminarTurno` é aguardado antes da resposta.
- [ ] **Step 2: Verificar sem banco.** Sem `DATABASE_URL`, `npm start`, e `npm run conversar` com `acendeu uma luz amarela` e `parece um pneu`. Esperado: o aviso de banco desligado e as mesmas respostas da Task 4.
- [ ] **Step 3: Verificar com banco.** Com `DATABASE_URL`, a mesma conversa. Depois, `docker compose exec banco psql -U assistente -c "select seq, dominio, simbolo_id, abriu_pendencia, fechou_pendencia from turno order by id desc limit 2"`. Esperado: seq 2 com `simbolo_id` 20 e `fechou_pendencia` t, seq 1 com `abriu_pendencia` t. E `select encerrada_em from sessao order by iniciada_em desc limit 1` preenchido depois de sair do `conversar`.
- [ ] **Step 4: Verificar a queda.** Com o servidor e o banco no ar, `docker compose stop banco` e mais uma pergunta pelo `conversar`. Esperado: a resposta sai, o erro aparece no log do servidor e o processo continua vivo. Depois, `docker compose start banco`.
- [ ] **Step 5: Commit** `servidor: grava sessoes e turnos quando o banco esta ligado`.

### Task 7: Julgamentos no banco

**Files:**
- Create: `servidor/src/banco/julgamentos.js`
- Modify: `servidor/src/api.js:92-108, 181-196, 198-225` (trocar `carregar` e `gravar` por uma loja)
- Modify: `servidor/src/banco/gravador.js` (expor `julgamentos`)
- Modify: `servidor/src/servidor.js` (passar `gravador` e `commit` para `criarApi`)
- Create: `servidor/test/julgamentos.test.js`

**Interfaces:**
- Consumes: `criarGravador` (Task 5).
- Produces: uma loja com duas implementações e a mesma forma:
  - `listar(): Promise<{ [avaliador]: { [idPergunta]: { classe, nota, em } } }>`, exatamente o formato de hoje do `GET /api/julgamentos`.
  - `gravar({ avaliador, id, classe, nota, commit }): Promise<number>`, que devolve o total do avaliador. `classe` nula ou vazia apaga o julgamento.
  - `criarLojaEmArquivo(caminho)`, o comportamento atual extraído de `api.js`.
  - `criarLojaNoBanco(pool)`, que grava com `id_pergunta_gabarito = id` e `commit_git = commit`, com upsert pelo índice `julgamento_gabarito`.
  - `criarApi({ ..., gravador, commit })` usa `gravador.ativo ? gravador.julgamentos : criarLojaEmArquivo(...)`.

- [ ] **Step 1: Escrever os testes que falham.** Um conjunto de testes, rodado contra as duas lojas (a do banco com `skip: !process.env.DATABASE_URL_TESTE`; a de arquivo num diretório de `fs.mkdtemp`):
  - `grava e lista no formato do console`: `gravar({ avaliador: "leo", id: "G001", classe: "incorreta", nota: "", commit: "abc" })` e depois `listar()` dá `leo.G001.classe === "incorreta"`.
  - `regravar substitui`: gravar a mesma chave com outra classe deixa um julgamento só, com a classe nova.
  - `classe vazia apaga`: depois de `gravar({ ..., classe: "" })`, `listar().leo?.G001 === undefined`.
- [ ] **Step 2: Rodar** `npm test` e ver falharem.
- [ ] **Step 3: Implementar**, mantendo `/api/metricas` e o `kappa` sem nenhuma mudança de cálculo, só lendo de `loja.listar()`.
- [ ] **Step 4: Rodar** `npm test` com `DATABASE_URL_TESTE`. Esperado: todos passando.
- [ ] **Step 5: Verificar no console.** Com o banco ligado, julgue uma pergunta na aba Julgar (tecla 1), recarregue a página e veja o julgamento lá. Depois desfaça o julgamento, para não deixar julgamento de teste no banco.
- [ ] **Step 6: Commit** `api: julgamentos no banco quando ligado, no arquivo quando nao`.

### Task 8: Gabarito gravado e exportação para a planilha

**Files:**
- Modify: `servidor/ferramentas/avaliar.mjs:66-80` (tirar as flags de `argv` antes de ler os posicionais; `--gravar`)
- Create: `servidor/src/banco/csv.js` (função pura)
- Create: `servidor/ferramentas/exportar-turnos.mjs`
- Create: `servidor/test/csv.test.js`
- Modify: `servidor/package.json` (script `"banco:exportar": "node ferramentas/exportar-turnos.mjs"`)
- Modify: `servidor/.gitignore` (`dados/exportacao/`)

**Interfaces:**
- Consumes: `criarGravador`, `linhaDaSessao`, `linhaDoTurno`, `versaoDoCodigo` (Task 5).
- Produces:
  - `paraCsv(linhas: object[], colunas: string[]): string`, com aspas duplas quando o valor tem vírgula, aspas ou quebra de linha, aspas internas dobradas, `null` e `undefined` como vazio, e `\n` entre linhas.
  - `COLUNAS_TURNOS`: as colunas do `turnos.csv` do plano de validação (`id_bateria,id_turno,config,pergunta,t_fim_fala_ms,t_texto_final_ms,t_contexto_ms,t_primeiro_token_ms,t_primeiro_byte_audio_ms,t_primeira_amostra_ms,ttfa_ms,total_ms,confianca_asr,wer,fonte_manual,erro,interrompido`), seguidas de `id_sessao,origem,commit_git,seq,dominio,texto,simbolo_id,urgencia,abriu_pendencia,fechou_pendencia,id_pergunta_gabarito`. Mapeamento: `id_turno` é `id_turno_app` (ou `id_sessao:seq` quando vazio); `config` é o JSON da sessão; `fonte_manual` é `fonte`; `ttfa_ms` é `marcos.ttfa_percebido_ms`. As demais colunas `t_*`, `total_ms`, `wer` e `interrompido`, que só o app mede, saem vazias.
  - `avaliar.mjs --gravar`: com `DATABASE_URL`, abre uma sessão de origem `gabarito` e grava um turno por pergunta, com `id_pergunta_gabarito`. Sem `DATABASE_URL`, imprime `--gravar ignorado: banco desligado` e segue. Sem a flag, nada muda, inclusive o `resultado-gabarito.csv`.
  - `exportar-turnos.mjs [--origem X]`: grava `dados/exportacao/turnos-AAAA-MM-DD.csv` e imprime o caminho e o número de linhas.

- [ ] **Step 1: Escrever os testes que falham** em `test/csv.test.js`:
  - `campo com virgula aspas e quebra de linha`: `paraCsv([{ a: 'Pare, "agora"\nja', b: null }], ["a", "b"])` dá `'a,b\n"Pare, ""agora""\nja",'`.
  - `colunas fora de ordem saem na ordem pedida`: `paraCsv([{ b: 2, a: 1 }], ["a", "b"])` dá `"a,b\n1,2"`.
- [ ] **Step 2: Rodar** `npm test` e ver falharem.
- [ ] **Step 3: Implementar** `csv.js`, `--gravar` e o exportador.
- [ ] **Step 4: Rodar** `npm test`. Esperado: todos passando.
- [ ] **Step 5: Rodar** `npm run avaliar` sem banco. Esperado: os números das Global Constraints.
- [ ] **Step 6: Rodar** `node ferramentas/avaliar.mjs especificidade dev --gravar` com banco. Esperado: os mesmos números, e `select count(*) from turno t join sessao s on s.id = t.id_sessao where s.origem = 'gabarito'` igual a 62.
- [ ] **Step 7: Rodar** `npm run banco:exportar`. Esperado: o arquivo existe e tem uma linha por turno mais o cabeçalho. Abra no Excel ou no LibreOffice e confira que as respostas com vírgula ficam numa célula só.
- [ ] **Step 8: Commit** `banco: avaliar --gravar e exportacao de turnos.csv (metricas do dev iguais: roteamento 51/62, simbolo 19/20)`.

### Task 9: Documentação de uso

**Files:**
- Modify: `servidor/README.md` (seção "Banco de conversas")
- Modify: `NOTAS.md` seção 8 (comandos `npm test`, `docker compose up -d`, `banco:migrar`, `banco:exportar`, `avaliar --gravar`) e seção 4 (`src/conversa/`, `src/banco/`)

- [ ] **Step 1: Escrever.** A seção do README diz como subir o banco, definir `DATABASE_URL` no PowerShell, migrar, gravar o gabarito e exportar, e que sem banco tudo funciona como antes. Inclui um comentário que explica por que o `.env` não é carregado.
- [ ] **Step 2: Conferir** que não há travessão: `grep -c "—" servidor/README.md NOTAS.md` deve dar 0 nas linhas novas.
- [ ] **Step 3: Commit** `docs: como usar a memoria de sessao e o banco de conversas`.
