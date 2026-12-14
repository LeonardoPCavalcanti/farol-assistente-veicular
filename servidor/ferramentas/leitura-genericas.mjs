// Leva ao registro a leitura das respostas dos modelos locais nas perguntas
// genericas (dados/sondas/leitura-genericas.csv), classe por classe e braco
// por braco (docs/rodadas/planos/2026-11-27-modelo-local-maior.md).
//   node ferramentas/leitura-genericas.mjs            todos os bracos
//   node ferramentas/leitura-genericas.mjs M3l M4g    so esses (os outros ja estao no registro)
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { registrar } from "./comum.mjs";

const CLASSES = ["certa", "parcial", "errada", "degenerada"];
const aqui = path.dirname(fileURLToPath(import.meta.url));
const linhas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/leitura-genericas.csv"), "utf8"));
const estranha = linhas.find((l) => !CLASSES.includes(l.classe));
if (estranha) { console.error(`classe desconhecida em ${estranha.id}/${estranha.braco}: ${estranha.classe}`); process.exit(1); }
const medidas = [];
const pedidos = process.argv.slice(2);
for (const braco of [...new Set(linhas.map((l) => l.braco))].filter((b) => !pedidos.length || pedidos.includes(b))) {
  const dele = linhas.filter((l) => l.braco === braco);
  for (const c of CLASSES) {
    const n = dele.filter((l) => l.classe === c).length;
    medidas.push({ metrica: `${braco}/${c}`, acertos: n, total: dele.length, valor: n / dele.length });
    console.log(`${braco.padEnd(4)} ${c.padEnd(11)} ${n}/${dele.length}`);
  }
}
await registrar("leitura-genericas", { conjunto: "sondas",
  config: { arquivo: "dados/sondas/leitura-genericas.csv", referencia: "dados/sondas/genericas-referencia.csv", limiar: 0.1, leitores: 1 }, medidas });
