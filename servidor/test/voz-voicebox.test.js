// Provedor de voz do Voicebox sobre um fetch falso (sem o aplicativo aberto).
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarVozVoicebox, pcmDoWav, PREFIXO_DO_PERFIL } from "../src/provedores/voz-voicebox.js";
import { criarVoz } from "../src/provedores/voz.js";

function wav(pcm, { taxa = 24000, canais = 1, bits = 16, formato = 1, tamanhoData = pcm.length } = {}) {
  const h = Buffer.alloc(44);
  h.write("RIFF", 0, "ascii"); h.writeUInt32LE(36 + pcm.length, 4); h.write("WAVE", 8, "ascii");
  h.write("fmt ", 12, "ascii"); h.writeUInt32LE(16, 16); h.writeUInt16LE(formato, 20); h.writeUInt16LE(canais, 22);
  h.writeUInt32LE(taxa, 24); h.writeUInt32LE(taxa * canais * bits / 8, 28); h.writeUInt16LE(canais * bits / 8, 32);
  h.writeUInt16LE(bits, 34); h.write("data", 36, "ascii"); h.writeUInt32LE(tamanhoData, 40);
  return Buffer.concat([h, pcm]);
}

const resposta = (corpo, status = 200) => ({
  ok: status < 400, status,
  json: async () => corpo,
  arrayBuffer: async () => { const b = Buffer.from(corpo); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); },
});

/** fetch falso: perfis em memoria e um gerador de WAV por frase. */
function voiceboxFalso({ perfis = [], gerar = () => resposta(wav(Buffer.from([1, 2, 3, 4]))) } = {}) {
  const chamadas = [];
  const buscar = async (url, opcoes = {}) => {
    const caminho = new URL(url).pathname;
    const corpo = opcoes.body ? JSON.parse(opcoes.body) : null;
    chamadas.push({ caminho, metodo: opcoes.method ?? "GET", corpo });
    if (caminho === "/profiles" && !opcoes.method) return resposta([...perfis]);
    if (caminho === "/profiles" && opcoes.method === "POST") {
      const p = { id: `p${perfis.length + 1}`, name: corpo.name };
      perfis.push(p);
      return resposta(p);
    }
    // Como o fetch de verdade: sinal ja abortado rejeita antes de sair.
    if (opcoes.signal?.aborted) throw opcoes.signal.reason;
    if (caminho === "/generate/stream") return gerar(corpo, opcoes);
    return resposta({}, 404);
  };
  return { buscar, chamadas, perfis };
}

test("pcmDoWav tira o cabecalho, le a taxa e aceita data com tamanho de fluxo", () => {
  const pcm = Buffer.from([1, 2, 3, 4, 5, 6]);
  assert.deepEqual(pcmDoWav(wav(pcm)), { taxa: 24000, pcm });
  assert.deepEqual(pcmDoWav(wav(pcm, { tamanhoData: 0xffffffff })).pcm, pcm);
  assert.deepEqual(pcmDoWav(wav(pcm, { tamanhoData: 0 })).pcm, pcm);
  assert.throws(() => pcmDoWav(wav(pcm, { canais: 2 })), /fora do formato/);
  assert.throws(() => pcmDoWav(wav(pcm, { formato: 3, bits: 32 })), /fora do formato/);
  assert.throws(() => pcmDoWav(Buffer.from("{\"erro\":1}")), /nao e WAV/);
});

test("voicebox: cria o perfil uma vez so, com o Kokoro em portugues, e reaproveita", async () => {
  const f = voiceboxFalso();
  const voz = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", buscar: f.buscar });
  // As frases do primeiro turno chegam enquanto o aquecimento ainda cria o perfil.
  const [, a, b] = await Promise.all([voz.pronta, voz.sintetizar("Uma.").next(), voz.sintetizar("Duas.").next()]);
  assert.deepEqual(a.value, Buffer.from([1, 2, 3, 4]));
  assert.deepEqual(b.value, Buffer.from([1, 2, 3, 4]));
  const criacoes = f.chamadas.filter((c) => c.caminho === "/profiles" && c.metodo === "POST");
  assert.equal(criacoes.length, 1);
  assert.deepEqual(criacoes[0].corpo, { name: PREFIXO_DO_PERFIL + "pf_dora", language: "pt", voice_type: "preset",
    preset_engine: "kokoro", preset_voice_id: "pf_dora", default_engine: "kokoro" });
  const geracoes = f.chamadas.filter((c) => c.caminho === "/generate/stream").map((c) => c.corpo);
  assert.deepEqual(geracoes.map((g) => g.text).sort(), ["Duas.", "Pronto.", "Uma."]);
  for (const g of geracoes) assert.deepEqual({ ...g, text: undefined }, { profile_id: "p1", language: "pt", engine: "kokoro", text: undefined });

  // Um servidor novo acha o perfil pelo nome e nao cria outro.
  const g = voiceboxFalso({ perfis: [{ id: "antigo", name: PREFIXO_DO_PERFIL + "pf_dora" }] });
  const voz2 = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", buscar: g.buscar });
  await voz2.pronta;
  assert.equal(g.chamadas.filter((c) => c.metodo === "POST" && c.caminho === "/profiles").length, 0);
  assert.equal(g.chamadas.find((c) => c.caminho === "/generate/stream").corpo.profile_id, "antigo");
});

test("voicebox: taxa diferente da anunciada e erro, nao ruido", async () => {
  const f = voiceboxFalso({ gerar: () => resposta(wav(Buffer.from([0, 0]), { taxa: 22050 })) });
  const voz = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", buscar: f.buscar });
  await assert.rejects(voz.pronta, /22050 Hz e o turno anuncia 24000 Hz/);
  await assert.rejects(voz.sintetizar("Oi.").next(), /22050 Hz/);
});

test("voicebox: frase que passa do limite rejeita com o motivo", async () => {
  const f = voiceboxFalso({
    gerar: (_c, opcoes) => new Promise((_ok, falha) => opcoes.signal.addEventListener("abort", () => falha(new Error("AbortError")))),
  });
  const voz = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", limiteMs: 30, buscar: f.buscar });
  await assert.rejects(voz.sintetizar("Oi.").next(), /passou do limite de 30 ms/);
  voz.fechar();
});

test("voicebox: frase cancelada pelo turno rejeita na hora", async () => {
  const f = voiceboxFalso({
    gerar: (_c, opcoes) => new Promise((_ok, falha) => opcoes.signal.addEventListener("abort", () => falha(new Error("AbortError")))),
  });
  const voz = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", limiteMs: 5000, buscar: f.buscar });
  const c = new AbortController();
  const p = voz.sintetizar("Oi.", { sinal: c.signal }).next();
  c.abort(new Error("turno cancelado"));
  await assert.rejects(p, /turno cancelado/);
  voz.fechar();
});

test("voicebox fechado: pronta rejeita sem derrubar o processo e a frase diz o motivo", async () => {
  const buscar = async () => { throw new Error("fetch failed: ECONNREFUSED"); };
  const voz = criarVoz("voicebox", { base: "http://127.0.0.1:1", buscar });
  assert.equal(voz.nome, "voicebox");
  assert.deepEqual(voz.formato, { codificacao: "pcm_s16le", taxa: 24000, canais: 1 });
  await assert.rejects(voz.pronta, /ECONNREFUSED/);
  await assert.rejects(voz.sintetizar("Oi.").next(), /ECONNREFUSED/);
  // HTTP de erro tambem chega com o status
  const f = voiceboxFalso({ gerar: () => resposta({}, 500) });
  const voz2 = criarVozVoicebox({ base: "http://vb", voz: "pf_dora", buscar: f.buscar });
  await assert.rejects(voz2.sintetizar("Oi.").next(), /HTTP 500/);
});
