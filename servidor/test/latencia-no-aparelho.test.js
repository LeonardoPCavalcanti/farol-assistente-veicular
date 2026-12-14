import test from "node:test";
import assert from "node:assert/strict";
import { repeticoes, medidasDoTurno, resumo } from "../ferramentas/latencia-no-aparelho.mjs";

const turno = (pergunta, dominio, aplicativo) => ({ pergunta, dominio, marcos: { aplicativo } });

test("cada aquecimento abre uma repeticao e sai da conta", () => {
  const reps = repeticoes([
    turno("solta antes do aquecimento", "manual", {}),
    turno("Aquecimento do farol", null, {}),
    turno("a", "manual", {}), turno("b", null, {}),
    turno("aquecimento do farol", null, {}),
    turno("c", "simbolos", {}),
  ]);
  assert.deepEqual(reps.map((r) => r.map((t) => t.pergunta)), [["a", "b"], ["c"]]);
});

test("ttfa e a diferenca ate o primeiro som, e sem o marco fica nulo", () => {
  const com = medidasDoTurno(turno("a", "manual", { pergunta_enviada_ms: 5, primeiro_som_ms: 471, primeira_parcial_ms: 86 }));
  assert.deepEqual(com, { ttfa: 466, parcial: 81, desfecho: "resposta", dominio: "manual" });
  const sem = medidasDoTurno(turno("b", null, { pergunta_enviada_ms: 0, primeira_parcial_ms: 89 }));
  assert.deepEqual(sem, { ttfa: null, parcial: 89, desfecho: "recusa", dominio: "nenhum" });
});

test("resumo ignora nulos e usa o percentil do projeto", () => {
  assert.deepEqual(resumo([100, null, 300, 200]), { n: 3, mediana: 200, p90: 280, min: 100, max: 300 });
  assert.equal(resumo([null]), null);
});
