// A bancada de latencia mede so o conjunto dev. O teste prende a recusa da
// reserva pela mensagem propria: sem a checagem, "reserva" cairia no erro de
// argumento desconhecido (tambem exit 1), e so a mensagem distingue os dois.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { mkdtempSync, rmSync, readdirSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const ferramenta = fileURLToPath(new URL("../ferramentas/medir-latencia.mjs", import.meta.url));

test("o argumento reserva e recusado com exit 1 e a mensagem da reserva", () => {
  for (const arg of ["reserva", "RESERVA"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /reserva fica intocada/);
  }
});

test("reserva junto de outras opcoes tambem e recusada", () => {
  const r = spawnSync(process.execPath, [ferramenta, "--voz", "reserva"], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /reserva fica intocada/);
});

// Pausa negativa ou nao numerica sairia como sleep de 0 ms em silencio, e a
// rodada na nuvem bateria no limite de tokens por minuto sem ninguem saber.
test("--pausa-ms invalido e recusado antes de procurar o servidor", () => {
  for (const v of ["-1", "abc"]) {
    const r = spawnSync(process.execPath, [ferramenta, "--pausa-ms", v], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1);
    assert.match(r.stderr, new RegExp(`--pausa-ms invalido: ${v}`));
  }
});

// Servidor minimo: responde /saude e fecha o socket na primeira pergunta. Com
// --max 1 a queda acontece na ULTIMA pergunta, o caso em que a rodada acabava
// em exit 0 sem avisar que a conexao tinha caido.
test("conexao que cai na ultima pergunta sai com exit 1 e avisa", async () => {
  const http = await import("node:http");
  const { WebSocketServer } = await import("ws");
  const { spawn } = await import("node:child_process");
  const srv = http.createServer((req, res) => {
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ ok: true, llm: null, voz: "nenhum" }));
  });
  const wss = new WebSocketServer({ server: srv, path: "/ws/dialogo" });
  wss.on("connection", (s) => s.on("message", () => s.terminate()));
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const porta = srv.address().port;
  // Saida numa pasta temporaria: o teste nao pode deixar CSV de mentira na pasta
  // das medidas reais (dados/latencia), onde nao se distingue de rodada de verdade.
  const real = fileURLToPath(new URL("../dados/latencia/", import.meta.url));
  const antes = existsSync(real) ? readdirSync(real).sort() : [];
  const saida = mkdtempSync(path.join(tmpdir(), "latencia-"));
  try {
    const r = await new Promise((ok) => {
      const f = spawn(process.execPath, [ferramenta, "--max", "1", "--saida", saida], { env: { ...process.env, PORTA: String(porta) } });
      let err = "";
      f.stderr.on("data", (d) => { err += d; });
      f.on("close", (status) => ok({ status, err }));
    });
    assert.equal(r.status, 1);
    assert.match(r.err, /rodada interrompida/);
    assert.equal(readdirSync(saida).filter((n) => /^latencia-.*\.csv$/.test(n)).length, 1);
    assert.deepEqual(existsSync(real) ? readdirSync(real).sort() : [], antes);
  } finally {
    rmSync(saida, { recursive: true, force: true });
    wss.close();
    srv.close();
  }
});
