import { test } from "node:test";
import assert from "node:assert/strict";
import { criarRoteador } from "../src/dominios/roteador.js";
import { coberturaDaIntencao } from "../src/dominios/conect2ai.js";
import { tokenizar } from "../src/busca/lexical.js";

const manual = (cobertura_termos) => ({
  nome: "manual",
  responder: async () => ({ texto: "pagina", confianca: 0.1, suportada: true, cobertura_termos }),
});
const tele = (cobertura_termos) => ({
  nome: "conect2ai",
  responder: async () => ({ texto: "viagem", confianca: 1, suportada: true, cobertura_termos }),
});

test("sem a opcao, o dominio seguinte leva a pergunta mesmo explicando menos", async () => {
  const r = await criarRoteador([manual(0.8), tele(0.2)]).rotear("o freio ficou mole na conducao");
  assert.equal(r.dominio, "conect2ai");
});

test("com reivindicacao, quem explica menos que o anterior nao leva: vira recusa com motivo", async () => {
  const r = await criarRoteador([manual(0.8), tele(0.2)], "especificidade", { reivindicacao: true })
    .rotear("o freio ficou mole na conducao");
  assert.equal(r.dominio, null);
  assert.equal(r.resposta.fonte, "recusa");
  assert.match(r.motivo, /reivindicada: conect2ai/);
  assert.deepEqual(r.tentados, ["manual", "conect2ai"]);
});

test("com reivindicacao, quem explica pelo menos o mesmo leva", async () => {
  const igual = await criarRoteador([manual(0.5), tele(0.5)], "especificidade", { reivindicacao: true }).rotear("x");
  assert.equal(igual.dominio, "conect2ai");
  const sem = await criarRoteador([manual(undefined), tele(0.1)], "especificidade", { reivindicacao: true }).rotear("x");
  assert.equal(sem.dominio, "conect2ai");
});

test("a cobertura do conect2ai conta so os termos do vocabulario da intencao", () => {
  const p = "o freio ficou mole durante a conducao";
  const n = tokenizar(p).length;
  assert.equal(coberturaDaIntencao(p, "comportamento", "palavra"), 1 / n);
  assert.equal(coberturaDaIntencao("resumo da ultima viagem", "resumo", "palavra"), 1);
  assert.equal(coberturaDaIntencao("", "resumo"), 0);
});
