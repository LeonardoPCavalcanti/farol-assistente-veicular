// Testes da ferramenta `npm run contexto`: a CLI recusa o que deve, a logica de
// medir/resumir roda com um LLM falso, e o llm.js nao muda o corpo da requisicao
// de quem nao pede uso de tokens.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  mulberry32, embaralhar, paginaNoContexto, coberturaDe, medirChamada, medir,
  resumirPorEstrategia, csvDe, carimboNatal, COLUNAS, normalizarEstrategias, nomeDoArquivo,
  raciocinaDeVerdade, REPETICOES_429,
} from "../ferramentas/contexto-nucleo.mjs";
import { ESTRATEGIAS, SISTEMA } from "../src/dominios/contexto-manual.js";
import { spawn } from "node:child_process";
import http from "node:http";
import { mkdtempSync, rmSync, readdirSync, readFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { criarLLM } from "../src/provedores/llm.js";

const ferramenta = fileURLToPath(new URL("../ferramentas/medir-contexto.mjs", import.meta.url));

test("o argumento reserva e recusado com exit 1 e a mensagem da reserva", () => {
  for (const arg of ["reserva", "RESERVA"]) {
    const r = spawnSync(process.execPath, [ferramenta, arg], { encoding: "utf8", timeout: 20000 });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /reserva fica intocada/);
  }
});

test("argumento desconhecido sai com exit 1 listando os aceitos", () => {
  const r = spawnSync(process.execPath, [ferramenta, "--nada"], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /argumento desconhecido: --nada/);
  assert.match(r.stderr, /--provedor/);
  assert.match(r.stderr, /--semente/);
});

test("--modelo vazio ou so de espacos sai com exit 1 e mensagem propria, sem cair no modelo padrao", () => {
  // Sem a guarda, a ferramenta mediria de verdade; provedor local numa porta
  // morta, uma chamada so e pasta temporaria fazem essa regressao falhar rapido,
  // sem rede e sem deixar CSV em dados/latencia.
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-modelo-vazio-"));
  try {
    for (const vazio of ["", "   "]) {
      const r = spawnSync(process.execPath, [
        ferramenta, "--provedor", "local", "--max", "1", "--estrategias", "sem-trechos",
        "--saida", saida, "--modelo", vazio,
      ], { encoding: "utf8", timeout: 20000, env: { ...process.env, LOCAL_BASE: "http://127.0.0.1:9/v1" } });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /falta o nome do modelo em --modelo/);
    }
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("estrategia desconhecida sai com exit 1 sem stack", () => {
  const r = spawnSync(process.execPath, [ferramenta, "--estrategias", "inventada"], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /inventada/);
  assert.doesNotMatch(r.stderr, /\n\s+at /);
});

test("a mesma semente sorteia a mesma ordem, outra semente sorteia outra", () => {
  const ordem = (s) => { const r = mulberry32(s); return Array.from({ length: 6 }, () => embaralhar(ESTRATEGIAS, r).join()); };
  assert.deepEqual(ordem(7), ordem(7));
  assert.notDeepEqual(ordem(7), ordem(8));
  const o = embaralhar(ESTRATEGIAS, mulberry32(1));
  assert.deepEqual([...o].sort(), [...ESTRATEGIAS].sort());
});

test("pagina_ok: alguma pagina canonica num cabecalho [pagina P]", () => {
  const ctx = "[pagina 163]\nmacaco fica no porta-malas\n\n[pagina 40]\noutro";
  assert.equal(paginaNoContexto(ctx, "manual p.163"), true);
  assert.equal(paginaNoContexto(ctx, "manual p.12; manual p.40"), true);
  assert.equal(paginaNoContexto(ctx, "manual p.164"), false);
  // numero solto no corpo do texto nao e cabecalho
  assert.equal(paginaNoContexto("[pagina 1]\npagina 164 e outra", "manual p.164"), false);
});

test("cobertura: fracao dos termos da referencia presentes no contexto", () => {
  assert.equal(coberturaDe("pneu calibrar pressao", "calibrar o pneu"), 2 / 3);
  assert.equal(coberturaDe("", "qualquer coisa"), 1);
  assert.equal(coberturaDe("pneu", "pneu pneu"), 1);
});

// LLM falso: devolve pedacos, tokens de uso e guarda as mensagens recebidas.
function llmFalso({ esperaMs = 0, vazioPrimeiro = false, uso = { prompt_tokens: 100, completion_tokens: 3 }, falhar = false, esperaDepoisMs = 0 } = {}) {
  const chamadas = [];
  return {
    nome: "falso", modelo: "m", chamadas,
    async *responder(mensagens, { sinal, aoUso, maxTokens } = {}) {
      chamadas.push({ mensagens, maxTokens });
      const aquecimento = mensagens[1].content.startsWith("[aquecimento]");
      if (falhar && !aquecimento) throw new Error("caiu");
      if (esperaMs) await new Promise((ok, no) => {
        const t = setTimeout(ok, esperaMs);
        sinal?.addEventListener("abort", () => { clearTimeout(t); no(new Error("abortado")); });
      });
      if (vazioPrimeiro) yield "";
      yield "ola";
      if (esperaDepoisMs && !aquecimento) await new Promise((ok) => setTimeout(ok, esperaDepoisMs));
      yield " mundo";
      const u = typeof uso === "function" ? uso(mensagens) : uso;
      if (u && aoUso) aoUso(u);
    },
  };
}

test("medirChamada: ttft no primeiro pedaco nao vazio e tokens do uso", async () => {
  const r = await medirChamada({ llm: llmFalso({ vazioPrimeiro: true }), mensagens: [{}, { content: "x" }], limiteMs: 1000 });
  assert.equal(r.erro, null);
  assert.equal(typeof r.ttft_ms, "number");
  assert.equal(r.tokens_prompt, 100);
});

test("medirChamada: provedor sem uso deixa tokens nulos", async () => {
  const r = await medirChamada({ llm: llmFalso({ uso: null }), mensagens: [{}, { content: "x" }], limiteMs: 1000 });
  assert.equal(r.tokens_prompt, null);
  assert.equal(r.ttft_ms !== null, true);
});

test("medirChamada: tempo esgotado vira erro e esgotado, sem ttft", async () => {
  const r = await medirChamada({ llm: llmFalso({ esperaMs: 500 }), mensagens: [{}, { content: "x" }], limiteMs: 30 });
  assert.equal(r.esgotado, true);
  assert.equal(r.ttft_ms, null);
  assert.match(r.erro, /tempo esgotado/);
});

const achados = [
  { pagina: 10, texto: "calibrar pneu pressao" },
  { pagina: 11, texto: "outra coisa" },
  { pagina: 12, texto: "mais um" },
  { pagina: 13, texto: "e outro" },
];
const casos = [
  { id: "G1", pergunta: "calibrar pneu", resposta_referencia: "calibrar pneu", fonte_canonica: "manual p.10" },
  { id: "G2", pergunta: "outra coisa", resposta_referencia: "outra coisa", fonte_canonica: "manual p.99" },
  { id: "G3", pergunta: "mais um", resposta_referencia: "mais um", fonte_canonica: "manual p.12" },
];
const base = { casos, recuperar: async () => achados, estrategias: ESTRATEGIAS, semente: 5, limiteMs: 1000, pausaMs: 0, execucao: "t" };

test("medir: toda chamada leva marca diferente e ordem pela semente", async () => {
  const llm = llmFalso();
  const linhas = await medir({ ...base, llm, provedor: "falso", modelo: "m" });
  assert.equal(linhas.length, casos.length * ESTRATEGIAS.length);
  // a primeira chamada e o aquecimento: nao conta nas linhas
  const medidas = llm.chamadas.slice(1);
  assert.equal(medidas.length, linhas.length);
  const marcas = medidas.map((c) => c.mensagens[1].content.match(/^\[([^\]]+)\]/)?.[1]);
  assert.ok(marcas.every(Boolean));
  assert.equal(new Set(marcas).size, marcas.length);
  assert.ok(medidas.every((c) => c.maxTokens === 8));
  const llm2 = llmFalso();
  const linhas2 = await medir({ ...base, llm: llm2, provedor: "falso", modelo: "m" });
  assert.deepEqual(linhas2.map((l) => l.estrategia), linhas.map((l) => l.estrategia));
  const llm3 = llmFalso();
  const linhas3 = await medir({ ...base, semente: 6, llm: llm3, provedor: "falso", modelo: "m" });
  assert.notDeepEqual(linhas3.map((l) => l.estrategia), linhas.map((l) => l.estrategia));
});

test("medir: calcula pagina_ok, cobertura e ms por token", async () => {
  const linhas = await medir({ ...base, llm: llmFalso({ uso: (m) => ({ prompt_tokens: m[1].content.startsWith("[aquecimento]") ? 40 : 100, completion_tokens: 3 }) }), provedor: "falso", modelo: "m" });
  const g1 = linhas.find((l) => l.caso === "G1" && l.estrategia === "trechos-4");
  assert.equal(g1.pagina_ok, true);
  assert.equal(g1.cobertura, 1);
  assert.equal(g1.tokens_prompt, 100);
  assert.equal(g1.ms_por_token, g1.ttft_ms / 60);
  const g2 = linhas.find((l) => l.caso === "G2" && l.estrategia === "trechos-4");
  assert.equal(g2.pagina_ok, false);
});

test("medir: sem-trechos nao lanca, nao tem pagina e tem cobertura 0", async () => {
  const llm = llmFalso({ uso: (m) => ({ prompt_tokens: m[1].content.startsWith("[aquecimento]") ? 40 : 55, completion_tokens: 3 }) });
  const linhas = await medir({ ...base, estrategias: ["sem-trechos"], llm, provedor: "falso", modelo: "m" });
  assert.equal(linhas.length, casos.length);
  assert.ok(linhas.every((l) => l.estrategia === "sem-trechos" && !l.erro));
  // a mensagem enviada tem a mesma forma, com o contexto vazio
  assert.match(llm.chamadas[1].mensagens[1].content, /^\[[^\]]+\] Trechos do manual:\n\n\n\nPergunta: /);
  // ha pagina conhecida e ela nao chegou
  assert.ok(linhas.every((l) => l.pagina_ok === false && l.cobertura === 0));
  // sem pagina conhecida, nao ha o que contar
  const semPagina = await medir({ ...base, casos: [{ ...casos[0], fonte_canonica: "a confirmar" }],
    estrategias: ["sem-trechos"], llm: llmFalso(), provedor: "falso", modelo: "m" });
  assert.equal(semPagina[0].pagina_ok, null);
  const texto = resumirPorEstrategia(linhas, ["sem-trechos"]).join("\n");
  assert.match(texto, /sem-trechos: n 3 de 3/);
  assert.match(texto, /pagina canonica no prompt 0% de 3 com pagina conhecida/);
  assert.match(texto, /cobertura media 0\.00/);
  assert.match(csvDe(linhas), /,sem-trechos,falso,m,nenhum,40,55,/);
});

test("resumo: esgotado entra na contagem e fora das estatisticas, sem traco solto", async () => {
  const linhas = await medir({ ...base, llm: llmFalso(), provedor: "falso", modelo: "m" });
  linhas[0] = { ...linhas[0], ttft_ms: null, ms_por_token: null, tokens_prompt: null, erro: "tempo esgotado em 1000 ms", esgotado: true };
  const alvo = linhas[0].estrategia;
  const texto = resumirPorEstrategia(linhas, ESTRATEGIAS).join("\n");
  const linhaAlvo = texto.split("\n").find((l) => l.startsWith(alvo + ":"));
  assert.match(linhaAlvo, /n 2 de 3/);
  assert.match(linhaAlvo, /tempos esgotados 1/);
  assert.match(texto, /n menor que 10/);
  assert.doesNotMatch(texto, /(^|\s)[-\u2013\u2014](\s|$)/);
});

test("resumo: sem uso informado diz o motivo, sem vazio", async () => {
  const linhas = await medir({ ...base, llm: llmFalso({ uso: null }), provedor: "falso", modelo: "m" });
  const texto = resumirPorEstrategia(linhas, ESTRATEGIAS).join("\n");
  assert.match(texto, /nao informado pelo provedor/);
  assert.doesNotMatch(texto, /undefined|NaN|null/);
});

test("resumo: estrategia sem nenhuma medicao valida diz o motivo", () => {
  const linhas = [{ caso: "G1", estrategia: "trechos-4", erro: "caiu", esgotado: false, ttft_ms: null }];
  const texto = resumirPorEstrategia(linhas, ["trechos-4"]).join("\n");
  assert.match(texto, /nenhuma medicao valida/);
  assert.match(texto, /erros 1/);
});

test("csv: colunas na ordem, celula vazia para nao medido, hora de Natal", async () => {
  assert.deepEqual(COLUNAS, ["caso", "estrategia", "provedor", "modelo", "raciocinio", "tokens_sistema", "tokens_prompt",
    "ttft_qualquer_ms", "ttft_ms", "ms_por_token", "pagina_ok", "cobertura", "erro", "repeticoes"]);
  const csv = csvDe([{ caso: "G1", estrategia: "frases", provedor: "p", modelo: "m", raciocinio: "low", tokens_sistema: 40,
    tokens_prompt: null, ttft_qualquer_ms: null, ttft_ms: null, ms_por_token: null, pagina_ok: null, cobertura: 0.5, erro: "a, b", repeticoes: 2 }]);
  assert.equal(csv.split("\n")[0], COLUNAS.join(","));
  assert.equal(csv.split("\n")[1], 'G1,frases,p,m,low,40,,,,,,0.5,"a, b",2');
  assert.equal(carimboNatal(new Date("2026-10-25T02:30:00Z")), "2026-10-24-233000");
});

// --- llm.js ---------------------------------------------------------------

function fetchFalso(linhasSse) {
  const corpos = [];
  const f = async (url, init) => {
    corpos.push(init.body);
    const enc = new TextEncoder();
    return {
      ok: true,
      body: new ReadableStream({
        start(c) { c.enqueue(enc.encode(linhasSse.map((l) => `data: ${l}\n\n`).join(""))); c.close(); },
      }),
    };
  };
  f.corpos = corpos;
  return f;
}
async function drenar(it) { const saida = []; for await (const t of it) saida.push(t); return saida; }

test("llm: sem aoUso o corpo da requisicao e identico ao de sempre", async () => {
  const original = globalThis.fetch;
  const f = fetchFalso([JSON.stringify({ choices: [{ delta: { content: "oi" } }] }), "[DONE]"]);
  globalThis.fetch = f;
  try {
    const llm = criarLLM("local");
    const msgs = [{ role: "user", content: "x" }];
    await drenar(llm.responder(msgs, { maxTokens: 8 }));
    assert.equal(f.corpos[0], JSON.stringify({
      model: llm.modelo, messages: msgs, temperature: 0.2, max_tokens: 8, stream: true,
    }));
  } finally { globalThis.fetch = original; }
});

test("llm: modelo na instancia troca so o campo model do corpo", async () => {
  const original = globalThis.fetch;
  const f = fetchFalso([JSON.stringify({ choices: [{ delta: { content: "oi" } }] }), "[DONE]"]);
  globalThis.fetch = f;
  try {
    const padrao = criarLLM("local");
    const outro = criarLLM("local", { modelo: "llama-3.1-8b-instant" });
    assert.equal(outro.modelo, "llama-3.1-8b-instant");
    assert.notEqual(padrao.modelo, "llama-3.1-8b-instant");
    const msgs = [{ role: "user", content: "x" }];
    await drenar(outro.responder(msgs, { maxTokens: 8 }));
    assert.equal(f.corpos[0], JSON.stringify({
      model: "llama-3.1-8b-instant", messages: msgs, temperature: 0.2, max_tokens: 8, stream: true,
    }));
    // a opcao vale so para a instancia: a outra continua no modelo do provedor
    await drenar(padrao.responder(msgs, { maxTokens: 8 }));
    assert.equal(JSON.parse(f.corpos[1]).model, padrao.modelo);
    assert.equal(criarLLM("local", {}).modelo, padrao.modelo);
  } finally { globalThis.fetch = original; }
});

test("nome do arquivo leva o modelo em minusculas, com tudo fora de a-z, 0-9 e ponto trocado por hifen", () => {
  const quando = new Date("2026-10-25T02:30:00Z");
  assert.equal(nomeDoArquivo("local", "qwen2.5:1.5b-instruct", quando),
    "contexto-local-qwen2.5-1.5b-instruct-2026-10-24-233000.csv");
  assert.equal(nomeDoArquivo("groq", "meta/Llama_3 70B", quando),
    "contexto-groq-meta-llama-3-70b-2026-10-24-233000.csv");
});

test("llm: com aoUso pede include_usage e le usage e x_groq.usage sem perder tokens", async () => {
  const original = globalThis.fetch;
  try {
    for (const campo of ["usage", "x_groq"]) {
      const uso = { prompt_tokens: 321, completion_tokens: 4, total_tokens: 325 };
      const ultimo = campo === "usage" ? { choices: [], usage: uso } : { choices: [{ delta: {} }], x_groq: { usage: uso } };
      const f = fetchFalso([
        JSON.stringify({ choices: [{ delta: { content: "oi" } }], usage: null }),
        JSON.stringify(ultimo), "[DONE]",
      ]);
      globalThis.fetch = f;
      const recebido = [];
      const tokens = await drenar(criarLLM("local").responder([{ role: "user", content: "x" }], { aoUso: (u) => recebido.push(u) }));
      assert.deepEqual(tokens, ["oi"]);
      assert.deepEqual(recebido, [{ prompt_tokens: 321, completion_tokens: 4 }]);
      assert.deepEqual(JSON.parse(f.corpos[0]).stream_options, { include_usage: true });
    }
  } finally { globalThis.fetch = original; }
});

// --- correcoes da rodada 1 -------------------------------------------------

test("aquecimento usa o SISTEMA real e fixa tokens_sistema; ms por token e sobre os tokens novos", async () => {
  const uso = (m) => ({ prompt_tokens: m[1].content.startsWith("[aquecimento]") ? 40 : 100, completion_tokens: 3 });
  const llm = llmFalso({ uso });
  const linhas = await medir({ ...base, llm, provedor: "falso", modelo: "m" });
  assert.equal(llm.chamadas[0].mensagens[0].content, SISTEMA);
  assert.equal(llm.chamadas[0].mensagens[0].content, llm.chamadas[1].mensagens[0].content);
  for (const l of linhas) {
    assert.equal(l.tokens_sistema, 40);
    assert.equal(l.ms_por_token, l.ttft_ms / 60);
  }
  const texto = resumirPorEstrategia(linhas, ESTRATEGIAS).join("\n");
  assert.match(texto, /ms por token novo/);
});

test("sem uso informado o aquecimento nao inventa tokens_sistema nem ms por token", async () => {
  const linhas = await medir({ ...base, llm: llmFalso({ uso: null }), provedor: "falso", modelo: "m" });
  assert.ok(linhas.every((l) => l.tokens_sistema === null && l.ms_por_token === null));
});

test("pagina_ok e nulo sem pagina canonica e o percentual so conta os casos com pagina", async () => {
  const comConfirmar = [...casos, { id: "G4", pergunta: "x", resposta_referencia: "x", fonte_canonica: "a confirmar" }];
  const linhas = await medir({ ...base, casos: comConfirmar, estrategias: ["trechos-4"], llm: llmFalso(), provedor: "falso", modelo: "m" });
  const g4 = linhas.find((l) => l.caso === "G4");
  assert.equal(g4.pagina_ok, null);
  // celula vazia no csv: tokens_prompt,ttft,ms_por_token preenchidos, pagina_ok vazio
  assert.match(csvDe([g4]).split("\n")[1], /,,[0-9.]+,,0$/);
  const texto = resumirPorEstrategia(linhas, ["trechos-4"]).join("\n");
  // G1 (p.10) e G3 (p.12) acertam, G2 (p.99) nao: 2 de 3 com pagina conhecida
  assert.match(texto, /67% de 3 com pagina conhecida/);
});

test("grounding vale mesmo quando a chamada falha", async () => {
  const linhas = await medir({ ...base, llm: llmFalso({ falhar: true }), provedor: "falso", modelo: "m" });
  const g1 = linhas.find((l) => l.caso === "G1" && l.estrategia === "trechos-4");
  assert.match(g1.erro, /caiu/);
  assert.equal(g1.pagina_ok, true);
  assert.equal(g1.cobertura, 1);
  const texto = resumirPorEstrategia(linhas, ["trechos-4"]).join("\n");
  assert.match(texto, /nenhuma medicao valida/);
  assert.match(texto, /pagina canonica no prompt 67% de 3 com pagina conhecida/);
});

test("tempo esgotado depois do primeiro token mantem o ttft e deixa os tokens como nao informados", async () => {
  const r = await medirChamada({ llm: llmFalso({ esperaDepoisMs: 400 }), mensagens: [{}, { content: "x" }], limiteMs: 60 });
  assert.equal(r.erro, null);
  assert.equal(typeof r.ttft_ms, "number");
  assert.equal(r.tokens_prompt, null);
});

test("n diferente entre estatisticas e dito", () => {
  const l = (tp, ttft) => ({ caso: "G", estrategia: "frases", erro: "", esgotado: false, ttft_ms: ttft,
    tokens_prompt: tp, tokens_sistema: 10, ms_por_token: tp ? ttft / (tp - 10) : null, pagina_ok: true, cobertura: 1 });
  const texto = resumirPorEstrategia([l(100, 50), l(null, 60)], ["frases"]).join("\n");
  assert.match(texto, /n 2 de 2/);
  assert.match(texto, /tokens do prompt mediana 100 \(n 1\)/);
});

test("estrategias: ordem de ESTRATEGIAS, duplicada e desconhecida recusadas", () => {
  assert.deepEqual(normalizarEstrategias(["trechos-1", "trechos-4"]), ["trechos-4", "trechos-1"]);
  assert.throws(() => normalizarEstrategias(["frases", "frases"]), /duplicada/);
  assert.throws(() => normalizarEstrategias(["inventada"]), /inventada/);
});

test("opcao repetida e estrategia duplicada sao erro de uso", () => {
  const r = spawnSync(process.execPath, [ferramenta, "--max", "1", "--max", "2"], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /repetid/);
  const d = spawnSync(process.execPath, [ferramenta, "--estrategias", "frases,frases"], { encoding: "utf8", timeout: 20000 });
  assert.equal(d.status, 1);
  assert.match(d.stderr, /duplicada/);
});

test("llm: excecao do aoUso nao e engolida como fragmento de keepalive", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = fetchFalso([JSON.stringify({ choices: [], usage: { prompt_tokens: 1, completion_tokens: 1 } }), "[DONE]"]);
  try {
    await assert.rejects(
      drenar(criarLLM("local").responder([{ role: "user", content: "x" }], { aoUso: () => { throw new Error("falha do callback"); } })),
      /falha do callback/
    );
  } finally { globalThis.fetch = original; }
});


// --- rodada final -----------------------------------------------------------

test("aquecimento que falha aborta a rodada com o motivo", async () => {
  const llm = {
    nome: "falso", modelo: "m",
    async *responder(mensagens) {
      if (mensagens[1].content.startsWith("[aquecimento]")) throw new Error("modelo nao carregou");
      yield "ola";
    },
  };
  await assert.rejects(medir({ ...base, llm, provedor: "falso", modelo: "m" }), /aquecimento falhou: modelo nao carregou/);
});

test("marca comeca pela parte unica da chamada: estrategias de uma pergunta nao dividem prefixo", async () => {
  const llm = llmFalso();
  await medir({ ...base, llm, provedor: "falso", modelo: "m" });
  const marcas = llm.chamadas.slice(1).map((c) => c.mensagens[1].content.match(/^\[([^\]]+)\]/)[1]);
  assert.match(marcas[0], /^t-1-G\d-/);
  assert.match(marcas[1], /^t-2-G\d-/);
});

test("o grounding e medido na string que foi enviada, sem a pergunta nem a marca", async () => {
  const llm = llmFalso();
  const caso = { id: "G9", pergunta: "palavraexclusivadapergunta", resposta_referencia: "palavraexclusivadapergunta", fonte_canonica: "manual p.10" };
  const linhas = await medir({ ...base, casos: [caso], estrategias: ["trechos-1"], llm, provedor: "falso", modelo: "m" });
  assert.equal(linhas[0].cobertura, 0);
});

const linhaCom = (tp, ttft, extra = {}) => ({ caso: "G", estrategia: "frases", erro: "", esgotado: false, ttft_ms: ttft,
  tokens_prompt: tp, tokens_sistema: 40, ms_por_token: tp ? ttft / (tp - 40) : null, pagina_ok: true, cobertura: 1, ...extra });

test("resumo traz o ajuste linear do ttft contra tokens novos, de todas as estrategias juntas", () => {
  const linhas = [140, 240, 340, 440, 540].map((tp, i) => linhaCom(tp, 500 + 30 * (tp - 40),
    { estrategia: ESTRATEGIAS[i % 2], caso: `G${i}` }));
  const texto = resumirPorEstrategia(linhas, ESTRATEGIAS).join("\n");
  assert.match(texto, /ajuste linear do ttft contra tokens novos \(todas as estrategias, n 5\)/);
  // reta exata: intervalo zero nao pode aparecer como "+-0", que le como "sem incerteza"
  assert.match(texto, /custo fixo 500 ms \(abaixo de 0,5\)/);
  assert.match(texto, /custo por token novo 30\.0 ms \(abaixo de 0,05\)/);
  assert.match(texto, /custo fixo abaixo de 0,5 ms, custo por token novo abaixo de 0,05 ms/);
  assert.doesNotMatch(texto, /\+\-0(\.0)?[ )]/);
  assert.match(texto, /R2 1\.00/);
});

test("ajuste com intervalo grande continua imprimindo +-numero", () => {
  const ys = [1, 3, 2, 5, 9];
  const linhas = ys.map((y, i) => linhaCom(41 + i, y * 1000, { caso: `G${i}`, tokens_sistema: 41 }));
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.match(texto, /custo fixo 400 ms \(\+\-2416\)/);
  assert.doesNotMatch(texto, /abaixo de/);
});

test("raciocinaDeVerdade: none e nenhum, em qualquer caixa, nao contam como raciocinio", () => {
  for (const sim of ["low", "medium", "high", "Low"]) assert.equal(raciocinaDeVerdade(sim), true);
  for (const nao of [undefined, null, "", "  ", "none", "NONE", " None ", "nenhum"]) assert.equal(raciocinaDeVerdade(nao), false);
});

test("raciocinio none: maxTokens 8 (aquecimento 1), sem a segunda linha de ajuste, valor literal na linha e no nome do arquivo", async () => {
  for (const none of ["none", "NONE"]) {
    const llm = { ...llmFalso(), raciocinio: none };
    const r = await medirChamada({ llm, mensagens: MSGS_FIXAS, limiteMs: 1000 });
    assert.equal(r.erro, null);
    assert.equal(llm.chamadas[0].maxTokens, 8);
    const llm2 = { ...llmFalso(), raciocinio: none };
    const linhas = await medir({ ...base, casos: [casos[0]], estrategias: ["frases"], llm: llm2, provedor: "falso", modelo: "m" });
    assert.equal(llm2.chamadas[0].maxTokens, 1);
    assert.equal(llm2.chamadas[1].maxTokens, 8);
    // grava o que foi enviado ao provedor
    assert.equal(linhas[0].raciocinio, none);
    const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
    assert.doesNotMatch(texto, /latencia percebida/);
    assert.doesNotMatch(texto, /ttft ate qualquer token/);
  }
  assert.equal(nomeDoArquivo("groq", "qwen/qwen3.8-27b", new Date("2026-10-25T02:30:00Z"), "none"),
    "contexto-groq-qwen-qwen3.8-27b-none-2026-10-24-233000.csv");
});

test("raciocinio none nas linhas: resumo sem latencia percebida mesmo vindo de CSV", () => {
  const linhas = [140, 240, 340, 440, 540].map((tp, i) => linhaCom(tp, 500 + 30 * (tp - 40), { caso: `G${i}`, raciocinio: "none" }));
  assert.doesNotMatch(resumirPorEstrategia(linhas, ["frases"]).join("\n"), /latencia percebida/);
});

test("ajuste linear sem tokens ou com menos de 3 pontos diz o motivo", () => {
  const sem = resumirPorEstrategia([linhaCom(null, 50, { tokens_sistema: null })], ["frases"]).join("\n");
  assert.match(sem, /ajuste linear[^\n]*nao informado pelo provedor/);
  const poucos = resumirPorEstrategia([linhaCom(140, 50), linhaCom(240, 80)], ["frases"]).join("\n");
  assert.match(poucos, /ajuste linear[^\n]*menos de 3 pontos/);
});

test("chamada local abaixo de 5 ms por token novo gera aviso de suspeita de cache com o nome da chamada", () => {
  const local = { provedor: "local" };
  const linhas = [linhaCom(140, 20, { caso: "G77", ...local }), linhaCom(240, 6000, local), linhaCom(340, 9000, local)];
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.match(texto, /suspeita de cache: 1 chamada abaixo de 5 ms por token novo \(G77 frases\)/);
  const limpo = resumirPorEstrategia([linhaCom(240, 6000, local), linhaCom(340, 9000, local)], ["frases"]).join("\n");
  assert.doesNotMatch(limpo, /suspeita de cache/);
});

test("na nuvem o aviso de cache nao dispara: 0,15 ms por token e a leitura real na nuvem", () => {
  const nuvem = { provedor: "groq" };
  const linhas = [140, 240, 340].map((tp) => linhaCom(tp, 400 + 0.15 * (tp - 40), nuvem));
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.doesNotMatch(texto, /suspeita de cache/);
});

// LLM local de mentira (SSE) para a CLI rodar de ponta a ponta sem Ollama.
async function comServidorFalso(fn) {
  const srv = http.createServer((req, res) => {
    let corpo = "";
    req.on("data", (d) => { corpo += d; });
    req.on("end", () => {
      const aquec = JSON.parse(corpo).messages[1].content.startsWith("[aquecimento]");
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "ola" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: aquec ? 40 : 300, completion_tokens: 1 } })}\n\n`);
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  try { return await fn(srv.address().port); } finally { srv.close(); }
}
const rodar = (argv, env) => new Promise((ok) => {
  const f = spawn(process.execPath, [ferramenta, ...argv], { env: { ...process.env, ...env } });
  let out = "", err = "";
  f.stdout.on("data", (d) => { out += d; });
  f.stderr.on("data", (d) => { err += d; });
  const t = setTimeout(() => f.kill(), 60000);
  f.on("close", (status) => { clearTimeout(t); ok({ status, out, err }); });
});
const listaReal = () => {
  const real = fileURLToPath(new URL("../dados/latencia/", import.meta.url));
  return existsSync(real) ? readdirSync(real).sort() : [];
};

test("--modelo aparece no cabecalho, na coluna modelo e no nome do arquivo", async () => {
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-"));
  try {
    await comServidorFalso(async (porta) => {
      const r = await rodar(["--max", "1", "--estrategias", "sem-trechos", "--modelo", "llama-3.1-8b-instant",
        "--saida", saida, "--limite-ms", "5000"], { LOCAL_BASE: `http://127.0.0.1:${porta}/v1` });
      assert.equal(r.status, 0, r.err);
      assert.match(r.out, /modelo llama-3\.1-8b-instant/);
      const csvs = readdirSync(saida);
      assert.equal(csvs.length, 1);
      assert.match(csvs[0], /^contexto-local-llama-3\.1-8b-instant-\d{4}-\d\d-\d\d-\d{6}\.csv$/);
      const linhas = readFileSync(path.join(saida, csvs[0]), "utf8").trim().split("\n");
      assert.equal(linhas[1].split(",")[3], "llama-3.1-8b-instant");
      assert.equal(linhas[1].split(",")[1], "sem-trechos");
    });
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("--saida grava o csv na pasta pedida, so mede dev do manual e deixa dados/latencia como estava", async () => {
  const antes = listaReal();
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-"));
  // universo esperado: dev, manual, dentro do escopo (reserva e resto nunca entram)
  const { lerCsv } = await import("../src/api.js");
  const gab = lerCsv(readFileSync(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
  const elegiveis = gab.filter((c) => c.conjunto === "dev" && c.dominio_esperado === "manual" && c.fora_de_escopo === "nao").length;
  assert.ok(elegiveis > 0 && elegiveis < gab.length);
  try {
    await comServidorFalso(async (porta) => {
      const r = await rodar(["--max", "1", "--estrategias", "frases", "--saida", saida, "--limite-ms", "5000"],
        { LOCAL_BASE: `http://127.0.0.1:${porta}/v1` });
      assert.equal(r.status, 0, r.err);
      assert.ok(r.out.includes(`1 de ${elegiveis} perguntas dev`), r.out);
      const csvs = readdirSync(saida).filter((n) => /^contexto-local-.*\.csv$/.test(n));
      assert.equal(csvs.length, 1);
      const texto = readFileSync(path.join(saida, csvs[0]), "utf8");
      assert.ok(texto.startsWith(COLUNAS.join(",")));
      assert.equal(texto.trim().split("\n").length, 2);
      assert.ok(r.out.includes(saida));
    });
    assert.deepEqual(listaReal(), antes);
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("aquecimento que falha na CLI sai com exit 1, diz o motivo e nao grava csv", async () => {
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-"));
  try {
    const r = await rodar(["--max", "1", "--estrategias", "frases", "--saida", saida, "--limite-ms", "3000"],
      { LOCAL_BASE: "http://127.0.0.1:9/v1" });
    assert.equal(r.status, 1);
    assert.match(r.err, /aquecimento falhou: /);
    assert.deepEqual(readdirSync(saida), []);
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("a bancada de latencia tambem rejeita opcao repetida", () => {
  const lat = fileURLToPath(new URL("../ferramentas/medir-latencia.mjs", import.meta.url));
  const r = spawnSync(process.execPath, [lat, "--max", "1", "--max", "2"], { encoding: "utf8", timeout: 20000 });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /repetid/);
});

test("analisarArgumentos: valores, booleanas, desconhecido, falta valor e repetida", async () => {
  const { analisarArgumentos } = await import("../ferramentas/comum.mjs");
  const cfg = { comValor: new Set(["--max"]), booleanas: new Set(["--voz"]), aceitos: "--max <n>, --voz" };
  const a = analisarArgumentos(["--max", "3", "--voz"], cfg);
  assert.equal(a.valor("--max"), "3");
  assert.equal(a.tem("--voz"), true);
  assert.equal(a.valor("--outra"), null);
  assert.throws(() => analisarArgumentos(["--x"], cfg), /argumento desconhecido: --x. Aceitos: --max <n>, --voz/);
  assert.throws(() => analisarArgumentos(["--max"], cfg), /falta o valor de --max/);
  assert.throws(() => analisarArgumentos(["--max", "1", "--max", "2"], cfg), /opcao repetida: --max/);
});

// --- raciocinio, espera no 429 e intervalo robusto ----------------------------

const dormirDe = (ms) => new Promise((ok) => setTimeout(ok, ms));
const MSGS_FIXAS = [{}, { content: "x" }];

// LLM falso de modelo de raciocinio: emite raciocinio antes do primeiro conteudo.
function llmRaciocinio({ raciocinio = "low", antesMs = 40, depoisMs = 40, semConteudo = false } = {}) {
  const chamadas = [];
  return {
    nome: "falso", modelo: "m", raciocinio, chamadas,
    async *responder(mensagens, { sinal, aoRaciocinio, aoUso, maxTokens } = {}) {
      chamadas.push({ mensagens, maxTokens });
      await dormirDe(antesMs);
      aoRaciocinio?.();
      if (semConteudo) await new Promise((ok, no) => {
        const t = setTimeout(ok, 500);
        sinal?.addEventListener("abort", () => { clearTimeout(t); no(new Error("abortado")); });
      });
      await dormirDe(depoisMs);
      yield "ola";
      aoUso?.({ prompt_tokens: 100, completion_tokens: 3 });
    },
  };
}

test("medirChamada: com raciocinio mede os dois tempos, o de qualquer token antes do de conteudo", async () => {
  const r = await medirChamada({ llm: llmRaciocinio(), mensagens: MSGS_FIXAS, limiteMs: 2000 });
  assert.equal(r.erro, null);
  assert.equal(typeof r.ttft_qualquer_ms, "number");
  assert.equal(typeof r.ttft_ms, "number");
  assert.ok(r.ttft_qualquer_ms < r.ttft_ms, `${r.ttft_qualquer_ms} nao e menor que ${r.ttft_ms}`);
  // continua drenando ate o fim para receber o uso
  assert.equal(r.tokens_prompt, 100);
});

test("medirChamada: sem raciocinio os dois tempos coincidem", async () => {
  const r = await medirChamada({ llm: llmFalso({ vazioPrimeiro: true }), mensagens: MSGS_FIXAS, limiteMs: 1000 });
  assert.equal(typeof r.ttft_ms, "number");
  assert.equal(r.ttft_qualquer_ms, r.ttft_ms);
});

test("medirChamada: maxTokens padrao e 400 com raciocinio e 8 sem; o aquecimento tambem acompanha", async () => {
  const com = llmRaciocinio();
  await medirChamada({ llm: com, mensagens: MSGS_FIXAS, limiteMs: 2000 });
  assert.equal(com.chamadas[0].maxTokens, 400);
  const sem = llmFalso();
  await medirChamada({ llm: sem, mensagens: MSGS_FIXAS, limiteMs: 1000 });
  assert.equal(sem.chamadas[0].maxTokens, 8);
  // com 1 token o raciocinio gastaria tudo e o conteudo nao chegaria
  const aquec = llmRaciocinio({ antesMs: 0, depoisMs: 0 });
  await medir({ ...base, casos: [casos[0]], estrategias: ["frases"], llm: aquec, provedor: "falso", modelo: "m" });
  assert.equal(aquec.chamadas[0].maxTokens, 400);
  assert.equal(aquec.chamadas[1].maxTokens, 400);
  const aquecSem = llmFalso();
  await medir({ ...base, casos: [casos[0]], estrategias: ["frases"], llm: aquecSem, provedor: "falso", modelo: "m" });
  assert.equal(aquecSem.chamadas[0].maxTokens, 1);
});

test("medirChamada: tempo esgotado depois do raciocinio guarda o ttft de qualquer token e deixa o de conteudo vazio", async () => {
  const r = await medirChamada({ llm: llmRaciocinio({ antesMs: 5, semConteudo: true }), mensagens: MSGS_FIXAS, limiteMs: 150 });
  assert.equal(r.esgotado, true);
  assert.equal(r.ttft_ms, null);
  assert.equal(typeof r.ttft_qualquer_ms, "number");
  assert.match(r.erro, /sem conteudo antes do limite/);
});

test("medir: linha traz o raciocinio efetivo, e 'nenhum' quando o LLM nao tem", async () => {
  const com = await medir({ ...base, casos: [casos[0]], estrategias: ["frases"], llm: llmRaciocinio({ antesMs: 0, depoisMs: 0 }),
    provedor: "falso", modelo: "m" });
  assert.equal(com[0].raciocinio, "low");
  assert.equal(typeof com[0].ttft_qualquer_ms, "number");
  const sem = await medir({ ...base, casos: [casos[0]], estrategias: ["frases"], llm: llmFalso(), provedor: "falso", modelo: "m" });
  assert.equal(sem[0].raciocinio, "nenhum");
  assert.equal(sem[0].ttft_qualquer_ms, sem[0].ttft_ms);
});

// LLM que falha com 429 nas primeiras `falhas` chamadas (aquecimento incluido
// quando `noAquecimento`) e depois responde.
function llm429({ falhas, esperarMs = 5000, status = 429, noAquecimento = false }) {
  let n = 0;
  const pai = llmFalso();
  return {
    ...pai,
    tentativas: () => n,
    async *responder(mensagens, opcoes) {
      const aquecimento = mensagens[1].content.startsWith("[aquecimento]");
      if (noAquecimento || !aquecimento) {
        n++;
        if (n <= falhas) throw Object.assign(new Error("groq 429: rate limit"), { status, esperarMs });
      }
      yield* pai.responder(mensagens, opcoes);
    },
  };
}
const um = { ...base, casos: [casos[0]], estrategias: ["frases"], provedor: "falso", modelo: "m" };

test("429: espera o esperarMs, repete, a linha sai valida e o resumo conta as repeticoes", async () => {
  const esperas = [];
  const linhas = await medir({ ...um, llm: llm429({ falhas: 2 }), dormir: async (ms) => { esperas.push(ms); } });
  assert.equal(linhas.length, 1);
  assert.equal(linhas[0].erro, "");
  assert.equal(typeof linhas[0].ttft_ms, "number");
  assert.deepEqual(esperas, [5000, 5000]);
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.match(texto, /repeticoes por limite de taxa 2/);
});

test("429: a espera nao entra no ttft", async () => {
  const linhas = await medir({ ...um, llm: llm429({ falhas: 2 }), dormir: async () => { await dormirDe(120); } });
  assert.ok(linhas[0].ttft_ms < 100, `ttft ${linhas[0].ttft_ms} contou a espera`);
});

test("429: esgotadas as 6 repeticoes a linha sai com o erro original do 429", async () => {
  const esperas = [];
  const llm = llm429({ falhas: 7 });
  const linhas = await medir({ ...um, llm, dormir: async (ms) => { esperas.push(ms); } });
  assert.match(linhas[0].erro, /groq 429: rate limit/);
  assert.equal(linhas[0].ttft_ms, null);
  assert.equal(esperas.length, 6);
  // 1 tentativa + 6 repeticoes, e o aquecimento a mais fora da conta
  assert.equal(llm.tentativas(), 7);
  assert.equal(llm.chamadas.length, 1);
  assert.match(resumirPorEstrategia(linhas, ["frases"]).join("\n"), /repeticoes por limite de taxa 6/);
});

test("429: sem esperarMs espera 10000 e o teto e 120000", async () => {
  const esperas = [];
  await medir({ ...um, llm: llm429({ falhas: 1, esperarMs: null }), dormir: async (ms) => { esperas.push(ms); } });
  await medir({ ...um, llm: llm429({ falhas: 1, esperarMs: 900000 }), dormir: async (ms) => { esperas.push(ms); } });
  assert.deepEqual(esperas, [10000, 120000]);
});

test("429: so status 429 conta, mensagem com 429 sem status ou outro status nao repete", async () => {
  const esperas = [];
  const semStatus = await medir({ ...um, llm: llm429({ falhas: 1, status: null }), dormir: async (ms) => { esperas.push(ms); } });
  assert.deepEqual(esperas, []);
  assert.match(semStatus[0].erro, /429/);
  const quinhentos = await medir({ ...um, llm: llm429({ falhas: 1, status: 500 }), dormir: async (ms) => { esperas.push(ms); } });
  assert.deepEqual(esperas, []);
  assert.ok(quinhentos[0].erro);
});

test("429 no aquecimento tambem repete, e as repeticoes vao para o chamador", async () => {
  const esperas = [];
  const avisos = [];
  const linhas = await medir({ ...um, llm: llm429({ falhas: 2, noAquecimento: true }),
    dormir: async (ms) => { esperas.push(ms); }, aoAquecimento: (a) => avisos.push(a) });
  assert.deepEqual(esperas, [5000, 5000]);
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].repeticoes, 2);
  assert.equal(linhas[0].erro, "");
  assert.equal(linhas[0].repeticoes, 0);
});

test("429 que nao passa no aquecimento aborta a rodada com o erro do 429", async () => {
  await assert.rejects(medir({ ...um, llm: llm429({ falhas: 99, noAquecimento: true }), dormir: async () => {} }),
    /aquecimento falhou: groq 429: rate limit/);
});

test("resumo: sem repeticoes diz zero, nunca omite", async () => {
  const linhas = await medir({ ...um, llm: llmFalso() });
  assert.match(resumirPorEstrategia(linhas, ["frases"]).join("\n"), /repeticoes por limite de taxa 0/);
});

test("nome do arquivo: o raciocinio entra depois do modelo, saneado do mesmo jeito; sem raciocinio fica igual", () => {
  const quando = new Date("2026-10-25T02:30:00Z");
  assert.equal(nomeDoArquivo("groq", "openai/gpt-oss-20b", quando, "low"),
    "contexto-groq-openai-gpt-oss-20b-low-2026-10-24-233000.csv");
  assert.equal(nomeDoArquivo("groq", "x", quando, "Muito Alto"), "contexto-groq-x-muito-alto-2026-10-24-233000.csv");
  for (const nada of [undefined, null, "", "nenhum"]) {
    assert.equal(nomeDoArquivo("groq", "allam-2-7b", quando, nada), "contexto-groq-allam-2-7b-2026-10-24-233000.csv");
  }
});

const linhaRac = (tp, qualquer, conteudo, extra = {}) => linhaCom(tp, conteudo,
  { ttft_qualquer_ms: qualquer, raciocinio: "low", ...extra });

test("ajuste usa o ttft de qualquer token e, com raciocinio, mostra tambem o de conteudo como latencia percebida", () => {
  const linhas = [140, 240, 340, 440, 540].map((tp, i) =>
    linhaRac(tp, 500 + 30 * (tp - 40), 500 + 30 * (tp - 40) + 7000, { estrategia: ESTRATEGIAS[i % 2], caso: `G${i}` }));
  const texto = resumirPorEstrategia(linhas, ESTRATEGIAS).join("\n");
  const ajuste = texto.split("\n").find((l) => l.startsWith("ajuste linear do ttft"));
  assert.match(ajuste, /custo fixo 500 ms/);
  assert.match(ajuste, /custo por token novo 30\.0 ms/);
  assert.match(ajuste, /robusto/);
  const percebida = texto.split("\n").find((l) => /latencia percebida/.test(l));
  assert.ok(percebida, texto);
  assert.match(percebida, /custo fixo 7500 ms/);
  assert.match(percebida, /custo por token novo 30\.0 ms/);
});

test("ajuste sem raciocinio nao imprime a latencia percebida, e linha antiga sem ttft_qualquer_ms cai no ttft_ms", () => {
  const linhas = [140, 240, 340, 440, 540].map((tp, i) => linhaCom(tp, 500 + 30 * (tp - 40), { caso: `G${i}` }));
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.doesNotMatch(texto, /latencia percebida/);
  assert.match(texto, /custo fixo 500 ms/);
});

test("ajuste imprime o intervalo robusto HC1 ao lado do classico", () => {
  // pontos do teste de estatistica: o erro robusto do intercepto e 0,88544 (x1,96 = 1,7355)
  const ys = [1, 3, 2, 5, 9];
  const linhas = ys.map((y, i) => linhaCom(41 + i, y * 1000, { caso: `G${i}`, tokens_sistema: 41 }));
  const texto = resumirPorEstrategia(linhas, ["frases"]).join("\n");
  assert.match(texto, /HC1/);
  assert.match(texto, /custo fixo \+\-1735 ms/);
  assert.match(texto, /custo por token novo \+\-822\.\d ms/);
  assert.doesNotMatch(texto, /undefined|NaN/);
});

test("--raciocinio vazio ou so de espacos sai com exit 1 e mensagem propria, sem cair no padrao", () => {
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-raciocinio-vazio-"));
  try {
    for (const vazio of ["", "   "]) {
      const r = spawnSync(process.execPath, [
        ferramenta, "--provedor", "local", "--max", "1", "--estrategias", "sem-trechos",
        "--saida", saida, "--raciocinio", vazio,
      ], { encoding: "utf8", timeout: 20000, env: { ...process.env, LOCAL_BASE: "http://127.0.0.1:9/v1" } });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /falta o nivel de raciocinio em --raciocinio/);
    }
    assert.deepEqual(readdirSync(saida), []);
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("--raciocinio nenhum (qualquer caixa) sai com exit 1 e manda usar none", () => {
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-raciocinio-nenhum-"));
  try {
    for (const nenhum of ["nenhum", "NENHUM", "Nenhum"]) {
      const r = spawnSync(process.execPath, [
        ferramenta, "--provedor", "local", "--max", "1", "--estrategias", "sem-trechos",
        "--saida", saida, "--raciocinio", nenhum,
      ], { encoding: "utf8", timeout: 20000, env: { ...process.env, LOCAL_BASE: "http://127.0.0.1:9/v1" } });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /use --raciocinio none para pedir ao provedor que desligue o raciocinio; com --modelo e sem --raciocinio o campo ja nao vai/);
    }
    assert.deepEqual(readdirSync(saida), []);
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("--raciocinio aparece no cabecalho, na coluna raciocinio e no nome do arquivo; sem ele diz nenhum", async () => {
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-"));
  try {
    await comServidorFalso(async (porta) => {
      const env = { LOCAL_BASE: `http://127.0.0.1:${porta}/v1` };
      const com = await rodar(["--max", "1", "--estrategias", "sem-trechos", "--raciocinio", "low",
        "--saida", saida, "--limite-ms", "5000"], env);
      assert.equal(com.status, 0, com.err);
      assert.match(com.out, /\| raciocinio low \|/);
      const sem = await rodar(["--max", "1", "--estrategias", "sem-trechos", "--saida", saida, "--limite-ms", "5000"], env);
      assert.equal(sem.status, 0, sem.err);
      assert.match(sem.out, /\| raciocinio nenhum \|/);
    });
    const nomes = readdirSync(saida);
    assert.equal(nomes.length, 2);
    const nomeCom = nomes.find((n) => /-low-/.test(n));
    assert.match(nomeCom, /^contexto-local-qwen2\.5-1\.5b-instruct-low-\d{4}-\d\d-\d\d-\d{6}\.csv$/);
    assert.equal(readFileSync(path.join(saida, nomeCom), "utf8").split("\n")[1].split(",")[4], "low");
    const nomeSem = nomes.find((n) => n !== nomeCom);
    assert.match(nomeSem, /^contexto-local-qwen2\.5-1\.5b-instruct-\d{4}-\d\d-\d\d-\d{6}\.csv$/);
    assert.equal(readFileSync(path.join(saida, nomeSem), "utf8").split("\n")[1].split(",")[4], "nenhum");
  } finally {
    rmSync(saida, { recursive: true, force: true });
  }
});

test("CLI: 429 no aquecimento aparece no log de espera e no cabecalho, e a rodada termina", async () => {
  // servidor que recusa as duas primeiras chamadas (o aquecimento) com retry-after 0
  let pedidos = 0;
  const srv = http.createServer((req, res) => {
    req.resume();
    req.on("end", () => {
      pedidos++;
      if (pedidos <= 2) { res.writeHead(429, { "retry-after": "0" }); res.end("limite"); return; }
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: "ola" } }] })}\n\n`);
      res.write(`data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: pedidos === 3 ? 40 : 300, completion_tokens: 1 } })}\n\n`);
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
  const saida = mkdtempSync(path.join(tmpdir(), "contexto-429-"));
  try {
    const r = await rodar(["--max", "1", "--estrategias", "sem-trechos", "--saida", saida, "--limite-ms", "5000"],
      { LOCAL_BASE: `http://127.0.0.1:${srv.address().port}/v1` });
    assert.equal(r.status, 0, r.err);
    assert.ok(r.out.includes(`limite de taxa (429): espera de 0 s, repeticao 1 de ${REPETICOES_429}`), r.out);
    assert.ok(r.out.includes(`repeticao 2 de ${REPETICOES_429}`), r.out);
    assert.match(r.out, /repeticoes do aquecimento por limite de taxa 2/);
  } finally {
    srv.close();
    rmSync(saida, { recursive: true, force: true });
  }
});
