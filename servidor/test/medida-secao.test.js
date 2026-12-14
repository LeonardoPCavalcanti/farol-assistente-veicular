// Previsao 1 da rodada 4 pelo texto, sem juiz.
import { test } from "node:test";
import assert from "node:assert/strict";
import { g038DizParafusosEMacaco } from "../ferramentas/medida-secao.mjs";

test("previsao 1 so confirma com as duas acoes ditas", () => {
  assert.equal(g038DizParafusosEMacaco("Primeiro, solte os parafusos. Depois, posicione o macaco."), true);
  assert.equal(g038DizParafusosEMacaco("Pare o carro, puxe o freio e desligue o motor."), false);
  assert.equal(g038DizParafusosEMacaco("Posicione o macaco no ponto de apoio."), false);
  assert.equal(g038DizParafusosEMacaco(undefined), false);
});
