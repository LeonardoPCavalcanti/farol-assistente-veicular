// Leitura da resposta do modelo de visao no painel simulado
// (ferramentas/visao-painel.mjs): so o JSON pedido conta, e numero fora do
// catalogo nao vira simbolo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerAcesas } from "../ferramentas/visao-painel.mjs";

test("le os ids do JSON pedido, ordenados e sem repeticao", () => {
  assert.deepEqual(lerAcesas('{"acesas": [11, 4, 4]}'), [4, 11]);
  assert.deepEqual(lerAcesas('{"acesas": []}'), []);
});

test("com texto em volta, vale o ultimo JSON da resposta", () => {
  assert.deepEqual(lerAcesas('Vejo o 3. Corrigindo: {"acesas": [3]} ... final: {"acesas": [2]}'), [2]);
});

test("numero fora de 1 a 35 e descartado; resposta sem o JSON e null, nao lista vazia", () => {
  assert.deepEqual(lerAcesas('{"acesas": [0, 36, 7, 2.5]}'), [7]);
  // null conta como formato invalido; [] seria "nenhuma luz acesa", outra resposta.
  assert.equal(lerAcesas("a luz de freio esta acesa"), null);
  assert.equal(lerAcesas(""), null);
});
