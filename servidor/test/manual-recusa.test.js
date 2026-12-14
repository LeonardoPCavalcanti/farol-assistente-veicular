// Recusa do proprio LLM (29/10): o texto "Nao encontrei isso no manual do
// carro." saia com fonte "manual, pagina 204 e 211", e a tela citava a pagina
// de uma resposta que diz nao ter achado nada. As perguntas sao de teste, nao
// do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioManual } from "../src/dominios/manual.js";
import { SISTEMA } from "../src/dominios/contexto-manual.js";
import { conduzirTurno } from "../src/conversa/turno.js";
import { criarDialogo } from "../src/conversa/dialogo.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { Cronometro, Marco } from "../src/telemetria/cronometro.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const indice = await ler("indice.json");
const vocabulario = await ler("vocabulario.json");
const PERGUNTA = "Qual a capacidade do tanque de combustível?";

const llmQueDiz = (...pedacos) => ({
  async *responder() { for (const p of pedacos) yield p; },
});

async function drenar(r) {
  let texto = "";
  for await (const p of r.fluxo) texto += p;
  return texto;
}

test("o prompt pede a mesma frase de recusa que o dominio reconhece", () => {
  assert.ok(SISTEMA.includes("Nao encontrei isso no manual do carro."));
});

test("recusa do LLM sai com fonte recusa, sem pagina", async () => {
  const m = criarDominioManual(indice, llmQueDiz("Não encontrei ", "isso no manual do carro."), vocabulario);
  const r = await m.responder(PERGUNTA, {});
  assert.match(r.fonte, /pagina/); // antes de drenar, ainda nao se sabe
  await drenar(r);
  assert.equal(r.fonte, "recusa");
});

test("recusa sem acento, sem ponto ou com espaco sobrando tambem conta", async () => {
  const m = criarDominioManual(indice, llmQueDiz("  Nao encontrei isso no manual do carro \n"), vocabulario);
  const r = await m.responder(PERGUNTA, {});
  await drenar(r);
  assert.equal(r.fonte, "recusa");
});

test("recusa seguida de resposta e tentativa: a pagina fica", async () => {
  const m = criarDominioManual(indice, llmQueDiz("Não encontrei isso no manual do carro, mas o tanque tem 52 litros."), vocabulario);
  const r = await m.responder(PERGUNTA, {});
  await drenar(r);
  assert.match(r.fonte, /^manual, pagina /);
});

test("a recusa chega ao protocolo pelo dialogo: fonte recusa e sem rotulo", async () => {
  const m = criarDominioManual(indice, llmQueDiz("Não encontrei isso no manual do carro."), vocabulario);
  const d = criarDialogo({ roteador: criarRoteador([m]), memoria: criarMemoriaDeSessao() });
  const saida = await d.responder("s1", PERGUNTA);
  assert.equal(saida.resultado.dominio, "manual");
  const msgs = [];
  const crono = new Cronometro("t1");
  crono.marcar(Marco.COMANDO_RECONHECIDO);
  await conduzirTurno({ resultado: saida.resultado, idTurno: "t1", rotulo: "Manual do carro", enviar: (x) => msgs.push(x), crono });
  const resposta = msgs.find((x) => x.tipo === "resposta");
  assert.equal(resposta.fonte, "recusa");
  assert.equal(resposta.rotulo, null);
  assert.equal(resposta.dominio, "manual");
});
