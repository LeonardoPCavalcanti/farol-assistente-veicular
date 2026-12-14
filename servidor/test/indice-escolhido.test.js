import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { configComIndice } from "../ferramentas/comum.mjs";

const raiz = fileURLToPath(new URL("..", import.meta.url));
function arquivos(ambiente) {
  const saida = execFileSync(process.execPath, ["-e",
    "import('./src/config.js').then(m => console.log(m.config.indiceArquivo + ' ' + m.config.vetoresArquivo))"],
    { cwd: raiz, env: { ...process.env, INDICE: "", VETORES: "", ...ambiente }, encoding: "utf8" });
  return saida.trim();
}

test("sem variavel o servidor le o indice e os vetores das medidas anteriores", () => {
  const limpo = { ...process.env }; delete limpo.INDICE; delete limpo.VETORES;
  const saida = execFileSync(process.execPath, ["-e",
    "import('./src/config.js').then(m => console.log(m.config.indiceArquivo + ' ' + m.config.vetoresArquivo))"],
    { cwd: raiz, env: limpo, encoding: "utf8" }).trim();
  assert.equal(saida, "indice.json vetores.json");
});

test("INDICE e VETORES trocam a extracao sem tocar no padrao", () => {
  assert.equal(arquivos({ INDICE: "indice-v2.json", VETORES: "vetores-v2.json" }), "indice-v2.json vetores-v2.json");
});

test("a linha do registro so ganha o nome do indice quando ele nao e o padrao", () => {
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual" }), { llm: false });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", INDICE: "indice.json" }), { llm: false });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", INDICE: "indice-v2.json" }), { llm: false, indice: "indice-v2.json" });
});
