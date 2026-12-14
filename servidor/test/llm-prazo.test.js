// Prazo de silencio do llm.js (auditoria de 05/11): provedor travado vira
// erro com fala, e nao silencio. Fetch falso que respeita o sinal.
import test from "node:test";
import assert from "node:assert/strict";
import { config } from "../src/config.js";
import { criarLLM } from "../src/provedores/llm.js";

const MSGS = [{ role: "user", content: "x" }];
const ate = (sinal) => new Promise((_, rej) => sinal.addEventListener("abort", () => rej(Object.assign(new Error("abortado"), { name: "AbortError" }))));

async function comPrazo(fetchFalso, fn) {
  const f0 = globalThis.fetch, g0 = config.llm.groq, p0 = process.env.LLM_PRAZO_MS;
  config.llm.groq = { ...g0, chave: "chave-de-teste" };
  process.env.LLM_PRAZO_MS = "50";
  globalThis.fetch = fetchFalso;
  try { await fn(criarLLM("groq")); } finally {
    globalThis.fetch = f0; config.llm.groq = g0;
    if (p0 === undefined) delete process.env.LLM_PRAZO_MS; else process.env.LLM_PRAZO_MS = p0;
  }
}

test("provedor que nunca responde: o fluxo falha com erro de prazo", async () => {
  await comPrazo(async (url, init) => ate(init.signal), async (llm) => {
    await assert.rejects(async () => { for await (const _ of llm.responder(MSGS)) { /* nada */ } }, (e) => e.prazo === true);
  });
});

test("provedor que para no meio do fluxo: falha com prazo depois do que ja saiu", async () => {
  const enc = new TextEncoder();
  await comPrazo(async (url, init) => ({
    ok: true,
    body: new ReadableStream({
      start(c) {
        c.enqueue(enc.encode(`data: ${JSON.stringify({ choices: [{ delta: { content: "oi" } }] })}\n\n`));
        init.signal.addEventListener("abort", () => c.error(Object.assign(new Error("abortado"), { name: "AbortError" })));
      },
    }),
  }), async (llm) => {
    const saida = [];
    await assert.rejects(async () => { for await (const t of llm.responder(MSGS)) saida.push(t); }, (e) => e.prazo === true);
    assert.deepEqual(saida, ["oi"]);
  });
});

test("o cancelamento do motorista continua sendo cancelamento, nao prazo", async () => {
  await comPrazo(async (url, init) => ate(init.signal), async (llm) => {
    const ctl = new AbortController();
    setTimeout(() => ctl.abort(), 10);
    await assert.rejects(async () => { for await (const _ of llm.responder(MSGS, { sinal: ctl.signal })) { /* nada */ } }, (e) => e.prazo !== true);
  });
});
