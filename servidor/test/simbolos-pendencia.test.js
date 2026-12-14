// A pergunta de volta do dominio de simbolos devolve uma pendencia, e a
// pendencia guardada restringe a escolha no turno seguinte. As frases aqui sao
// de teste, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url)));
const d = criarDominioSimbolos(
  await ler("simbolos.json"),
  await ler("aparencia.json"),
  await ler("orientacao.json")
);

test("pedido de descricao abre pendencia", async () => {
  const r = await d.responder("acendeu uma luz amarela", {});
  assert.deepEqual(r.pendencia, {
    dominio: "simbolos",
    pergunta: "acendeu uma luz amarela",
    cor: "amarelo",
    candidatos: null,
  });
});

test("fala juntada identifica o pneu", async () => {
  const r = await d.responder("acendeu uma luz amarela parece um pneu", {});
  assert.equal(r.simbolo.id, 20);
  assert.equal(r.ambiguo, false);
  assert.equal(r.pendencia, undefined);
});

test("duas luzes abrem pendencia com candidatos", async () => {
  const r = await d.responder("apareceu uma luz amarela de carro derrapando", {});
  assert.equal(r.ambiguo, true);
  assert.deepEqual(r.pendencia.candidatos, [12, 13]);
});

test("candidatos restringem a escolha", async () => {
  const r = await d.responder("apareceu uma luz amarela de carro derrapando a que tem OFF escrito", {
    extras: { pendencia: { dominio: "simbolos", candidatos: [12, 13] } },
  });
  assert.equal(r.simbolo.id, 13);
  for (const c of r.candidatos) assert.ok([12, 13].includes(c.id));
});

test("resposta identificada nao abre pendencia", async () => {
  const r = await d.responder("acendeu uma luz amarela de abs", {});
  assert.equal(r.suportada, true);
  assert.equal(r.ambiguo, false);
  assert.equal(r.pendencia, undefined);
});

// Sem restricao esta fala vence no id 20 (pneu), fora da lista; com a lista
// o vencedor muda, entao a restricao e quem decide.
const FALA_DO_PNEU = "luz amarela de carro derrapando parece um pneu";

test("a restricao muda o vencedor quando o melhor esta fora da lista", async () => {
  const livre = await d.responder(FALA_DO_PNEU, {});
  assert.equal(livre.simbolo.id, 20);
  const r = await d.responder(FALA_DO_PNEU, {
    extras: { pendencia: { dominio: "simbolos", candidatos: [12, 13] } },
  });
  assert.ok([12, 13].includes(r.simbolo.id));
  for (const c of r.candidatos) assert.ok([12, 13].includes(c.id));
});

test("pendencia de outro dominio e ignorada", async () => {
  const r = await d.responder(FALA_DO_PNEU, {
    extras: { pendencia: { dominio: "manual", candidatos: [12, 13] } },
  });
  assert.equal(r.simbolo.id, 20);
});
