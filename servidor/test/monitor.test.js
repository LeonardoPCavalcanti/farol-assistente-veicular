// Monitor (src/monitor.js): a fila de eventos, o resumo do audio e os quadros
// que uma conexao de verdade publica, com um dialogo falso e sem dados.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import WebSocket, { WebSocketServer } from "ws";
import { criarMonitor, resumirMensagem, MONITOR_NULO } from "../src/monitor.js";
import { criarServidorDeDialogo } from "../src/conversa/conexao.js";

test("monitor: numera, guarda so os ultimos e entrega na ordem", () => {
  const m = criarMonitor({ limite: 3, agora: () => 1000 });
  const vistos = [];
  const cancelar = m.assinar((e) => vistos.push(e.n));
  for (let i = 0; i < 5; i++) m.publicar({ tipo: "x", i });
  assert.deepEqual(m.recentes().map((e) => e.i), [2, 3, 4]);
  assert.deepEqual(vistos, [1, 2, 3, 4, 5]);
  assert.equal(m.recentes()[0].em, 1000);
  cancelar();
  m.publicar({ tipo: "x" });
  assert.equal(vistos.length, 5, "assinatura cancelada ainda recebe");
  assert.equal(m.assinantes, 0);
});

test("monitor: assinante que lanca nao impede os outros nem quem publica", () => {
  const logs = [];
  const m = criarMonitor({ log: (s) => logs.push(s) });
  const vistos = [];
  m.assinar(() => { throw new Error("pagina quebrou"); });
  m.assinar((e) => vistos.push(e.tipo));
  assert.doesNotThrow(() => m.publicar({ tipo: "turno" }));
  assert.deepEqual(vistos, ["turno"]);
  assert.match(logs[0], /pagina quebrou/);
});

test("monitor: audio vira tamanho, o resto da mensagem fica igual", () => {
  const dados = Buffer.alloc(3000).toString("base64");
  const r = resumirMensagem({ tipo: "audio", id_turno: "t", seq: 1, dados });
  assert.deepEqual(r, { tipo: "audio", id_turno: "t", seq: 1, dados_bytes: 3000 });
  assert.equal(resumirMensagem(null), null);
  assert.equal(MONITOR_NULO.publicar({}), null);
});

test("conexao publica a abertura, cada quadro nos dois sentidos e o fechamento", async () => {
  const monitor = criarMonitor();
  const dialogo = {
    async responder() {
      return {
        seq: 1, resultado: {
          dominio: "manual",
          resposta: { texto: "", fonte: "manual, pagina 1", confianca: 0.8, suportada: true,
            fluxo: (async function* () { yield "Uma frase so."; })() },
        },
      };
    },
  };
  const servidor = http.createServer();
  const wss = new WebSocketServer({ server: servidor });
  wss.on("connection", criarServidorDeDialogo({
    dialogo, aoTerminarTurno: () => {}, aoEncerrarSessao: () => {}, log: () => {}, monitor,
  }));
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  const ws = new WebSocket(`ws://127.0.0.1:${servidor.address().port}`);
  const recebidas = [];
  ws.on("message", (b) => recebidas.push(JSON.parse(b.toString())));
  await new Promise((ok) => ws.once("open", ok));
  ws.send(JSON.stringify({ tipo: "pergunta", texto: "oi", id_turno: "T1", id_sessao: "s-mon" }));
  ws.send("isto nao e json");
  await new Promise((ok) => { const t = setInterval(() => { if (recebidas.some((m) => m.tipo === "fim")) { clearInterval(t); ok(); } }, 5); });
  ws.close();
  await new Promise((ok) => { const t = setInterval(() => { if (monitor.recentes().some((e) => e.tipo === "conexao" && !e.aberta)) { clearInterval(t); ok(); } }, 5); });
  await new Promise((ok) => servidor.close(ok));

  const ev = monitor.recentes();
  assert.equal(ev[0].tipo, "conexao");
  assert.equal(ev[0].aberta, true);
  assert.equal(ev[0].endereco, "127.0.0.1");
  const conexao = ev[0].conexao;
  assert.ok(ev.every((e) => e.conexao === conexao), "evento sem a conexao certa");
  const entrada = ev.filter((e) => e.sentido === "entrada");
  assert.equal(entrada[0].mensagem.texto, "oi");
  assert.ok(entrada.some((e) => e.invalido && e.bruto === "isto nao e json"));
  // Tudo que o cliente recebeu aparece no monitor como saida, na mesma ordem.
  const saida = ev.filter((e) => e.sentido === "saida").map((e) => e.mensagem.tipo);
  assert.deepEqual(saida, recebidas.map((m) => m.tipo));
  assert.ok(saida.includes("parcial") && saida.includes("resposta"));
  assert.equal(ev.at(-1).aberta, false);
});

// A pagina /monitor e servidor mudam em arquivos diferentes e nada no
// navegador avisa quando um lado esquece o outro: evento sem tratamento some
// da tela, e origem fora da lista entra no banco como "aplicativo".
test("pagina /monitor: assina o monitor, pergunta como monitor e trata todo evento publicado", async () => {
  const { readFile, readdir } = await import("node:fs/promises");
  const { origemWs } = await import("../src/conversa/entrada.js");
  const raiz = new URL("../", import.meta.url);
  const pagina = await readFile(new URL("web/monitor.html", raiz), "utf8");
  assert.match(pagina, /\/ws\/monitor`/);
  assert.match(pagina, /\/ws\/dialogo`/);
  assert.match(pagina, /origem: "monitor"/);
  assert.equal(origemWs("monitor"), "monitor");

  const tipos = new Set();
  const arquivos = ["src/servidor.js", ...(await readdir(new URL("src/conversa/", raiz))).map((a) => `src/conversa/${a}`)];
  for (const a of arquivos) {
    const fonte = await readFile(new URL(a, raiz), "utf8");
    for (const m of fonte.matchAll(/publicar\(\{\s*tipo: "(\w+)"/g)) tipos.add(m[1]);
  }
  assert.ok(tipos.size >= 4, `achou so ${[...tipos]}`);
  // So vale dentro de processar(): e ela que poe o evento no estado da tela.
  const processar = pagina.slice(pagina.indexOf("function processar(e)"), pagina.indexOf("function guardarQuadro"));
  assert.ok(processar.length > 100, "processar() nao achada na pagina");
  for (const t of tipos) assert.match(processar, new RegExp(`e\\.tipo === "${t}"`), `a pagina nao trata o evento ${t}`);
});
