import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo } from "../src/conversa/dialogo.js";

// Dominio falso que pergunta a cor, e depois, com a pergunta juntada,
// estreita para duas luzes com alerta. A fala da cor sozinha so rende o
// pedido generico de desenho (plano 2026-11-05-alerta-em-dois-turnos).
const PEND = { dominio: "luzes", pergunta: "o fluido de freio esta baixo", pediuCor: true };
const luzes = {
  nome: "luzes",
  async responder(q) {
    if (q === "o fluido de freio esta baixo") {
      return { texto: "vermelha ou verde?", confianca: 0.5, suportada: true, ambiguo: true, pendencia: PEND };
    }
    if (q === "o fluido de freio esta baixo é vermelha") {
      return { texto: "uma de duas luzes", confianca: 0.5, suportada: true, ambiguo: true, alerta: "Pare.",
        pendencia: { ...PEND, candidatos: [2, 3] } };
    }
    if (q === "é vermelha") {
      return { texto: "varias luzes vermelhas, como e o desenho?", confianca: 0.5, suportada: true, ambiguo: true,
        pendencia: { dominio: "luzes", pergunta: q } };
    }
    return { suportada: false };
  },
};

test("a pergunta de volta da juntada, mais estreita e com alerta, ganha do pedido generico da fala sozinha", async () => {
  const dialogo = criarDialogo({ roteador: criarRoteador([luzes]), memoria: criarMemoriaDeSessao() });
  const t1 = await dialogo.responder("s", "o fluido de freio esta baixo");
  assert.equal(t1.abriu_pendencia, true);
  const t2 = await dialogo.responder("s", "é vermelha");
  assert.equal(t2.resultado.resposta.texto, "uma de duas luzes");
  assert.equal(t2.resultado.resposta.alerta, "Pare.");
});

test("fala que e pergunta nova de outro dominio continua indo para ele", async () => {
  const outro = { nome: "outro", responder: async (q) => (q === "como abro o capo" ?
    { texto: "pagina 10", confianca: 0.9, suportada: true } : { suportada: false }) };
  const dialogo = criarDialogo({ roteador: criarRoteador([luzes, outro]), memoria: criarMemoriaDeSessao() });
  await dialogo.responder("s", "o fluido de freio esta baixo");
  const t2 = await dialogo.responder("s", "como abro o capo");
  assert.equal(t2.resultado.dominio, "outro");
});
