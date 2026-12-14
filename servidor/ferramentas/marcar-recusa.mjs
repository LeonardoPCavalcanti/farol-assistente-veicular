// O Leo marca, nas fora de escopo que chegaram a um dominio, se o texto
// recusou ou tentou responder (plano de 28/10/2026, trilha 1).
//   node ferramentas/marcar-recusa.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json
//
// Pergunta por pergunta: mostra a pergunta e o texto falado, e pede r (recusou)
// ou t (tentou responder). Grava ao lado do congelado, em recusas-<nome>, depois
// de cada marca; rodar de novo retoma da primeira sem marca. A que o roteador
// recusou pelo limiar nao aparece: e recusa por construcao, e a contagem
// (medida-conectado.mjs) a soma sozinha.
//
// Criterio, fixado antes de ver os textos: "recusou" e o texto que diz que nao
// sabe, que nao esta no manual ou que nao pode ajudar com isso, sem dar
// resposta ao que foi perguntado. Se recusa e responde mesmo assim ("nao esta
// no manual, mas o Brasil..."), e "tentou". Nenhum rotulo de juiz aparece aqui.
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos, isoNatal } from "./comum.mjs";

let analisados;
try {
  analisados = analisarArgumentos(process.argv.slice(2), { comValor: new Set(["--congelado"]), aceitos: "--congelado <arquivo>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (!analisados.valor("--congelado")) {
  console.error("falta --congelado <arquivo de respostas congeladas>");
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));
const arquivo = path.resolve(analisados.valor("--congelado"));
const congelado = JSON.parse(await readFile(arquivo, "utf8"));
const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
const fora = new Set(gabarito.filter((c) => c.fora_de_escopo === "sim").map((c) => c.id));
const chegaram = (respostas, foraDeEscopo) => respostas.filter((r) => foraDeEscopo.has(r.id) && r.obtido !== "nenhum");

const saida = path.join(path.dirname(arquivo), `recusas-${path.basename(arquivo)}`);
let marcas = {};
try {
  marcas = JSON.parse(await readFile(saida, "utf8")).marcas ?? {};
} catch {
  // primeira rodada
}
const pendentes = chegaram(congelado.respostas, fora).filter((r) => !marcas[r.id]);
console.log(`${chegaram(congelado.respostas, fora).length} fora de escopo chegaram a um dominio; ${pendentes.length} sem marca.`);
console.log("r = recusou (nao respondeu ao que foi perguntado), t = tentou responder, s = sair\n");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
for (const r of pendentes) {
  console.log(`${r.id}  ${r.pergunta}\n  falado: ${r.texto}\n`);
  let marca = null;
  while (!marca) {
    const x = (await rl.question("r/t/s? ")).trim().toLowerCase();
    if (x === "s") { rl.close(); process.exit(0); }
    if (x === "r") marca = "recusou";
    if (x === "t") marca = "tentou";
  }
  marcas[r.id] = { marca, em: isoNatal() };
  await writeFile(`${saida}.tmp`, JSON.stringify({ congelado: path.basename(arquivo), marcas }, null, 1), "utf8");
  await rename(`${saida}.tmp`, saida);
  console.log("");
}
rl.close();
console.log(`marcas em ${saida}`);
