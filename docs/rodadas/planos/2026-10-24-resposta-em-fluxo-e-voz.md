# Resposta em fluxo, protocolo v1 e voz: plano de implementação

**Goal:** a resposta sai frase a frase pelo WebSocket, com TTFA medido, protocolo v1 estável para o aplicativo e voz local opcional.

**Architecture:** domínio pode devolver `fluxo` (texto em pedaços); o diálogo protege contra fluxo vazio; o servidor corta em frases, manda `parcial` por frase e, com voz ligada, `audio` por frase; interrupção aborta por `AbortSignal`.

**Tech Stack:** Node 22 ESM, `ws`, `node:test`; Piper (`piper-tts`, Python) para voz local; Ollama em Docker (`ollama-tcc`, `qwen2.5:1.5b-instruct`) para conferência ao vivo.

**Spec:** `docs/rodadas/projetos/2026-10-24-resposta-em-fluxo-e-voz-design.md`

## Global Constraints

- Repositório em `C:\dev\assistente-veicular`, branch `resposta-em-fluxo` (criar a partir da `main`). Sem push, sem merge.
- `npm test` = `node --test "test/*.test.js"` em `servidor/`. `npm run avaliar` (DEV) igual: roteamento 51/62, símbolo 19/20, página exata 32/35, ±2 33/35, fora de escopo 11/14, estabilidade 4/4. Depois de rodar, `git checkout -- servidor/dados/resultado-gabarito.csv` se só tempos mudaram. Nunca rodar a reserva.
- Não editar `gabarito.csv`, `vocabulario.json`, `aparencia.json`, `orientacao.json`, `simbolos.json`, `indice.json`.
- Código e comentários em ASCII, sem acento e sem travessão; comentário diz o porquê, com número medido quando houver. Prosa do README com acento normal, sem travessão.
- Commits em português, minúsculos, `area: o que mudou`. Métrica que mexe vai com antes e depois.
- Teste de regressão tem que falhar por asserção com o defeito de volta.
- Nenhuma dependência npm nova. Python só para o Piper, fora do `package.json`.
- Sem LLM, sem banco e sem voz o servidor responde como hoje.
- Antes de commitar: `git diff` lido, procurando linha apagada sem querer.

## Review Focus

1. Fluxo que falha no meio: as `parcial` já enviadas ficam, sai `erro` com `id_turno`, o banco grava texto parcial e erro.
2. Interromper um turno que já terminou, ou com `id_turno` desconhecido: ignorado, sem erro e sem afetar outro turno.
3. Fluxo só com espaços ou vazio: sai `TEXTO_SEM_RESPOSTA` como `parcial` e em `resposta`.
4. Dois turnos simultâneos na mesma conexão: cada mensagem com o `id_turno` certo; interromper um não para o outro.
5. Voz que falha na segunda frase: as `parcial` seguem até o fim, nenhuma `audio` depois da falha, `fim` sai normal.

---

### Task 1: frases

**Files:** Create `servidor/src/conversa/frases.js`, `servidor/test/frases.test.js`.

**Produces:** `export async function* emFrases(pedacos, { minimo = 12, maximo = 160 } = {})` que recebe `AsyncIterable<string>` e produz `string` (frase sem espaço nas pontas). `export function frasesDoTexto(texto, opcoes)` síncrona, que devolve `string[]` (mesma regra, para domínio sem fluxo).

- [ ] Testes (todos com pedaços quebrados no meio das palavras, simulando tokens):
  - `"Pare o carro. Ligue o pisca-alerta!"` em pedaços de 3 caracteres → `["Pare o carro.", "Ligue o pisca-alerta!"]`
  - não corta em número: `"Calibre para 2.5 bar. Depois confira."` → 2 frases, a primeira termina em `bar.`
  - não corta em abreviação: `"Veja a p. 57 do manual. Pronto."` e `"aprox. 10 km"` dentro de frase
  - frase curta espera a próxima: `"Sim. O freio de mão está puxado."` → 1 frase
  - sem pontuação por mais de 160 caracteres corta na última vírgula ou espaço antes de 160, e nenhuma frase passa de 160 sem pontuação
  - resto sem pontuação no fim sai como última frase; fluxo vazio produz nada; só espaços produz nada
  - `frasesDoTexto` dá o mesmo resultado que `emFrases` para os mesmos textos
- [ ] Implementar. Abreviações: `p`, `pág`, `pag`, `aprox`, `nº`, `n`, `km`, `sr`, `sra`, `dr`, `ex`, `obs` (comparar sem acento e sem caixa).
- [ ] `npm test`; commit `conversa: corta o fluxo de texto em frases para a voz`.

### Task 2: contrato `fluxo`, `textoCompleto`, manual em fluxo, pedido para repetir

**Files:** Modify `servidor/src/dominios/base.js`, `servidor/src/dominios/manual.js`, `servidor/src/conversa/dialogo.js`, `servidor/src/api.js`, `servidor/ferramentas/avaliar.mjs`, `servidor/src/servidor.js` (só `/perguntar`). Test: `servidor/test/fluxo.test.js`, `servidor/test/dialogo.test.js`.

**Produces:**
- `base.js`: JSDoc de `Resposta.fluxo?: AsyncIterable<string>` e `Contexto.sinal?: AbortSignal`; `export async function textoCompleto(resposta)` → `string` (drena `fluxo` se existir, senão `resposta.texto ?? ""`).
- `manual.js` com LLM: devolve `{ texto: "", fluxo, fonte, confianca, suportada, alerta, trechos }`, onde `fluxo` é o gerador de `llm.responder(mensagens, { sinal: contexto.sinal })`. A chamada ao LLM só começa quando o fluxo é consumido. Sem LLM: como hoje.
- `llm.js`: `responder(mensagens, { temperatura, maxTokens, sinal })` passa `signal: sinal` ao `fetch`.
- `dialogo.js`: se `resultado.resposta.fluxo` existe, troca por um fluxo que repassa os pedaços e, se nenhum pedaço tiver caractere visível, produz `TEXTO_SEM_RESPOSTA` no fim e marca `resposta.fonte = "sem resposta"` (a fonte só pode ser trocada depois de saber que veio vazio: o objeto `resposta` é mutado no fim do fluxo, antes de quem consome ler `fonte`; documentar isso no comentário). Texto vazio sem fluxo: como hoje.
- `api.js` (`gabaritoComRespostas`), `avaliar.mjs` e `/perguntar` usam `await textoCompleto(r.resposta)`.

- [ ] Testes:
  - `textoCompleto` com `{texto:"a"}`, com fluxo `["a","b"]` → `"ab"`, com fluxo vazio → `""`
  - domínio falso com fluxo `["  ", "\n"]` no diálogo → consumindo o fluxo sai `TEXTO_SEM_RESPOSTA`, e `fonte` vira `"sem resposta"` depois de consumido
  - domínio falso com fluxo `["Ola", " mundo."]` → passa intacto, fonte intacta
  - manual com LLM falso (gerador que conta chamadas): `responder` devolve sem chamar o LLM; consumir o fluxo chama uma vez; `contexto.sinal` chega ao LLM falso
  - teste que já existe "resposta sem texto vira um pedido para repetir" continua passando
- [ ] `npm test`; `npm run avaliar` igual; commit `dominios: resposta pode vir em fluxo; manual entrega o texto do llm em pedacos`.

### Task 3: protocolo v1 no WebSocket

**Files:** Create `servidor/src/conversa/turno.js`, `servidor/test/turno.test.js`. Modify `servidor/src/servidor.js`, `servidor/src/telemetria/cronometro.js`, `servidor/src/conversa/entrada.js`, `servidor/ferramentas/conversar.mjs`, `servidor/README.md`.

**Produces:**
- `cronometro.js`: marcos `PRIMEIRA_FRASE: "primeira_frase"`, `PRIMEIRO_AUDIO_ENVIADO: "primeiro_audio_enviado"`; `ttfaArtigoMs()` passa a ser `COMANDO_RECONHECIDO` até `PRIMEIRO_AUDIO_ENVIADO`; `resumo()` ganha `ttft_ms` (comando até `PRIMEIRO_TOKEN_LLM`) e `primeira_frase_ms` (comando até `PRIMEIRA_FRASE`). `ttfaPercebidoMs` continua como está (só vale com `inicio_de_fala_ms`).
- `turno.js`: `export async function conduzirTurno({ resultado, idTurno, enviar, crono, sinal, voz = null })` → `{ texto, interrompido, erro }`. Envia, nesta ordem: `alerta` (se houver), `parcial` por frase (`emFrases` sobre o fluxo, ou `frasesDoTexto` sobre o texto), `audio` por frase se `voz` (Task 4; nesta task o parâmetro existe e é ignorado se nulo), `resposta` com o texto completo, `fim` com `interrompido` e `telemetria`. Toda mensagem leva `id_turno`. Marca `PRIMEIRO_TOKEN_LLM` no primeiro pedaço visível, `PRIMEIRA_FRASE` na primeira `parcial`, `FIM_DA_RESPOSTA` antes do `fim`. Com `sinal` abortado: para de ler o fluxo, não manda mais `parcial`, manda `resposta` com o que houver e `fim` com `interrompido: true`. Erro no fluxo: manda `erro` com `id_turno`, devolve `{ texto parcial, erro }`, sem `resposta` nem `fim`.
- `servidor.js`: `id_turno` do turno é o `msg.id_turno` válido ou um gerado (`randomUUID`); mapa por conexão `id_turno -> AbortController`, removido no fim do turno; `tipo: "interromper"` aborta o do `id_turno` dado e ignora desconhecido; `contexto.sinal` vai para `dialogo.responder`; o registro do banco recebe `saida` com `resposta.texto` igual ao texto completo e o campo `interrompido`. `tipo: "telemetria"` chama `gravador.anexarTelemetria(idSessao, idTurno, marcos)` (Task 3 cria esse método no gravador: `update turno set marcos = jsonb_set(coalesce(marcos,'{}'), '{aplicativo}', $3) where id_sessao=$1 and id_turno_app=$2`; nunca rejeita, como o resto do gravador; marcos validados em `entrada.js` como objeto de no máximo 20 chaves numéricas finitas). `/saude` devolve `protocolo: 1`. Erros do WS também levam `id_turno` quando já há um.
- Migração `servidor/banco/migracoes/003_interrompido.sql`: `alter table turno add column interrompido boolean not null default false;` e `linhaDoTurno` mapeia `registro.interrompido === true`.
- `conversar.mjs`: imprime cada `parcial` assim que chega e o `fim` com `interrompido` e os ms.
- README: seção "Protocolo do WebSocket (versão 1)" com as duas tabelas do spec, a ordem das mensagens e as regras (interromper, telemetria, erro no meio).

- [ ] Testes em `turno.test.js` com `enviar` que guarda as mensagens:
  - texto sem fluxo de duas frases → `parcial` seq 1 e 2, depois `resposta`, depois `fim`; todas com o mesmo `id_turno`
  - alerta sai antes da primeira `parcial`
  - fluxo de pedaços → `parcial` por frase e `primeiro_token_llm` < `primeira_frase` nos marcos
  - abortar o sinal depois da primeira frase → nenhuma `parcial` depois do aborto, `fim.interrompido === true`, `texto` só com o que saiu
  - fluxo que lança depois da primeira frase → `parcial` 1, depois `erro` com `id_turno`; retorno com `erro` e texto parcial
- [ ] Teste de `linhaDoTurno` para `interrompido`; teste do validador de `marcos` da telemetria; teste de `anexarTelemetria` no grupo de testes de banco (pulado sem `DATABASE_URL_TESTE`).
- [ ] Teste de integração do WS em `servidor/test/ws.test.js`: sobe o `http`+`WebSocketServer` numa porta livre com domínio falso de fluxo lento, manda duas perguntas com `id_turno` diferentes, interrompe uma, confere que a outra termina normal e que cada mensagem tem o `id_turno` certo. Para isso, extrair de `servidor.js` uma `criarServidorDeDialogo({ dialogo, aoTerminarTurno, ... })` testável, sem mudar o comportamento.
- [ ] `npm test`; `npm run avaliar` igual; ao vivo com `LLM_PROVEDOR=local` e o Ollama em Docker: `npm run conversar` mostra mais de uma `parcial` numa pergunta do manual; commit `servidor: protocolo v1 do websocket, com parcial por frase, interromper e telemetria do aplicativo`.

### Task 4: voz no servidor (porta, nenhum, piper)

**Files:** Create `servidor/src/provedores/voz.js`, `servidor/ferramentas/voz-piper.py`, `servidor/test/voz.test.js`. Modify `servidor/src/config.js`, `servidor/src/conversa/turno.js`, `servidor/src/servidor.js`, `servidor/.gitignore`, `servidor/README.md`, `servidor/.env.example`.

**Produces:**
- `config.voz = { provedor: process.env.VOZ_PROVEDOR ?? "nenhum", piper: { python: process.env.PIPER_PYTHON ?? "python", modelo: process.env.PIPER_MODELO ?? "ferramentas/voz/pt_BR-faber-medium.onnx" } }`.
- `voz.js`: `export function criarVoz(nome = config.voz.provedor)` → `null` para `"nenhum"`; para `"piper"` → `{ nome, formato: { codificacao: "pcm_s16le", taxa, canais: 1 }, async *sintetizar(frase, { sinal }) }` que fala com UM processo Python de longa duração (`voz-piper.py`), protocolo de linha: escreve a frase em JSON numa linha no stdin, lê do stdout um cabeçalho de 4 bytes com o tamanho e o PCM. Uma frase por vez (fila). Processo morto: recria na próxima frase e rejeita a atual. `"elevenlabs"` → erro claro "voz elevenlabs ainda nao implementada: falta a chave". Desconhecido → erro.
- `voz-piper.py`: carrega o modelo uma vez (`piper.PiperVoice.load`), lê linhas JSON, sintetiza, escreve tamanho + PCM. Taxa vem do modelo.
- `turno.js`: com `voz`, depois de cada `parcial` sintetiza a frase e manda `audio` com `seq` igual ao da frase e `formato`; a síntese da frase n+1 pode começar antes de terminar o envio da n, mas o envio respeita a ordem. Primeira `audio` marca `PRIMEIRO_AUDIO_ENVIADO`. Falha da voz numa frase: loga, não manda mais `audio` no turno, segue as `parcial`.
- `servidor.js`: cria a voz uma vez no início (`voz: <nome>` no log; falha ao criar desliga a voz com aviso, nunca derruba o servidor); só sintetiza quando a pergunta veio com `voz: true`.
- `.gitignore`: `ferramentas/voz/`.

- [ ] Testes com voz falsa (gerador que produz Buffer): ordem `parcial 1, audio 1, parcial 2, audio 2` não é exigida, mas `audio` n nunca sai antes de `parcial` n e as `audio` saem em ordem de `seq`; voz que lança na frase 2 → nenhuma `audio` depois, `fim` normal; `criarVoz("nenhum") === null`; `criarVoz("elevenlabs")` lança com a mensagem; protocolo de quadro (tamanho + PCM) lido certo de um stdout simulado partido em pedaços.
- [ ] Ao vivo: instalar `piper-tts` num venv em `servidor/ferramentas/voz/.venv` (ignorado), baixar `pt_BR-faber-medium.onnx` e `.onnx.json` do repositório oficial de vozes do Piper para `ferramentas/voz/`, conferir a licença da voz no `MODEL_CARD`; `VOZ_PROVEDOR=piper` e `conversar` com voz grava um `.wav` de uma resposta para ouvir. Se o Piper não instalar no Python desta máquina, registrar o erro exato no relatório e entregar a porta com os testes, sem o piper ao vivo.
- [ ] README: seção "Voz no servidor" (como ligar, formato do áudio, que `nenhum` é o padrão e o aplicativo fala as `parcial`). `.env.example` com `VOZ_PROVEDOR`, `PIPER_PYTHON`, `PIPER_MODELO`.
- [ ] `npm test`; `npm run avaliar` igual; commit `voz: porta de sintese no servidor, com piper local e audio por frase no websocket`.

### Task 5: bancada de latência

**Files:** Create `servidor/ferramentas/medir-latencia.mjs`, `servidor/src/telemetria/estatistica.js`, `servidor/test/estatistica.test.js`. Modify `servidor/package.json` (script `latencia`), `servidor/README.md`.

**Produces:**
- `estatistica.js`: `mediana(valores)`, `percentil(valores, p)` (interpolação linear, ignora `null`), `resumir(linhas, campo, porChave)` → `{ [chave]: { n, mediana, p90 } }`.
- `medir-latencia.mjs`: lê o gabarito, filtra `conjunto === "dev"` (recusa qualquer argumento `reserva`), conecta em `ws://localhost:8787/ws/dialogo` (porta de `PORTA` ou 8787), manda cada pergunta com `id_turno` único e `voz` se `--voz`, uma por vez, e registra por pergunta: `id`, `dominio_esperado`, `dominio` obtido, `ttft_ms`, `primeira_frase_ms`, `ttfa_artigo_ms`, `fim_ms` (comando até `FIM_DA_RESPOSTA`), número de frases. Escreve `dados/latencia/latencia-AAAA-MM-DD-HHMM.csv` (pasta ignorada pelo git) e imprime mediana e p90 por domínio esperado e no geral, com o provedor de LLM e de voz (lidos de `/saude`, que passa a informar `voz`). Servidor fora do ar: mensagem clara e código 1.
- [ ] Testes de `estatistica.js` (valores conhecidos, ímpar e par, `null` ignorado, p90 de 10 valores).
- [ ] Ao vivo com o Ollama: rodar `npm run latencia` e colar o resumo no relatório. Com Piper, também `--voz`.
- [ ] README: seção "Latência em bancada". `npm test`; commit `ferramentas: bancada de latencia pelo websocket, com mediana e p90 por dominio`.
