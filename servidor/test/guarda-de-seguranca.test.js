import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRoteador } from "../src/dominios/roteador.js";
import { citaCasoDeParada } from "../src/dominios/manual.js";

const manual = (reivindica) => ({
  nome: "manual",
  responder: async () => ({ texto: "pagina", confianca: 0.1, suportada: true, reivindica }),
});
const tele = { nome: "conect2ai", responder: async () => ({ texto: "viagem", confianca: 1, suportada: true }) };

test("sem a guarda, o dominio seguinte leva a pergunta reivindicada", async () => {
  const r = await criarRoteador([manual(true), tele]).rotear("x");
  assert.equal(r.dominio, "conect2ai");
});

test("com a guarda, a pergunta reivindicada abaixo do limiar vira recusa e o seguinte nem e tentado", async () => {
  const r = await criarRoteador([manual(true), tele], "especificidade", { guardaDeSeguranca: true }).rotear("x");
  assert.equal(r.dominio, null);
  assert.equal(r.resposta.fonte, "recusa");
  assert.match(r.motivo, /guarda de manual/);
  assert.deepEqual(r.tentados, ["manual"]);
});

test("com a guarda, a pergunta nao reivindicada segue como hoje", async () => {
  const r = await criarRoteador([manual(false), tele], "especificidade", { guardaDeSeguranca: true }).rotear("x");
  assert.equal(r.dominio, "conect2ai");
});

test("o manual reivindica pelo componente de caso de parada, nao por palavra generica", () => {
  assert.equal(citaCasoDeParada("o freio ficou mole"), true);
  assert.equal(citaCasoDeParada("acendeu a luz do óleo"), true);
  assert.equal(citaCasoDeParada("como foi minha ultima viagem"), false);
  assert.equal(citaCasoDeParada("o nivel do sistema esta baixo"), false);
});
