// Quem clona o repositorio publico nao recebe o indice do manual (o texto e da
// Volkswagen). Sem ele, o servidor parava com um ENOENT cru e a pessoa nao
// sabia o que fazer. O erro tem de dizer o arquivo e o comando que o gera.
import { test } from "node:test";
import assert from "node:assert/strict";
import { carregarIndice } from "../src/montagem.js";

test("indice ausente: o erro diz o arquivo e manda rodar npm run indexar", async () => {
  const semArquivo = async () => {
    const e = new Error("ENOENT: no such file or directory");
    e.code = "ENOENT";
    throw e;
  };
  await assert.rejects(carregarIndice("indice.json", semArquivo), (e) => {
    assert.match(e.message, /dados\/indice\.json/);
    assert.match(e.message, /npm run indexar/);
    assert.match(e.message, /manual-polo-2019\.pdf/);
    return true;
  });
});

test("indice presente: devolve o que foi lido", async () => {
  const lido = await carregarIndice("indice.json", async () => ({ trechos: [1] }));
  assert.deepEqual(lido, { trechos: [1] });
});

test("outro erro de leitura passa sem ser trocado", async () => {
  const quebrado = async () => { throw new SyntaxError("JSON ruim"); };
  await assert.rejects(carregarIndice("indice.json", quebrado), SyntaxError);
});
