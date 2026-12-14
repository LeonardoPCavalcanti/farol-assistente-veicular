// Valores de referencia: Wilson conferido contra binom.wilson do R (pacote
// binom), McNemar exato pela binomial na mao, Connor pela formula do artigo.
import { test } from "node:test";
import assert from "node:assert/strict";
import { wilson, mcnemarExato, discordantes, tamanhoMcNemar } from "../ferramentas/proporcoes.mjs";

const perto = (a, b, tol = 5e-4) => assert.ok(Math.abs(a - b) < tol, `${a} != ${b}`);

test("wilson: casos de referencia e bordas", () => {
  const a = wilson(5, 10); perto(a.baixo, 0.2366); perto(a.alto, 0.7634);
  const b = wilson(0, 10); assert.equal(b.baixo, 0); perto(b.alto, 0.2775);
  const c = wilson(13, 15); perto(c.baixo, 0.6212); perto(c.alto, 0.9626);
  const d = wilson(10, 10); perto(d.baixo, 0.7225); assert.equal(d.alto, 1);
  assert.equal(wilson(0, 0), null);
});

test("mcnemar exato: binomial bicaudal sobre os discordantes", () => {
  assert.equal(mcnemarExato(0, 0), 1);
  perto(mcnemarExato(0, 3), 0.25);
  perto(mcnemarExato(3, 0), 0.25);
  perto(mcnemarExato(0, 6), 0.03125);
  perto(mcnemarExato(1, 6), 0.125);
  assert.equal(mcnemarExato(2, 2), 1);
});

test("discordantes por pergunta", () => {
  assert.deepEqual(discordantes([true, true, false, false], [true, false, true, false]), { b: 1, c: 1, n: 4 });
  // assimetrico: b e so o primeiro braco, c so o segundo
  assert.deepEqual(discordantes([true, true, true], [false, false, true]), { b: 2, c: 0, n: 3 });
  assert.throws(() => discordantes([true], []));
});

test("tamanho de amostra de Connor", () => {
  assert.equal(tamanhoMcNemar(0.2, 0.05), 85);
  assert.equal(tamanhoMcNemar(0.1, 0.1), Infinity);
});
