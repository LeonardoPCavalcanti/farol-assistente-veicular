import test from "node:test";
import assert from "node:assert/strict";
import { resumir } from "../ferramentas/marco-2.mjs";

const item = (caso, extra) => ({ caso, roteamento: true, recusaOk: null, simboloOk: null, alerta: false, ...extra });

test("o resumo conta roteamento por dominio, simbolo, recusa e alerta", () => {
  const m = resumir([
    item({ dominio_esperado: "simbolos", alerta_esperado: "nao prosseguir" }, { simboloOk: true, alerta: true }),
    item({ dominio_esperado: "simbolos", alerta_esperado: "" }, { simboloOk: false, alerta: true }),
    item({ dominio_esperado: "nenhum", alerta_esperado: "" }, { roteamento: false, recusaOk: false }),
  ]);
  assert.deepEqual(m.roteamento, [2, 3]);
  assert.deepEqual(m.simbolos, [2, 2]);
  assert.deepEqual(m.simbolo_correto, [1, 2]);
  assert.deepEqual(m.recusa_fora_de_escopo, [0, 1]);
  assert.deepEqual(m.alerta_esperado_dado, [1, 1]);
  assert.deepEqual(m.falso_alarme, [1, 2]);
});

test("os estratos de pista so existem para manual e fora de escopo que tenham a coluna", () => {
  const m = resumir([
    item({ dominio_esperado: "manual", alerta_esperado: "", pista: "sim" }, { roteamento: false }),
    item({ dominio_esperado: "manual", alerta_esperado: "", pista: "nao" }),
    item({ dominio_esperado: "nenhum", alerta_esperado: "", pista: "sim" }, { recusaOk: true }),
    item({ dominio_esperado: "simbolos", alerta_esperado: "", pista: "sim" }, { simboloOk: true }),
    item({ dominio_esperado: "manual", alerta_esperado: "" }),
  ]);
  assert.deepEqual(m.manual_com_pista, [0, 1]);
  assert.deepEqual(m.manual_sem_pista, [1, 1]);
  assert.deepEqual(m.recusa_com_pista, [1, 1]);
  assert.equal(m.recusa_sem_pista, undefined);
});
