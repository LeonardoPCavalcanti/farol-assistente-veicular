// A bancada le o /saude antes e depois da rodada e grava a busca que rodou,
// nao a configurada (defeito de 31/10: "hibrido" gravado numa rodada lexical).
import { test } from "node:test";
import assert from "node:assert/strict";
import { buscaEfetiva } from "../ferramentas/comum.mjs";

const saude = (feitas, quedas) => ({ busca: "hibrido (multilingual-e5-small)", busca_vetorial: { feitas, quedas } });

test("sem queda na rodada, a busca e a configurada", () => {
  assert.equal(buscaEfetiva(saude(3, 1), saude(27, 1)), "hibrido (multilingual-e5-small)");
});

test("queda durante a rodada entra no rotulo com a contagem da rodada", () => {
  assert.equal(buscaEfetiva(saude(0, 0), saude(0, 24)), "lexical (hibrido configurado, 24 de 24 buscas caidas)");
  assert.equal(buscaEfetiva(saude(5, 0), saude(25, 4)), "hibrido (multilingual-e5-small), 4 de 24 buscas caidas para lexical");
});

test("servidor sem a contagem e lexical passam como estao", () => {
  assert.equal(buscaEfetiva({ busca: "hibrido (x)" }, { busca: "hibrido (x)" }), "hibrido (x), sem contagem de quedas");
  assert.equal(buscaEfetiva({ busca: "lexical", busca_vetorial: { feitas: 0, quedas: 0 } }, { busca: "lexical", busca_vetorial: { feitas: 0, quedas: 0 } }), "lexical");
});

// A curva com --hibrido conferia o vetorial so no comeco; queda no meio da
// grade virava coluna lexical rotulada de hibrida. Agora ela soma as quedas
// dos dominios no fim e recusa a rodada.
import { quedasDoVetorial } from "../ferramentas/comum.mjs";

test("quedas do vetorial somam os dominios que contam e ignoram os que nao contam", () => {
  const doms = [{ nome: "simbolos" }, { nome: "manual", buscaVetorial: { feitas: 10, quedas: 0 } }, { nome: "manual", buscaVetorial: { feitas: 3, quedas: 2 } }];
  assert.equal(quedasDoVetorial(doms), 2);
  assert.equal(quedasDoVetorial([{ nome: "simbolos" }]), 0);
});
