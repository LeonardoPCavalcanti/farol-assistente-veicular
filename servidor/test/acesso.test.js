// Quem pode falar com o servidor (src/acesso.js), com requisicoes falsas: so
// importam o endereco de quem conecta e tres cabecalhos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { permitido, tokenConfere, ehLoopback, emitirSessao, sessaoConfere, rotaPublica, criarLimiteDeEntrada, VALIDADE_DA_SESSAO_S } from "../src/acesso.js";

const TOKEN = "segredo-de-teste";
const req = (remoteAddress, headers = {}) => ({ socket: { remoteAddress }, headers: { host: "localhost:8787", ...headers } });

test("o proprio computador passa sem token, por IPv4, IPv6 e IPv4 mapeado", () => {
  for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) {
    assert.equal(ehLoopback(ip), true, ip);
    assert.equal(permitido(req(ip), null), true, ip);
  }
});

test("de fora sem token configurado nada passa, nem com cabecalho", () => {
  const fora = { host: "192.168.0.10:8787" };
  assert.equal(permitido(req("192.168.0.20", fora), null), false);
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: "Bearer " }), null), false);
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: "Bearer null" }), null), false);
});

test("de fora passa so com o token certo no Bearer", () => {
  const fora = { host: "192.168.0.10:8787" };
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: `Bearer ${TOKEN}` }), TOKEN), true);
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: `bearer  ${TOKEN} ` }), TOKEN), true);
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: "Bearer outro" }), TOKEN), false);
  assert.equal(permitido(req("192.168.0.20", { ...fora, authorization: TOKEN }), TOKEN), false);
  assert.equal(permitido(req("192.168.0.20", fora), TOKEN), false);
  // O esquema e Bearer no comeco, nao em qualquer lugar do cabecalho.
  assert.equal(tokenConfere(`Basic Bearer ${TOKEN}`, TOKEN), false);
  // Prefixo do token nao e o token.
  assert.equal(tokenConfere(`Bearer ${TOKEN.slice(0, -1)}`, TOKEN), false);
});

test("loopback com Host de fora e DNS rebinding: precisa de token", () => {
  const r = req("127.0.0.1", { host: "atacante.example:8787" });
  assert.equal(permitido(r, null), false);
  assert.equal(permitido({ ...r, headers: { ...r.headers, authorization: `Bearer ${TOKEN}` } }, TOKEN), true);
});

test("pagina de outra origem no navegador e recusada, mesmo pelo loopback e com token", () => {
  assert.equal(permitido(req("127.0.0.1", { origin: "https://atacante.example" }), null), false);
  assert.equal(permitido(req("127.0.0.1", { origin: "null" }), null), false);
  assert.equal(permitido(req("192.168.0.20", {
    host: "192.168.0.10:8787", origin: "https://atacante.example", authorization: `Bearer ${TOKEN}`,
  }), TOKEN), false);
});

test("o console, que manda Origin igual ao proprio servidor, passa", () => {
  assert.equal(permitido(req("127.0.0.1", { origin: "http://localhost:8787" }), null), true);
  assert.equal(permitido(req("::1", { host: "[::1]:8787", origin: "http://[::1]:8787" }), null), true);
});

// servidor.js sobe com dados e LLM de verdade, pesado demais para o teste; a
// fiacao se confere na fonte: a regra antes de qualquer rota e no handshake.
test("servidor.js passa toda requisicao HTTP e todo handshake pela regra", async () => {
  const { readFile } = await import("node:fs/promises");
  const { fileURLToPath } = await import("node:url");
  const fonte = await readFile(fileURLToPath(new URL("../src/servidor.js", import.meta.url)), "utf8");
  const regra = fonte.indexOf("if (!permitido(req, config.tokenApi))");
  assert.ok(regra > 0, "falta a regra no handler HTTP");
  assert.ok(regra < fonte.indexOf("api.tratar(req, res, url)"), "a regra precisa vir antes da API");
  // Antes da regra, so a rota publica serve arquivo, e so a landing e a entrada.
  const publica = fonte.indexOf("if (rotaPublica(req.method, caminho))");
  assert.ok(publica > 0 && publica < regra, "a rota publica precisa vir antes da regra, e so ela");
  const antes = [...fonte.slice(fonte.indexOf("const servidor = http.createServer"), regra).matchAll(/servirArquivo\(res, ([^;]+)\);/g)].map((m) => m[1]);
  assert.deepEqual(antes, ['path.join(RAIZ, "web", ARQUIVOS_PUBLICOS[caminho])'], "arquivo servido antes da regra");
  const publicos = /const ARQUIVOS_PUBLICOS = (\{[^}]+\});/.exec(fonte);
  assert.ok(publicos, "falta a lista de arquivos publicos");
  assert.deepEqual(Object.keys(JSON.parse(publicos[1])).sort(), ["/", "/cena.js", "/entrar", "/farol.css", "/guia", "/telas/alerta.webp", "/telas/luz-do-pneu.webp", "/telas/pergunta-de-volta.webp", "/telas/recusa.webp"], "arquivo publico a mais");
  assert.ok(regra < fonte.indexOf('servirArquivo(res, path.join(RAIZ, "web", "console.html"))'), "a regra precisa vir antes do console");
  assert.match(fonte, /const verifyClient = \(\{ req \}\) => permitido\(req, config\.tokenApi\);/);
  // Os dois WebSockets, o do dialogo e o do monitor, recusam no handshake.
  // E os dois com teto de mensagem: o padrao do ws aceita 100 MB.
  assert.equal((fonte.match(/new WebSocketServer\(\{ noServer: true, verifyClient, maxPayload: MAIOR_MENSAGEM \}\)/g) ?? []).length, 2);
  assert.equal((fonte.match(/new WebSocketServer\(/g) ?? []).length, 2, "WebSocketServer sem a regra");
  // Host malformado derrubava o processo: o URL so se monta dentro de try.
  assert.match(fonte, /try \{\s*url = new URL\(req\.url,/);
  // Todo new URL(req.url) da fonte, inclusive o do upgrade do WebSocket, logo
  // depois de um `try {`.
  const usos = [...fonte.matchAll(/new URL\(req\.url/g)].map((m) => m.index);
  assert.ok(usos.length >= 2);
  for (const i of usos) assert.match(fonte.slice(i - 30, i), /try \{\s*\S*\s*=?\s*$/, `new URL(req.url) fora de try na posicao ${i}`);
});

// Sessao do navegador (05/11): o cookie da /entrar vale como o Bearer.
const fora = { host: "192.168.0.10:8787" };
const AGORA = 1_800_000_000_000;

test("de fora, o cookie de sessao emitido para o token passa; sem ele, nao", () => {
  const cookie = `outro=1; farol_sessao=${emitirSessao(TOKEN, AGORA)}`;
  assert.equal(permitido(req("192.168.0.20", { ...fora, cookie }), TOKEN, AGORA), true);
  assert.equal(permitido(req("192.168.0.20", { ...fora, cookie: "outro=1" }), TOKEN, AGORA), false);
});

test("a sessao nao vale com outro token, vencida, adulterada ou sem token no servidor", () => {
  const valor = emitirSessao(TOKEN, AGORA);
  const c = (v) => `farol_sessao=${v}`;
  assert.equal(sessaoConfere(c(valor), TOKEN, AGORA), true);
  assert.equal(sessaoConfere(c(valor), "outro-token", AGORA), false);
  assert.equal(sessaoConfere(c(valor), TOKEN, AGORA + VALIDADE_DA_SESSAO_S * 1000 + 1), false);
  const [validade, assinatura] = valor.split(".");
  assert.equal(sessaoConfere(c(`${Number(validade) + 3600}.${assinatura}`), TOKEN, AGORA), false);
  assert.equal(sessaoConfere(c(valor), null, AGORA), false);
  assert.equal(sessaoConfere(c(TOKEN), TOKEN, AGORA), false);
});

test("com cookie valido, origem de outro site continua recusada", () => {
  const cookie = `farol_sessao=${emitirSessao(TOKEN, AGORA)}`;
  assert.equal(permitido(req("192.168.0.20", { ...fora, cookie, origin: "https://mal.example" }), TOKEN, AGORA), false);
});

test("so a landing e a entrada sao publicas", () => {
  assert.equal(rotaPublica("GET", "/"), true);
  assert.equal(rotaPublica("GET", "/entrar"), true);
  assert.equal(rotaPublica("POST", "/entrar"), true);
  assert.equal(rotaPublica("POST", "/sair"), true);
  assert.equal(rotaPublica("GET", "/farol.css"), true);
  assert.equal(rotaPublica("GET", "/cena.js"), true);
  // 14/12: o guia da API e as telas do app nao mostram nada do servidor.
  assert.equal(rotaPublica("GET", "/guia"), true);
  assert.equal(rotaPublica("GET", "/telas/recusa.webp"), true);
  for (const [m, c] of [["POST", "/"], ["GET", "/console"], ["GET", "/monitor"], ["GET", "/saude"], ["GET", "/sair"],
    ["POST", "/api/julgamentos"], ["GET", "/entrar/x"], ["POST", "/farol.css"], ["GET", "/farol.js"], ["POST", "/cena.js"], ["GET", "/cena.js/x"], ["POST", "/guia"], ["GET", "/telas/outra.webp"], ["GET", "/telas/../.env"]]) assert.equal(rotaPublica(m, c), false, `${m} ${c}`);
});

test("o limite de entrada bloqueia depois de 8 erros e solta quando a janela passa", () => {
  const l = criarLimiteDeEntrada({ maximo: 8, janelaMs: 1000 });
  for (let i = 0; i < 7; i++) l.errou("a", i);
  assert.equal(l.bloqueado("a", 10), false);
  l.errou("a", 10);
  assert.equal(l.bloqueado("a", 11), true);
  assert.equal(l.bloqueado("b", 11), false);
  assert.equal(l.bloqueado("a", 1011), false);
  l.errou("a", 1012); l.acertou("a");
  assert.equal(l.bloqueado("a", 1013), false);
});
