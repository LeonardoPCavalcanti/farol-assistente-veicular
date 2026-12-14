import test from "node:test";
import assert from "node:assert/strict";
import { mcnemarMidP } from "../ferramentas/mcnemar-mid-p.mjs";
import { mcnemarExato } from "../ferramentas/proporcoes.mjs";

test("mid-p desconta metade da probabilidade do valor observado", () => {
  // b 0, c 5: exato = 2 * 1/32 = 0,0625; mid-p = 2 * (1/32)/2 = 0,03125.
  assert.equal(mcnemarExato(0, 5), 0.0625);
  assert.equal(mcnemarMidP(0, 5), 0.03125);
  // b 2, c 8: exato = 2 * (1 + 10 + 45)/1024; mid-p = 2 * (1 + 10 + 22,5)/1024.
  assert.ok(Math.abs(mcnemarMidP(2, 8) - (2 * 33.5) / 1024) < 1e-12);
});

test("mid-p e simetrico, nunca passa do exato e vale 1 sem discordantes", () => {
  assert.equal(mcnemarMidP(0, 0), 1);
  assert.equal(mcnemarMidP(3, 7), mcnemarMidP(7, 3));
  for (let b = 0; b <= 10; b++) for (let c = 0; c <= 10; c++) {
    assert.ok(mcnemarMidP(b, c) <= mcnemarExato(b, c) + 1e-12, `b ${b} c ${c}`);
  }
  // Empate perfeito: as duas metades somam 1, como no exato.
  assert.equal(mcnemarMidP(4, 4), 1);
});
