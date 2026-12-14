// Agregados de ferramentas/medicao.mjs que o avaliar nao imprime, mas a
// ablacao sim. Linhas de resultado montadas a mao, sem roteador.
import { test } from "node:test";
import assert from "node:assert/strict";
import { agregar } from "../ferramentas/medicao.mjs";

const linha = (id, extra) => ({
  id, dominio_esperado: "manual", variante_de: "", simboloOk: null, recusaOk: null, ms: 0,
  fonte_canonica: "manual p.10", roteamento: true, paginaOk: null, paginaPerto: null, ...extra,
});

test("pagina com denominador fixo: toda pergunta com fonte canonica, nao roteada conta como erro", () => {
  const resultados = [
    linha("a", { paginaOk: true, paginaPerto: true }),
    linha("b", { paginaOk: false, paginaPerto: true }),
    // Nao roteada: a condicional nem a pontua, a fixa conta como erro.
    linha("c", { roteamento: false }),
    // Roteada para o dominio errado, com pagina que por acaso bate.
    linha("d", { roteamento: false, paginaOk: true, paginaPerto: true }),
    linha("e", { fonte_canonica: "a confirmar" }),
    linha("f", { fonte_canonica: "" }),
  ];
  const ag = agregar(resultados);
  assert.deepEqual(ag.paginaExata, { acertos: 2, total: 3, pct: 67 });
  assert.deepEqual(ag.paginaExataFixa, { acertos: 1, total: 4, pct: 25 });
  assert.deepEqual(ag.paginaPertoFixa, { acertos: 2, total: 4, pct: 50 });
});
