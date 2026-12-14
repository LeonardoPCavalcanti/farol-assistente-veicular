// Corpo e erros do llm.js com fetch falso: nenhuma chamada de rede real.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.js";
import { criarLLM } from "../src/provedores/llm.js";

const MSGS = [{ role: "user", content: "x" }];

function sse(linhas) {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(c) { c.enqueue(enc.encode(linhas.map((l) => `data: ${l}\n\n`).join(""))); c.close(); },
  });
}
function fetchFalso(linhas = [JSON.stringify({ choices: [{ delta: { content: "oi" } }] }), "[DONE]"]) {
  const corpos = [];
  const f = async (url, init) => { corpos.push(JSON.parse(init.body)); return { ok: true, body: sse(linhas) }; };
  f.corpos = corpos;
  return f;
}
async function drenar(it) { const saida = []; for await (const t of it) saida.push(t); return saida; }

// A config e um objeto unico: o teste troca o trecho do groq e restaura no fim,
// para nao depender de haver (ou nao) uma chave no ambiente de quem roda.
async function comGroq(groq, fn) {
  const fetchOriginal = globalThis.fetch;
  const groqOriginal = config.llm.groq;
  config.llm.groq = { ...groqOriginal, chave: "chave-de-teste", ...groq };
  try { await fn(); } finally { globalThis.fetch = fetchOriginal; config.llm.groq = groqOriginal; }
}

test("llm: a config do groq tem gpt-oss-20b e raciocinio low por padrao", () => {
  // Processo filho sem as variaveis: comparar com process.env.X ?? padrao passa
  // sempre que o ambiente exporta GROQ_MODELO, e nao prova o padrao.
  const env = { ...process.env };
  delete env.GROQ_MODELO;
  delete env.GROQ_RACIOCINIO;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e",
    "import { config } from './src/config.js'; console.log(JSON.stringify([config.llm.groq.modelo, config.llm.groq.raciocinio]));",
  ], { encoding: "utf8", env, cwd: fileURLToPath(new URL("..", import.meta.url)), timeout: 20000 });
  assert.equal(r.status, 0, r.stderr);
  assert.deepEqual(JSON.parse(r.stdout), ["openai/gpt-oss-20b", "low"]);
});

test("llm: groq leva model e reasoning_effort da config no corpo", async () => {
  const f = fetchFalso();
  await comGroq({ modelo: "openai/gpt-oss-20b", raciocinio: "low" }, async () => {
    globalThis.fetch = f;
    const llm = criarLLM("groq");
    assert.equal(llm.raciocinio, "low");
    await drenar(llm.responder(MSGS, { maxTokens: 8 }));
    assert.equal(f.corpos[0].model, "openai/gpt-oss-20b");
    assert.equal(f.corpos[0].reasoning_effort, "low");
  });
});

test("llm: modelo sobrescrito sem raciocinio nao leva reasoning_effort", async () => {
  const f = fetchFalso();
  await comGroq({ modelo: "openai/gpt-oss-20b", raciocinio: "low" }, async () => {
    globalThis.fetch = f;
    const llm = criarLLM("groq", { modelo: "allam-2-7b" });
    assert.equal(llm.raciocinio, null);
    await drenar(llm.responder(MSGS, { maxTokens: 8 }));
    assert.equal(f.corpos[0].model, "allam-2-7b");
    assert.equal("reasoning_effort" in f.corpos[0], false);
  });
});

test("llm: modelo e raciocinio na instancia levam os dois", async () => {
  const f = fetchFalso();
  await comGroq({ modelo: "openai/gpt-oss-20b", raciocinio: "low" }, async () => {
    globalThis.fetch = f;
    const llm = criarLLM("groq", { modelo: "qwen/qwen3-32b", raciocinio: "none" });
    assert.equal(llm.raciocinio, "none");
    await drenar(llm.responder(MSGS, { maxTokens: 8 }));
    assert.equal(f.corpos[0].model, "qwen/qwen3-32b");
    assert.equal(f.corpos[0].reasoning_effort, "none");
  });
});

test("llm: GROQ_RACIOCINIO vazio desliga o campo", async () => {
  const f = fetchFalso();
  await comGroq({ raciocinio: "" }, async () => {
    globalThis.fetch = f;
    const llm = criarLLM("groq");
    assert.equal(llm.raciocinio, null);
    await drenar(llm.responder(MSGS, { maxTokens: 8 }));
    assert.equal("reasoning_effort" in f.corpos[0], false);
  });
});

test("llm: o corpo do local e identico ao de sempre e nao expoe raciocinio", async () => {
  const original = globalThis.fetch;
  const f = fetchFalso();
  globalThis.fetch = f;
  try {
    const llm = criarLLM("local");
    assert.equal(llm.raciocinio, null);
    await drenar(llm.responder(MSGS, { maxTokens: 8 }));
    assert.deepEqual(Object.keys(f.corpos[0]), ["model", "messages", "temperature", "max_tokens", "stream"]);
  } finally { globalThis.fetch = original; }
});

test("llm: aoRaciocinio recebe o pensamento e o texto devolvido e so o content", async () => {
  const f = fetchFalso([
    JSON.stringify({ choices: [{ delta: { reasoning: "pensando " } }] }),
    JSON.stringify({ choices: [{ delta: { reasoning: "mais", channel: "analysis" } }] }),
    JSON.stringify({ choices: [{ delta: { reasoning: "" } }] }),
    JSON.stringify({ choices: [{ delta: { content: "ola" } }] }),
    "[DONE]",
  ]);
  await comGroq({}, async () => {
    globalThis.fetch = f;
    const pensado = [];
    const texto = await drenar(criarLLM("groq").responder(MSGS, { aoRaciocinio: (t) => pensado.push(t) }));
    assert.deepEqual(texto, ["ola"]);
    assert.deepEqual(pensado, ["pensando ", "mais"]);
  });
});

test("llm: erro de aoRaciocinio nao e engolido como keepalive", async () => {
  const f = fetchFalso([JSON.stringify({ choices: [{ delta: { reasoning: "a" } }] }), "[DONE]"]);
  await comGroq({}, async () => {
    globalThis.fetch = f;
    await assert.rejects(
      drenar(criarLLM("groq").responder(MSGS, { aoRaciocinio: () => { throw new Error("falha do callback"); } })),
      /falha do callback/,
    );
  });
});

function fetchComErro(status, cabecalhos) {
  return async () => ({ ok: false, status, headers: new Headers(cabecalhos), text: async () => "corpo do erro" });
}

test("llm: erro 429 traz status e esperarMs vindos do retry-after", async () => {
  await comGroq({}, async () => {
    globalThis.fetch = fetchComErro(429, { "retry-after": "7" });
    await assert.rejects(drenar(criarLLM("groq").responder(MSGS)), (e) => {
      assert.equal(e.message, "groq 429: corpo do erro");
      assert.equal(e.status, 429);
      assert.equal(e.esperarMs, 7000);
      return true;
    });
  });
});

test("llm: erro sem retry-after (ou invalido) tem esperarMs null", async () => {
  await comGroq({}, async () => {
    for (const cab of [{}, { "retry-after": "logo" }, { "retry-after": "-3" }]) {
      globalThis.fetch = fetchComErro(500, cab);
      await assert.rejects(drenar(criarLLM("groq").responder(MSGS)), (e) => {
        assert.equal(e.status, 500);
        assert.equal(e.esperarMs, null);
        return true;
      });
    }
  });
});

// completar: a resposta inteira de uma vez, para os juizes, que precisam do
// JSON completo e nao de fala em pedacos.
function fetchCompleto(resposta) {
  const corpos = [];
  const f = async (url, init) => {
    corpos.push(JSON.parse(init.body));
    return { ok: true, json: async () => resposta };
  };
  f.corpos = corpos;
  return f;
}

test("llm: completar pede sem stream, com response_format quando json, e devolve o texto e o uso", async () => {
  const f = fetchCompleto({
    choices: [{ message: { content: "{\"classe\":\"incorreta\"}", reasoning: "pensei" } }],
    usage: { prompt_tokens: 10, completion_tokens: 3 },
  });
  await comGroq({}, async () => {
    globalThis.fetch = f;
    const llm = criarLLM("groq", { modelo: "qwen/qwen3.8-27b", raciocinio: "none" });
    const r = await llm.completar(MSGS, { maxTokens: 50, temperatura: 0, json: true });
    assert.equal(r.texto, "{\"classe\":\"incorreta\"}");
    assert.deepEqual(r.uso, { prompt_tokens: 10, completion_tokens: 3 });
    const c = f.corpos[0];
    assert.equal(c.stream, false);
    assert.deepEqual(c.response_format, { type: "json_object" });
    assert.equal(c.reasoning_effort, "none");
    assert.equal(c.max_tokens, 50);
    assert.equal(c.temperature, 0);
    assert.equal(c.model, "qwen/qwen3.8-27b");
  });
});

test("llm: completar devolve o finish_reason em fim, para o juiz saber que a saida foi cortada", async () => {
  const f = fetchCompleto({ choices: [{ message: { content: "{\"cla" }, finish_reason: "length" }] });
  await comGroq({}, async () => {
    globalThis.fetch = f;
    const r = await criarLLM("groq").completar(MSGS);
    assert.equal(r.fim, "length");
  });
});

test("llm: completar sem json nao manda response_format, e conteudo ausente vira texto vazio", async () => {
  const f = fetchCompleto({ choices: [{ message: {} }] });
  await comGroq({}, async () => {
    globalThis.fetch = f;
    const r = await criarLLM("groq").completar(MSGS);
    assert.equal(r.texto, "");
    assert.equal(r.uso, null);
    assert.equal("response_format" in f.corpos[0], false);
  });
});

test("llm: completar com 429 traz status e esperarMs, como responder", async () => {
  await comGroq({}, async () => {
    globalThis.fetch = fetchComErro(429, { "retry-after": "3" });
    await assert.rejects(criarLLM("groq").completar(MSGS), (e) => {
      assert.equal(e.status, 429);
      assert.equal(e.esperarMs, 3000);
      return true;
    });
  });
});

test("llm: sem LLM_PROVEDOR no ambiente o provedor padrao e nenhum, e nenhum e aceito pela config", () => {
  // Processo filho sem a variavel, pelo mesmo motivo do teste do groq acima.
  const env = { ...process.env };
  delete env.LLM_PROVEDOR;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e",
    "import { config } from './src/config.js'; console.log(JSON.stringify(config.llm.provedor));",
  ], { encoding: "utf8", env, cwd: fileURLToPath(new URL("..", import.meta.url)), timeout: 20000 });
  assert.equal(r.status, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout), "nenhum");
});

test("llm: criarLLM('nenhum') continua lancando, quem pede LLM e recebe nenhum precisa saber", () => {
  assert.throws(() => criarLLM("nenhum"), /desconhecido/);
});
