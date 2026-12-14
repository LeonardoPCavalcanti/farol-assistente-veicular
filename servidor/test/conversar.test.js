// O terminal de conversa nunca imprime traco no lugar de um tempo: diz por que
// falta ("sem llm", "sem voz", "nao medido"), como a bancada de latencia.
import { test } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import { motivoDaFalta } from "../src/telemetria/estatistica.js";

const ferramenta = fileURLToPath(new URL("../ferramentas/conversar.mjs", import.meta.url));

test("motivoDaFalta: sem llm, sem voz, nao medido", () => {
  assert.equal(motivoDaFalta("ttft_ms", { llm: false, voz: true }), "sem llm");
  assert.equal(motivoDaFalta("ttft_ms", { llm: true, voz: true }), "nao medido");
  assert.equal(motivoDaFalta("ttfa_artigo_ms", { llm: true, voz: false }), "sem voz");
  assert.equal(motivoDaFalta("ttfa_artigo_ms", { llm: true, voz: true }), "nao medido");
  assert.equal(motivoDaFalta("primeira_frase_ms", { llm: false, voz: false }), "nao medido");
});

// Servidor minimo: /saude sem llm e sem voz, e um fim sem nenhum tempo.
test("fim sem tempos: o terminal diz o motivo, nunca traco", async () => {
  const srv = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ ok: true, llm: null, voz: "nenhum" }));
  });
  const wss = new WebSocketServer({ server: srv, path: "/ws/dialogo" });
  wss.on("connection", (s) => s.on("message", (b) => {
    const m = JSON.parse(b.toString());
    s.send(JSON.stringify({ tipo: "resposta", id_turno: m.id_turno, texto: "Oi.", fonte: null, dominio: null, confianca: null }));
    s.send(JSON.stringify({ tipo: "fim", id_turno: m.id_turno, interrompido: false, telemetria: { marcos: {} } }));
  }));
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const porta = srv.address().port;
  try {
    const saida = await new Promise((ok) => {
      const f = spawn(process.execPath, [ferramenta, "--url", `ws://127.0.0.1:${porta}/ws/dialogo`]);
      let out = "";
      f.stdout.on("data", (d) => { out += d; });
      f.on("close", () => ok(out));
      f.stdin.end("oi\n");
    });
    const fim = saida.split("\n").find((l) => l.includes("fim"));
    assert.ok(fim, saida);
    assert.doesNotMatch(saida, /(^|\s)-(\s|$)/m, saida);
    assert.match(fim, /ttft sem llm/);
    assert.match(fim, /primeira frase nao medido/);
    assert.match(fim, /ttfa artigo sem voz/);
    assert.match(fim, /fim nao medido/);
  } finally {
    wss.close();
    srv.close();
  }
});
