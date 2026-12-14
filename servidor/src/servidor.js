// Servidor. HTTP para teste e WebSocket para o turno de dialogo do aplicativo.
//
// O WebSocket existe porque o aplicativo precisa receber a resposta em pedacos
// e comecar a falar antes de a resposta terminar. Esperar o texto completo para
// so entao sintetizar custa mais de um segundo de TTFA, e TTFA e a metrica
// principal do trabalho.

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

// Voz criada uma vez, para o processo do Piper carregar o modelo antes da
// primeira pergunta. Falha ao criar desliga a voz e o servidor segue: o
// aplicativo fala as `parcial` com o TTS dele.
// Espera o Python dizer que o modelo carregou, com teto: um Python que nao
// sobe (executavel errado, modelo corrompido) ou trava no carregamento desliga
// a voz aqui, com o motivo, e nao na primeira pergunta.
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
// O Python sai sozinho quando o stdin fecha; o kill cobre a saida normal.
if (voz) process.on("exit", () => voz.fechar());

const roteador = montarRoteador(dados, llm, vetorial);

const memoria = criarMemoriaDeSessao();
const corretor = await montarCorretorAsr(dados);
const dialogo = criarDialogo({ roteador, memoria, corretor });

// Monitor da pagina /monitor (src/monitor.js). Antes do gravador, porque o log
// do banco tambem publica nele.
const monitor = criarMonitor();
const iniciadoEm = Date.now();

// Banco opcional: sem DATABASE_URL o gravador e todo no-op e o servidor responde
// exatamente como antes. `commit` e `gravador` ficam no modulo porque a API do
// console tambem os usa (julgamentos).
const commit = versaoDoCodigo();
// Um so formato para o gravador e para a fila: operacao e sessao vem do
// contexto, porque com o banco fora cada turno gera duas ou tres linhas.
function logDoBanco(e, contexto) {
  const onde = contexto?.sessao ? ` (sessao ${contexto.sessao})` : "";
  const oque = contexto?.operacao ? `falha ao ${contexto.operacao}${onde}: ` : "";
  console.error(`banco: ${oque}${e?.message ?? e}`);
  monitor.publicar({ tipo: "banco", erro: `${oque}${e?.message ?? e}` });
}
const gravador = criarGravador({ url: process.env.DATABASE_URL, aoErrar: logDoBanco });
if (gravador.ativo) console.log(`banco: gravando conversas (commit ${commit})`);
else console.log("banco desligado: defina DATABASE_URL para gravar as conversas");
// O insert do turno leva a coluna da migracao 003; num banco sem ela cada turno
// falharia com uma linha de log cada, sem dizer a causa. Um aviso so, no
// inicio, com o comando. Nao migra sozinho: migrar e decisao de quem opera o
// banco. Banco fora (null) nao avisa, o erro de conexao ja aparece no log.
if (gravador.ativo) {
  gravador.temColuna("turno", "interrompido").then((tem) => {
    if (tem === false) {
      console.warn("banco: falta a migracao 003 (turno.interrompido); rode npm run banco:migrar, senao nenhum turno e gravado");
    }
  });
}

// O desenho inicial guardava a promessa do abrirSessao num Map e a reusava nos
// turnos seguintes. Nao serve: o gravador nunca rejeita, entao uma abertura que
// falhou com o banco fora do ar fica no Map como promessa resolvida, e todo
// turno seguinte daquela sessao morre na FK. Aqui cada turno faz o upsert da
// sessao antes de gravar: uma consulta a mais por turno, fora do caminho da
// resposta, e a sessao se recupera sozinha quando o banco volta. O upsert so
// zera encerrada_em em conflito, entao origem, id_bateria e observacao ficam os
// da primeira abertura que deu certo. A fila serializa as escritas da mesma
// sessao (motivo em fila.js) e nao guarda nada depois que elas terminam.
const filaDoBanco = criarFilaPorChave(logDoBanco);

// Ponto unico por onde cada turno respondido sai do caminho da resposta. Roda
// depois do `fim` (WS) ou do `res.end` (HTTP), para que gravar nunca atrase o
// TTFA: entregarTurno nao espera a promessa devolvida.
// registro: { idSessao, origem, seq, pergunta, confianca_asr, idTurnoApp,
//   saida, crono, erro, idBateria, observacao, idPerguntaGabarito? }
// `saida` e o retorno de dialogo.responder, ou null quando o turno deu erro.
function aoTerminarTurno(registro) {
  // O resumo do turno, igual para WS e HTTP: e daqui que o monitor desenha a
  // cascata, com os marcos do mesmo cronometro que o banco grava.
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
  // commit vai por turno: a sessao guarda o da abertura e atravessa reinicios.
  const turno = linhaDoTurno({ ...registro, commit });
  return filaDoBanco.enfileirar(registro.idSessao, async () => {
    await gravador.abrirSessao(sessao);
    await gravador.gravarTurno(turno);
  });
}

// Marcos que so o aplicativo mede, anexados ao turno ja gravado. Pela mesma
// fila do turno: telemetria que chega logo depois do `fim` entra depois do
// insert daquele turno, e nao num update que nao acha linha.
function aoTelemetria(idSessao, idTurno, marcos) {
  monitor.publicar({ tipo: "telemetria", id_sessao: idSessao, id_turno: idTurno, marcos });
  if (!gravador.ativo) return;
  return filaDoBanco.enfileirar(idSessao, () => gravador.anexarTelemetria(idSessao, idTurno, marcos));
}

// Chamado uma vez por id_sessao usado numa conexao WS, quando ela fecha. Serve
// para o gravador marcar encerrada_em; a memoria NAO e limpa aqui, porque o
// aplicativo reconecta com o mesmo id e a conversa continua (quem limpa e a
// ociosidade de 30 min em memoria.js). Um turno posterior reabre a sessao.
function aoEncerrarSessao(idSessao) {
  if (!gravador.ativo) return;
  return filaDoBanco.enfileirar(idSessao, () => gravador.encerrarSessao(idSessao));
}

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
// Arquivo congelado lido ja na subida: um caminho errado tem que derrubar o
// servidor aqui, e nao virar 500 no primeiro clique do console, nem cair em
// silencio para as respostas geradas na hora, que sao outro texto.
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

// Tipos servidos pelo console. Lista curta de proposito: o servidor existe para
// o aplicativo, e a pagina de avaliacao e um acessorio.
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
    // Versao do protocolo do WebSocket (README). O aplicativo confere antes
    // de conversar: mudanca incompativel sobe este numero.
    ok: true, protocolo: 1, llm: llm ? `${llm.nome}/${llm.modelo}` : null,
    // Provedor de voz ou "nenhum": a bancada de latencia registra com que voz mediu.
    voz: voz ? voz.nome : "nenhum",
    // Limiar e busca mudam o que chega ao LLM: a bancada grava com quais mediu.
    // A busca e a que o dominio montou, nao a configurada: com os vetores
    // fora de sincronia o manual desliga o vetorial (manual.js), e o rotulo
    // pelo objeto `vetorial` dizia "hibrido" numa rodada lexical (auditoria
    // de 05/11).
    limiar: config.limiarConfianca,
    busca: vetorial && roteador.obter("manual")?.hibrido ? `hibrido (${vetorial.dados.modelo})` : "lexical",
    // `busca` e a configurada; esta contagem diz quantas buscas vetoriais
    // cairam para a lexical (ferramentas/comum.mjs, buscaEfetiva).
    busca_vetorial: roteador.obter("manual")?.buscaVetorial ?? null,
    trechos: indice.total_trechos, simbolos: catalogo.total,
    dominios: roteador.dominios,
  };
}

// Enderecos da rede local: o monitor mostra por onde o telefone alcanca este
// computador, que e a primeira coisa que se erra ao configurar o aplicativo.
// Adaptador virtual (WSL, Hyper-V, Docker, VPN de maquina virtual) nao e por
// onde o telefone chega: no notebook do Leo eles vinham antes e confundiam.
const ADAPTADOR_VIRTUAL = /vEthernet|WSL|Hyper-V|VirtualBox|VMware|docker|br-|veth/i;
function enderecosDaRede() {
  return Object.entries(os.networkInterfaces())
    .filter(([nome]) => !ADAPTADOR_VIRTUAL.test(nome))
    .flatMap(([, lista]) => lista ?? [])
    .filter((i) => i.family === "IPv4" && !i.internal).map((i) => i.address);
}

// Estado do servidor para o monitor: o /saude mais o que so interessa a quem
// opera a maquina. Nada de segredo: do token, so se ele existe.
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

// Paginas que o navegador abre: sem credencial, vao para a entrada em vez de
// um 401 em JSON, que para quem navega parece site quebrado.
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

// POST /entrar {token}: confere o token e devolve o cookie de sessao. Do
// proprio computador nao precisa (o loopback ja passa), e sem API_TOKEN de
// fora nada entra, como em permitido.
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

  // Antes de tudo, inclusive do console: arquivo estatico tambem e resposta.
  // So a landing e a entrada abrem sem credencial (acesso.js).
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

  // Host malformado ("a b") faz o URL lancar, e lancar aqui, fora de try num
  // handler async, derrubava o processo inteiro (conferido em 29/10).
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
    // O detalhe fica no log; quem chamou recebe so que falhou.
    console.error(`api ${req.method} ${url.pathname}: ${e?.stack ?? e}`);
    res.statusCode = 500;
    res.setHeader("content-type", "application/json; charset=utf-8");
    return res.end(JSON.stringify({ erro: "falha interna" }));
  }

  // Console de avaliacao e as imagens dos simbolos.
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
    // O mesmo teto do WebSocket: pergunta vazia ou longa demais nao chega ao dialogo.
    const pergunta = perguntaValida(url.searchParams.get("q"));
    if (!pergunta) { res.statusCode = 400; return res.end(JSON.stringify({ erro: `falta ?q= (ate ${TETO_PERGUNTA} caracteres)` })); }
    // Sem ?sessao= (ou com um invalido) cada chamada e uma sessao de um turno
    // so. O console manda um id fixo por aba para testar a pergunta de volta.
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
      // Texto inteiro antes de responder e de gravar; a fonte so vale depois
      // desta linha, porque o dialogo a troca no fim do fluxo vazio.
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
    // Sessao de um turno so: a pendencia que ela abrir nunca sera tomada, e
    // ficaria no Map ate o servidor reiniciar.
    if (sessao.gerado) memoria.encerrar(sessao.id);
    entregarTurno(aoTerminarTurno, {
      idSessao: sessao.id, origem, seq, pergunta,
      confianca_asr: null, idTurnoApp: null, saida, crono, erro,
      idBateria: null, observacao: null,
    });
    // Pelo mesmo motivo do memoria.encerrar acima, a linha ja nasce encerrada;
    // a fila garante que isso chega ao banco depois do turno.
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

// Dois WebSockets no mesmo servidor HTTP: com `server` nos dois, cada um
// recusaria o caminho do outro. Os dois ficam sem servidor proprio e o upgrade
// escolhe pelo caminho. verifyClient roda dentro do handleUpgrade e recusa no
// handshake (401), antes de existir conexao e turno.
const verifyClient = ({ req }) => permitido(req, config.tokenApi);

// O turno do WebSocket mora em conversa/conexao.js (protocolo v1 no README),
// para o teste subir o mesmo codigo com um dialogo falso.
// O padrao do ws e 100 MB por mensagem; a maior legitima e uma pergunta de
// TETO_PERGUNTA caracteres dentro do envelope JSON.
const MAIOR_MENSAGEM = 64 * 1024;
const wss = new WebSocketServer({ noServer: true, verifyClient, maxPayload: MAIOR_MENSAGEM });
wss.on("connection", criarServidorDeDialogo({
  dialogo, aoTerminarTurno, aoEncerrarSessao, aoTelemetria, voz, monitor,
  // O aplicativo mostra o rotulo e nao conhece dominio: o nome legivel vem daqui.
  rotular: (nome) => roteador.obter(nome)?.rotulo ?? null,
}));

// O monitor: estado e os eventos recentes ao abrir, depois cada evento, e o
// estado de novo a cada 5 s. So escuta; quem quer perguntar abre /ws/dialogo,
// como o aplicativo, e aparece no monitor como qualquer outra conexao.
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
  // O endereco que se digita no telefone, que antes so aparecia no /monitor.
  for (const ip of enderecosDaRede()) console.log(`  no telefone, mesmo Wi-Fi: ${ip}:${config.porta}`);
});

// So com banco: sem ele Ctrl+C continua matando o processo como sempre. Com
// ele, espera as escritas pendentes (cada consulta tem teto de 5 s no pool) e
// fecha o pool. Vale para o turno que ja foi respondido; o que ainda esta no
// dominio quando o sinal chega se perde, porque so entra na fila depois do fim.
if (gravador.ativo) {
  let desligando = false;
  const desligar = async () => {
    // Segundo Ctrl+C: quem insiste quer sair agora, mesmo com escrita pendente.
    if (desligando) process.exit(1);
    desligando = true;
    await filaDoBanco.esvaziar();
    await gravador.fechar();
    process.exit(0);
  };
  process.on("SIGINT", desligar);
  process.on("SIGTERM", desligar);
}
