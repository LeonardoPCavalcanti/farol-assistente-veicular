import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRoteador } from "../src/dominios/roteador.js";

const fraco = { nome: "manual", responder: async () => ({ texto: "x", confianca: 0.05, suportada: true, alerta: "Pare." }) };
const ladrao = { nome: "conect2ai", responder: async () => ({ texto: "viagem", confianca: 1, suportada: true }) };

test("sem a opcao, o dominio seguinte leva a pergunta e o alerta some", async () => {
  const r = await criarRoteador([fraco, ladrao]).rotear("o motor esquentou");
  assert.equal(r.dominio, "conect2ai");
  assert.equal(r.resposta.alerta, undefined);
});

test("com alertaNaRecusa, o alerta abaixo do limiar barra o seguinte e vai na recusa", async () => {
  const r = await criarRoteador([fraco, ladrao], "especificidade", { alertaNaRecusa: true }).rotear("o motor esquentou");
  assert.equal(r.dominio, null);
  assert.equal(r.resposta.fonte, "recusa");
  assert.equal(r.resposta.alerta, "Pare.");
  assert.deepEqual(r.tentados, ["manual"]);
});
