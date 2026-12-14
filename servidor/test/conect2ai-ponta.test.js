// P5 do plano do segundo dominio (31/10): um turno de ponta a ponta pelo
// WebSocket /ws/dialogo, com a mensagem `pergunta` exatamente como o
// aplicativo monta (Protocolo.kt, protocolo v1), responde do dominio
// conect2ai. Servidor de verdade em processo filho, sem LLM, voz nem banco.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";

const cwd = fileURLToPath(new URL("..", import.meta.url));

const portaLivre = () => new Promise((ok, falha) => {
  const s = net.createServer();
  s.once("error", falha);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => ok(port)); });
});

let filho, porta, saida = "";
before(async () => {
  porta = await portaLivre();
  const env = { ...process.env, PORTA: String(porta), VOZ_PROVEDOR: "nenhum", EMB_PROVEDOR: "nenhum", LLM_PROVEDOR: "nenhum" };
  for (const k of ["DATABASE_URL", "GROQ_API_KEY", "OPENAI_API_KEY"]) delete env[k];
  filho = spawn(process.execPath, ["src/servidor.js"], { cwd, env });
  filho.stdout.on("data", (b) => { saida += b; });
  filho.stderr.on("data", (b) => { saida += b; });
  const fim = Date.now() + 20000;
  while (Date.now() < fim) {
    try { if ((await fetch(`http://127.0.0.1:${porta}/saude`, { signal: AbortSignal.timeout(2000) })).ok) return; } catch { /* subindo */ }
    await new Promise((ok) => setTimeout(ok, 150));
  }
  throw new Error(`servidor nao subiu: ${saida}`);
});
after(() => filho?.kill());

test("turno pelo websocket, mensagem do aplicativo, responde do dominio de telemetria", async () => {
  const ws = new WebSocket(`ws://127.0.0.1:${porta}/ws/dialogo`);
  const recebidas = [];
  const fim = new Promise((ok, falha) => {
    const teto = setTimeout(() => ok("teto"), 8000);
    ws.on("message", (b) => {
      const m = JSON.parse(String(b));
      recebidas.push(m);
      if (m.tipo === "fim") { clearTimeout(teto); ok("fim"); }
    });
    ws.on("error", falha);
  });
  await new Promise((ok) => ws.once("open", ok));
  // Os campos e a ordem de Protocolo.pergunta(), com voz desligada.
  ws.send(JSON.stringify({
    tipo: "pergunta", texto: "me da o resumo da ultima viagem", id_turno: "t-c1",
    origem: "digitado", idioma: "pt-BR", voz: false,
  }));
  const como = await fim;
  ws.close();
  assert.equal(como, "fim", `sem fim do turno: ${JSON.stringify(recebidas)}`);
  const resposta = recebidas.find((m) => m.tipo === "resposta");
  assert.ok(resposta, JSON.stringify(recebidas));
  assert.equal(resposta.dominio, "conect2ai");
  assert.equal(resposta.rotulo, "Sua viagem");
  assert.match(resposta.texto, /Na sua última viagem você percorreu 5,6 quilômetros/);
});
