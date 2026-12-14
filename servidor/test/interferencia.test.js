import { test } from "node:test";
import assert from "node:assert/strict";
import { intencaoDe } from "../src/dominios/conect2ai.js";
import { carregarDados, montarRoteador } from "../src/montagem.js";

test("casamento por palavra nao casa pedaco de palavra; por substring casa", () => {
  assert.equal(intencaoDe("para que serve a tampa de plastico"), "resumo");
  assert.equal(intencaoDe("para que serve a tampa de plastico", "palavra"), null);
  assert.equal(intencaoDe("como foi minha ultima viagem", "palavra"), "resumo");
  assert.equal(intencaoDe("estou dirigindo bem", "palavra"), "comportamento");
});

test("a ordem do roteador segue a opcao: manual antes ou depois do conect2ai", async () => {
  const dados = await carregarDados();
  const antes = montarRoteador(dados, null, null, { manualAntesDoConect2ai: false });
  const depois = montarRoteador(dados, null, null, { manualAntesDoConect2ai: true });
  assert.deepEqual(antes.dominios, ["simbolos", "conect2ai", "manual"]);
  assert.deepEqual(depois.dominios, ["simbolos", "manual", "conect2ai"]);
});
