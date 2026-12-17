// Servidor HTTP e WebSocket. O WebSocket entrega a resposta frase a frase,
// para o celular comecar a falar antes de a resposta terminar.

import http from "node:http";
import { WebSocketServer } from "ws";
import { config } from "./config.js";
import { fixarTexto } from "./dominios/base.js";
import { criarVoz } from "./provedores/voz.js";
import { Cronometro, Marco } from "./telemetria/cronometro.js";
import { criarApi } from "./api.js";
import { permitido, rotaPublica, origemAceita, tokenConfere, emitirSessao, criarLimiteDeEntrada, COOKIE_SESSAO, VALIDADE_DA_SESSAO_S } from "./acesso.js";
import { criarMonitor } from "./monitor.js";
import os from "node:os";
import { carregarDados, carregarVetorial, ligarLLM, montarCorretorAsr, montarRoteador } from "./montagem.js";
import { criarMemoriaDeSessao } from "./conversa/memoria.js";
import { criarDialogo } from "./conversa/dialogo.js";
import { idDeSessao, origemHttp, entregarTurno, perguntaValida, TETO_PERGUNTA } from "./conversa/entrada.js";
import { criarServidorDeDialogo } from "./conversa/conexao.js";
import { criarGravador } from "./banco/gravador.js";
import { linhaDaSessao, linhaDoTurno } from "./banco/linhas.js";
import { versaoDoCodigo } from "./banco/versao.js";
import { criarFilaPorChave } from "./banco/fila.js";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dados = await carregarDados();
const { indice, catalogo, aparencias, orientacoes } = dados;
const vetorial = await carregarVetorial();
const llm = ligarLLM();

// A voz e criada na subida, para o modelo carregar antes da primeira
// pergunta. Se falhar ou passar do tempo, a voz desliga e o celular fala.
let voz = null;
try {
  voz = criarVoz();
  if (voz?.pronta) {
    let relogio;
    const teto = new Promise((_, falha) => {
      relogio = setTimeout(() => falha(new Error("o processo da voz nao ficou pronto em 60 s")), 60000);
    });
    try { await Promise.race([voz.pronta, teto]); } finally { clearTimeout(relogio); }
  }
  console.log(`voz: ${voz ? `${voz.nome} (${voz.formato.codificacao}, ${voz.formato.taxa} Hz)` : "nenhum"}`);
} catch (e) {
  voz?.fechar?.();
  voz = null;
  console.warn(`voz desligada: ${e.message}`);
}
if (voz) process.on("exit", () => voz.fechar());

const roteador = montarRoteador(dados, llm, vetorial);

const memoria = criarMemoriaDeSessao();
const corretor = await montarCorretorAsr(dados);
const dialogo = criarDialogo({ roteador, memoria, corretor });

// Criado antes do gravador, que tambem publica no monitor.
const monitor = criarMonitor();
const iniciadoEm = Date.now();

// Banco opcional: sem DATABASE_URL nada e gravado e as respostas nao mudam.
const commit = versaoDoCodigo();
function logDoBanco(e, contexto) {
  const onde = contexto?.sessao ? ` (sessao ${contexto.sessao})` : "";
  const oque = contexto?.operacao ? `falha ao ${contexto.operacao}${onde}: ` : "";
  console.error(`banco: ${oque}${e?.message ?? e}`);
  monitor.publicar({ tipo: "banco", erro: `${oque}${e?.message ?? e}` });
}
const gravador = criarGravador({ url: process.env.DATABASE_URL, aoErrar: logDoBanco });
if (gravador.ativo) console.log(`banco: gravando conversas (commit ${commit})`);
else console.log("banco desligado: defina DATABASE_URL para gravar as conversas");
// Banco sem a migracao 003 faria cada turno falhar sem dizer por que: avisa
// uma vez, na subida. Nao migra sozinho.
if (gravador.ativo) {
  gravador.temColuna("turno", "interrompido").then((tem) => {
    if (tem === false) {
      console.warn("banco: falta a migracao 003 (turno.interrompido); rode npm run banco:migrar, senao nenhum turno e gravado");
    }
  });
}

// Cada turno faz o upsert da sessao antes de gravar, para a sessao se
// recuperar quando o banco volta. A fila serializa as escritas da mesma sessao.
const filaDoBanco = criarFilaPorChave(logDoBanco);

// Grava o turno depois de responder, sem atrasar a fala.
// `saida` e o retorno de dialogo.responder, ou null quando o turno deu erro.
function aoTerminarTurno(registro) {
  const r = registro.saida?.resultado;
  monitor.publicar({
    tipo: "turno", id_turno: registro.idTurnoApp ?? registro.crono?.idTurno ?? null,
    id_sessao: registro.idSessao, origem: registro.origem, pergunta: registro.pergunta,
    texto: r?.resposta?.texto ?? null, dominio: r?.dominio ?? null, fonte: r?.resposta?.fonte ?? null,
    confianca: r?.resposta?.confianca ?? null, alerta: r?.resposta?.alerta ?? null,
    erro: registro.erro ?? null, interrompido: registro.interrompido === true,
    telemetria: registro.crono?.resumo() ?? null, gravado: gravador.ativo,
  });
  if (!gravador.ativo) return;
  const sessao = linhaDaSessao({
    id: registro.idSessao, origem: registro.origem, commit, config,
    id_bateria: registro.idBateria ?? null, observacao: registro.observacao ?? null,
    estrategia: roteador.estrategia, llmLigado: llm !== null,
  });
  const turno = linhaDoTurno({ ...registro, commit });
  return filaDoBanco.enfileirar(registro.idSessao, async () => {
    await gravador.abrirSessao(sessao);
    await gravador.gravarTurno(turno);
  });
}

// Marcos medidos pelo celular, pela mesma fila: entram depois do turno.
function aoTelemetria(idSessao, idTurno, marcos) {
  monitor.publicar({ tipo: "telemetria", id_sessao: idSessao, id_turno: idTurno, marcos });
  if (!gravador.ativo) return;
  return filaDoBanco.enfileirar(idSessao, () => gravador.anexarTelemetria(idSessao, idTurno, marcos));
}

// Quando a conexao fecha, marca a sessao como encerrada. A memoria da
// conversa fica: o celular reconecta com o mesmo id (memoria.js limpa apos
// 30 min parada).
function aoEncerrarSessao(idSessao) {
  if (!gravador.ativo) return;
  return filaDoBanco.enfileirar(idSessao, () => gravador.encerrarSessao(idSessao));
}

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Arquivo de respostas congeladas: caminho errado derruba o servidor na
// subida, em vez de falhar no primeiro clique do console.
const congeladas = process.env.RESPOSTAS_CONGELADAS || null;
if (congeladas) {
  try {
    const conteudo = JSON.parse(await readFile(path.resolve(congeladas), "utf8"));
    if (!Array.isArray(conteudo.respostas)) throw new Error("sem a lista respostas");
  } catch (e) {
    console.error(`RESPOSTAS_CONGELADAS=${congeladas} nao serve: ${e.message}`);
    process.exit(1);
  }
}
const api = criarApi({
  raizDados: path.join(RAIZ, "dados"),
  roteador, catalogo, aparencias, orientacoes, indice, gravador, commit,
  respostasCongeladas: congeladas,
});
if (api.congelado) {
  console.log(`console: julgando as respostas congeladas de ${api.congelado.respostas}`);
  console.log(`console: julgamentos em ${api.congelado.julgamentos} (nao na loja de sempre)`);
}

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".png": "image/png",
  ".webp": "image/webp",
  ".json": "application/json; charset=utf-8",
};

async function servirArquivo(res, caminhoAbsoluto) {
  try {
    const dados = await readFile(caminhoAbsoluto);
    res.setHeader("content-type", TIPOS[path.extname(caminhoAbsoluto)] ?? "application/octet-stream");
    res.end(dados);
  } catch {
    res.statusCode = 404;
    res.setHeader("content-type", "application/json; charset=utf-8");
    res.end(JSON.stringify({ erro: "arquivo nao encontrado" }));
  }
  return true;
}

function saude() {
  return {
    // Versao do protocolo do WebSocket; o celular confere antes de conversar.
    ok: true, protocolo: 1, llm: llm ? `${llm.nome}/${llm.modelo}` : null,
    voz: voz ? voz.nome : "nenhum",
    // Com o que a resposta foi produzida, para as bancadas registrarem.
    // `busca` e a que o manual montou de fato, nao a configurada.
    limiar: config.limiarConfianca,
    busca: vetorial && roteador.obter("manual")?.hibrido ? `hibrido (${vetorial.dados.modelo})` : "lexical",
    busca_vetorial: roteador.obter("manual")?.buscaVetorial ?? null,
    trechos: indice.total_trechos, simbolos: catalogo.total,
    dominios: roteador.dominios,
  };
}

// Enderecos da rede local para mostrar ao usuario, sem adaptadores virtuais
// (WSL, Hyper-V, Docker), por onde o celular nao chega.
const ADAPTADOR_VIRTUAL = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|docker|br-|veth/i;
function enderecosDaRede() {
  return Object.entries(os.networkInterfaces())
    .filter(([nome]) => !ADAPTADOR_VIRTUAL.test(nome))
    .flatMap(([, lista]) => lista ?? [])
    .filter((i) => i.family === "IPv4" && !i.internal).map((i) => i.address);
}

// O /saude mais o que interessa a quem opera. Do token, so se ele existe.
function estadoDoServidor() {
  const mem = process.memoryUsage();
  return {
    ...saude(), commit, porta: config.porta, enderecos: enderecosDaRede(),
    token_configurado: Boolean(config.tokenApi), banco: gravador.ativo,
    prompt: process.env.PROMPT_RESPOSTA ?? "duas-frases",
    conexoes: wss.clients.size, monitores: monitores.clients.size,
    no_ar_ms: Date.now() - iniciadoEm, memoria_mb: Math.round(mem.rss / 1048576), node: process.version,
  };
}

// Sem credencial, estas paginas vao para /entrar em vez de um 401 em JSON.
const PAGINAS = new Set(["/console", "/monitor", "/conferencia"]);
const ARQUIVOS_PUBLICOS = { "/": "inicio.html", "/entrar": "entrar.html", "/farol.css": "farol.css", "/cena.js": "cena.js", "/guia": "guia.html",
  "/telas/alerta.webp": "telas/alerta.webp", "/telas/luz-do-pneu.webp": "telas/luz-do-pneu.webp",
  "/telas/pergunta-de-volta.webp": "telas/pergunta-de-volta.webp", "/telas/recusa.webp": "telas/recusa.webp" };
const limiteDeEntrada = criarLimiteDeEntrada();

function json(res, status, corpo, cabecalhos = {}) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  for (const [k, v] of Object.entries(cabecalhos)) res.setHeader(k, v);
  return res.end(JSON.stringify(corpo));
}

function lerCorpoCurto(req, limite = 4096) {
  return new Promise((resolve, reject) => {
    let corpo = "";
    req.on("data", (d) => {
      corpo += d;
      if (corpo.length > limite) { reject(new Error("corpo grande demais")); req.destroy(); }
    });
    req.on("end", () => resolve(corpo));
    req.on("error", reject);
  });
}

// POST /entrar {token}: confere o token e devolve o cookie de sessao.
async function entrar(req, res) {
  if (!origemAceita(req)) return json(res, 403, { erro: "origem recusada" });
  if (permitido(req, config.tokenApi)) return json(res, 200, { ok: true, ja_dentro: true });
  if (!config.tokenApi) {
    return json(res, 403, { erro: "Este servidor não tem API_TOKEN: ele só abre no próprio computador." });
  }
  const ip = String(req.socket?.remoteAddress ?? "");
  if (limiteDeEntrada.bloqueado(ip)) {
    return json(res, 429, { erro: "Tentativas demais. Espere 15 minutos e tente de novo." }, { "retry-after": "900" });
  }
  let token = "";
  try { token = String(JSON.parse(await lerCorpoCurto(req)).token ?? ""); } catch { /* fica vazio e recusa */ }
  if (!tokenConfere(`Bearer ${token}`, config.tokenApi)) {
    limiteDeEntrada.errou(ip);
    return json(res, 401, { erro: "Chave de acesso não confere." });
  }
  limiteDeEntrada.acertou(ip);
  return json(res, 200, { ok: true }, {
    "set-cookie": `${COOKIE_SESSAO}=${emitirSessao(config.tokenApi)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${VALIDADE_DA_SESSAO_S}`,
  });
}

const servidor = http.createServer(async (req, res) => {
  let caminho = "/";
  try { caminho = new URL(req.url, "http://local").pathname; } catch { /* a validacao abaixo responde 400 */ }

  // Paginas e arquivos publicos (acesso.js) passam antes de tudo.
  if (rotaPublica(req.method, caminho)) {
    if (caminho === "/entrar" && req.method === "POST") return entrar(req, res);
    if (caminho === "/sair") {
      if (!origemAceita(req)) return json(res, 403, { erro: "origem recusada" });
      return json(res, 200, { ok: true }, { "set-cookie": `${COOKIE_SESSAO}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0` });
    }
    return servirArquivo(res, path.join(RAIZ, "web", ARQUIVOS_PUBLICOS[caminho]));
  }
  if (!permitido(req, config.tokenApi)) {
    if (req.method === "GET" && PAGINAS.has(caminho)) {
      res.statusCode = 303;
      res.setHeader("location", `/entrar?para=${encodeURIComponent(caminho)}`);
      return res.end();
    }
    return json(res, 401, { erro: "nao autorizado" });
  }

  // Host malformado faz o URL lancar; fora do try, derrubaria o processo.
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host}`);
  } catch {
    res.statusCode = 400;
    res.setHeader("content-type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({ erro: "requisicao malformada" }));
  }

  try {
    if (await api.tratar(req, res, url)) return;
  } catch (e) {
    console.error(`api ${req.method} ${url.pathname}: ${e?.stack ?? e}`);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({ erro: "falha interna" }));
  }

  if (url.pathname === "/console") {
    return servirArquivo(res, path.join(RAIZ, "web", "console.html"));
  }
  if (url.pathname === "/conferencia") {
    return servirArquivo(res, path.join(RAIZ, "web", "conferencia.html"));
  }
  if (url.pathname === "/monitor") {
    return servirArquivo(res, path.join(RAIZ, "web", "monitor.html"));
  }
  if (url.pathname.startsWith("/dados/simbolos/")) {
    const nome = path.basename(url.pathname); // nunca monte caminho com entrada crua
    if (!/^sim-\d{2}\.png$/.test(nome)) {
      res.statusCode = 400;
      res.setHeader("content-type", "application/json; charset=utf-8");
      return res.end(JSON.stringify({ erro: "nome invalido" }));
    }
    return servirArquivo(res, path.join(RAIZ, "dados", "simbolos", nome));
  }

  res.setHeader("content-type", "application/json; charset=utf-8");

  if (url.pathname === "/saude") return res.end(JSON.stringify(saude()));

  if (url.pathname === "/perguntar") {
    const pergunta = perguntaValida(url.searchParams.get("q"));
    if (!pergunta) { res.statusCode = 400; return res.end(JSON.stringify({ erro: `falta ?q= (ate ${TETO_PERGUNTA} caracteres)` })); }
    // Sem ?sessao= valido, cada chamada e uma sessao de um turno so.
    const sessao = idDeSessao(url.searchParams.get("sessao"));
    const origem = origemHttp(url.searchParams.get("origem"));
    const crono = new Cronometro(`http-${Date.now()}`);
    crono.marcar(Marco.COMANDO_RECONHECIDO);
    let saida = null;
    let erro = null;
    let seq = null;
    try {
      saida = await dialogo.responder(sessao.id, pergunta, { idioma: "pt-BR" });
      seq = saida.seq;
      // A fonte so vale depois do texto inteiro: o dialogo a troca no fim.
      await fixarTexto(saida.resultado.resposta);
      crono.marcar(Marco.DOMINIO_RESPONDEU);
      res.end(JSON.stringify({
        ...saida.resultado,
        id_sessao: sessao.id,
        abriu_pendencia: saida.abriu_pendencia,
        fechou_pendencia: saida.fechou_pendencia,
        telemetria: crono.resumo(),
      }, null, 1));
    } catch (e) {
      erro = e.message;
      seq = e.seq ?? null; // o dialogo anexa o seq que consumiu
      res.statusCode = 500;
      res.end(JSON.stringify({ erro: e.message, id_sessao: sessao.id }));
    }
    // Sessao de um turno: a pendencia nunca sera usada, entao sai da memoria.
    if (sessao.gerado) memoria.encerrar(sessao.id);
    entregarTurno(aoTerminarTurno, {
      idSessao: sessao.id, origem, seq, pergunta,
      confianca_asr: null, idTurnoApp: null, saida, crono, erro,
      idBateria: null, observacao: null,
    });
    if (sessao.gerado) entregarTurno(aoEncerrarSessao, sessao.id);
    return;
  }

  res.statusCode = 404;
  res.end(JSON.stringify({
    erro: "rota desconhecida",
    rotas: ["/", "/entrar", "/console", "/conferencia", "/monitor", "/saude", "/perguntar?q=", "/api/gabarito", "/api/simbolos",
            "/api/julgamentos", "/api/metricas", "/api/conferencia", "/ws/dialogo", "/ws/monitor"],
  }));
});

// Dois WebSockets no mesmo servidor HTTP, escolhidos pelo caminho no upgrade.
// verifyClient recusa no handshake (401), antes de existir conexao.
const verifyClient = ({ req }) => permitido(req, config.tokenApi);

// O turno do WebSocket fica em conversa/conexao.js. O ws aceita 100 MB por
// mensagem; a maior legitima e uma pergunta dentro do JSON.
const MAIOR_MENSAGEM = 64 * 1024;
const wss = new WebSocketServer({ noServer: true, verifyClient, maxPayload: MAIOR_MENSAGEM });
wss.on("connection", criarServidorDeDialogo({
  dialogo, aoTerminarTurno, aoEncerrarSessao, aoTelemetria, voz, monitor,
  rotular: (nome) => roteador.obter(nome)?.rotulo ?? null,
}));

// Monitor: estado e eventos recentes ao abrir, depois cada evento, e o estado
// de novo a cada 5 s. So escuta.
const monitores = new WebSocketServer({ noServer: true, verifyClient, maxPayload: MAIOR_MENSAGEM });
monitores.on("connection", (ws) => {
  const mandar = (m) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); };
  mandar({ tipo: "estado", estado: estadoDoServidor(), recentes: monitor.recentes() });
  const cancelar = monitor.assinar((evento) => mandar({ tipo: "evento", evento }));
  const relogio = setInterval(() => mandar({ tipo: "estado", estado: estadoDoServidor() }), 5000);
  ws.on("close", () => { cancelar(); clearInterval(relogio); });
  ws.on("error", (e) => console.error(`monitor: erro na conexao: ${e?.message ?? e}`));
});

const PORTAS_WS = { "/ws/dialogo": wss, "/ws/monitor": monitores };
servidor.on("upgrade", (req, socket, cabeca) => {
  let caminho = null;
  try { caminho = new URL(req.url, "http://local").pathname; } catch { /* cai no 404 */ }
  const alvo = PORTAS_WS[caminho];
  if (!alvo) {
    socket.end("HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n");
    return;
  }
  alvo.handleUpgrade(req, socket, cabeca, (ws) => alvo.emit("connection", ws, req));
});

servidor.listen(config.porta, () => {
  console.log(`servidor em http://localhost:${config.porta}`);
  console.log(`  GET /            console de avaliacao`);
  console.log(`  GET /monitor     o servidor ao vivo: conexoes, quadros e turnos`);
  console.log(`  GET /saude`);
  console.log(`  GET /perguntar?q=acendeu+uma+luz+amarela+de+pneu`);
  console.log(`  WS  /ws/dialogo`);
  console.log(`  WS  /ws/monitor   eventos ao vivo para a pagina /monitor`);
  console.log(config.tokenApi
    ? `  de fora da maquina: so com Authorization: Bearer <API_TOKEN>`
    : `  sem API_TOKEN (servidor/.env): so este computador e o cabo (adb reverse) acessam`);
  for (const ip of enderecosDaRede()) console.log(`  no telefone, mesmo Wi-Fi: ${ip}:${config.porta}`);
});

// Com banco, o Ctrl+C espera as escritas pendentes e fecha o pool.
if (gravador.ativo) {
  let desligando = false;
  const desligar = async () => {
    // Segundo Ctrl+C sai na hora.
    if (desligando) process.exit(1);
    desligando = true;
    await filaDoBanco.esvaziar();
    await gravador.fechar();
    process.exit(0);
  };
  process.on("SIGINT", desligar);
  process.on("SIGTERM", desligar);
}
