import test from "node:test";
import assert from "node:assert/strict";
import { acertoDaBusca } from "../ferramentas/sondas-genericas-busca.mjs";

test("acerta no primeiro quando a pagina do primeiro trecho esta na referencia", () => {
  assert.deepEqual(acertoDaBusca([150, 12, 13, 14], "150 249"), { primeiro: true, entreQuatro: true });
});

test("acerta entre os quatro sem acertar no primeiro", () => {
  assert.deepEqual(acertoDaBusca([12, 13, 249, 14], "150 249"), { primeiro: false, entreQuatro: true });
});

test("nenhuma pagina da referencia entre os trechos e erro nos dois", () => {
  assert.deepEqual(acertoDaBusca([12, 13, 14, 15], "150 249"), { primeiro: false, entreQuatro: false });
});

test("so os quatro primeiros trechos contam, e busca vazia e erro", () => {
  assert.deepEqual(acertoDaBusca([1, 2, 3, 4, 150], "150"), { primeiro: false, entreQuatro: false });
  assert.deepEqual(acertoDaBusca([], "150"), { primeiro: false, entreQuatro: false });
});

test("referencia sem pagina lanca: a pergunta nao devia estar na medida", () => {
  assert.throws(() => acertoDaBusca([1], ""), /referencia sem pagina/);
});
