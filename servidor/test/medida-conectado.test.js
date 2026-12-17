// A recusa do modo conectado soma a do limiar (automatica) com a marca do autor
// nas que chegaram a um dominio; sem marca, o numero honesto e uma faixa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ferramenta = path.join(aqui, "../ferramentas/medida-conectado.mjs");
const dev = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const fora = dev.filter((c) => c.fora_de_escopo === "sim").map((c) => c.id);

// As duas primeiras fora de escopo chegam ao manual; o resto o limiar recusa.
async function montar(marcas) {
  const dir = await mkdtemp(path.join(tmpdir(), "conectado-"));
  const respostas = dev.map((c) => ({
    id: c.id, pergunta: c.pergunta, texto: "x",
    obtido: c.fora_de_escopo === "sim" ? (fora.indexOf(c.id) < 2 ? "manual" : "nenhum") : c.dominio_esperado,
  }));
  const nome = `respostas-dev-teste-${path.basename(dir)}.json`;
  await writeFile(path.join(dir, nome), JSON.stringify({ llm: { limiar: 0.1, busca: "lexical" }, respostas }), "utf8");
  if (marcas) await writeFile(path.join(dir, `recusas-${nome}`), JSON.stringify({ marcas }), "utf8");
  return path.join(dir, nome);
}
const rodar = (arquivo) => spawnSync(process.execPath, [ferramenta, "--congelado", arquivo], { encoding: "utf8", timeout: 20000 });

test("sem marca do Leo, a recusa sai como faixa: limiar ate limiar + as que chegaram", async () => {
  const r = rodar(await montar(null));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`${fora.length - 2} pelo limiar \\+ 0 no texto .* \\+ 2 sem marca -> faixa ${fora.length - 2} a ${fora.length} de ${fora.length}`));
  assert.match(r.stdout, /depende das marcas/);
});

test("com as marcas, a recusa fecha num numero", async () => {
  const r = rodar(await montar({ [fora[0]]: { marca: "recusou" }, [fora[1]]: { marca: "tentou" } }));
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, new RegExp(`= ${fora.length - 1}/${fora.length}`));
});

test("congelado sem todas as perguntas do dev e recusado, nao contado", async () => {
  const arquivo = await montar(null);
  const j = JSON.parse(await readFile(arquivo, "utf8"));
  j.respostas.pop();
  await writeFile(arquivo, JSON.stringify(j), "utf8");
  const r = rodar(arquivo);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /sem resposta valida/);
});
