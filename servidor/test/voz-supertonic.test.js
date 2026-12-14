import test from "node:test";
import assert from "node:assert/strict";
import { criarVozSupertonic } from "../src/provedores/voz-supertonic.js";
import { wav } from "../ferramentas/amostras-de-voz.mjs";

function falso(taxaDoWav = 44100, status = 200) {
  const pedidos = [];
  const buscar = async (url, opcoes) => {
    pedidos.push({ url, corpo: JSON.parse(opcoes.body) });
    const corpo = wav(Buffer.from([1, 0, 2, 0, 3, 0]), taxaDoWav);
    return { ok: status === 200, status, arrayBuffer: async () => corpo.buffer.slice(corpo.byteOffset, corpo.byteOffset + corpo.byteLength) };
  };
  return { pedidos, buscar };
}

test("pede a frase em portugues, na voz escolhida, em WAV, e devolve so o PCM", async () => {
  const f = falso();
  const voz = criarVozSupertonic({ base: "http://x", voz: "F2", buscar: f.buscar });
  await voz.pronta;
  const partes = [];
  for await (const p of voz.sintetizar("Pare em local seguro.")) partes.push(p);
  assert.deepEqual([...partes[0]], [1, 0, 2, 0, 3, 0]);
  const ultimo = f.pedidos.at(-1);
  assert.equal(ultimo.url, "http://x/v1/tts");
  assert.deepEqual(ultimo.corpo, { text: "Pare em local seguro.", voice: "F2", lang: "pt", response_format: "wav" });
  assert.deepEqual(voz.formato, { codificacao: "pcm_s16le", taxa: 44100, canais: 1 });
});

test("taxa diferente da anunciada falha com o motivo, em vez de tocar em outra velocidade", async () => {
  const f = falso(24000);
  const voz = criarVozSupertonic({ base: "http://x", voz: "M1", buscar: f.buscar });
  await assert.rejects(async () => { for await (const _ of voz.sintetizar("oi")) ; }, /falou a 24000 Hz e o turno anuncia 44100 Hz/);
});

test("erro HTTP do servidor de voz vira erro com o status", async () => {
  const f = falso(44100, 503);
  const voz = criarVozSupertonic({ base: "http://x", voz: "M1", buscar: f.buscar });
  await assert.rejects(async () => { for await (const _ of voz.sintetizar("oi")) ; }, /supertonic \/v1\/tts: HTTP 503/);
});

test("depois de fechada nao sintetiza", async () => {
  const f = falso();
  const voz = criarVozSupertonic({ base: "http://x", voz: "M1", buscar: f.buscar });
  await voz.pronta;
  voz.fechar();
  await assert.rejects(async () => { for await (const _ of voz.sintetizar("oi")) ; }, /voz supertonic fechada/);
});
