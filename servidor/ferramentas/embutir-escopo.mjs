// Embute os exemplos do porteiro de escopo
// (docs/rodadas/planos/2026-11-27-porteiro-de-escopo.md).
//   python ferramentas/embeddings-local.py        # noutro terminal
//   node ferramentas/embutir-escopo.mjs
//
// Le dados/escopo/exemplos.csv e grava dados/escopo/vetores-escopo.json. Cada
// exemplo e normalizado (src/busca/escopo.js) e embutido como consulta, do
// mesmo jeito que a pergunta sera em uso. O provedor e sempre o local.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config } from "../src/config.js";
import { criarProvedorEmbeddings } from "../src/busca/vetorial.js";
import { normalizarParaEscopo } from "../src/busca/escopo.js";
import { lerCsv } from "./medicao.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const exemplos = lerCsv(await readFile(path.join(aqui, "../dados/escopo/exemplos.csv"), "utf8"));
const provedor = criarProvedorEmbeddings(config.embeddings.local);
const LOTE = 16;
const saida = [];
for (let i = 0; i < exemplos.length; i += LOTE) {
  const fatia = exemplos.slice(i, i + LOTE);
  const vs = await provedor.embutir(fatia.map((e) => normalizarParaEscopo(e.pergunta)), "query");
  fatia.forEach((e, j) => saida.push({ id: e.id, classe: e.classe, vetor: Array.from(vs[j], (x) => Number(x.toFixed(6))) }));
}
const contagem = {};
for (const e of saida) contagem[e.classe] = (contagem[e.classe] ?? 0) + 1;
await writeFile(path.join(aqui, "../dados/escopo/vetores-escopo.json"), JSON.stringify({
  modelo: config.embeddings.local.modelo,
  papel: "query",
  normalizacao: "minusculas, sem acento, sem pontuacao",
  total: saida.length,
  exemplos: saida,
}), "utf8");
console.log(`exemplos embutidos: ${saida.length}`, contagem);
