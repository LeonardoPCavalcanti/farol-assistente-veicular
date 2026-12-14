// Intervalo de Wilson a 95% das linhas do registro de experimentos que sao
// proporcao (acertos e total preenchidos). E o que a tabela de afirmacoes cita
// na coluna de intervalo, e se refaz daqui.
//
//   node ferramentas/wilson-do-registro.mjs 848 865 867

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { wilson, formatarIc } from "./proporcoes.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const linhas = (await readFile(path.join(aqui, "../dados/registro/experimentos.jsonl"), "utf8")).split("\n");
const pedidas = process.argv.slice(2).map(Number);
if (!pedidas.length || pedidas.some((n) => !Number.isInteger(n) || n < 1)) {
  console.error("uso: node ferramentas/wilson-do-registro.mjs <linha> [<linha> ...] (numeracao a partir de 1)");
  process.exit(1);
}
for (const n of pedidas) {
  const l = linhas[n - 1];
  if (!l) { console.log(`${n}: nao existe`); continue; }
  const j = JSON.parse(l);
  if (!Number.isInteger(j.acertos) || !Number.isInteger(j.total)) {
    console.log(`${n}: ${j.metrica} nao e proporcao (acertos ${j.acertos}, total ${j.total})`);
    continue;
  }
  console.log(`${n}: ${j.metrica} ${j.acertos}/${j.total} ${formatarIc(wilson(j.acertos, j.total))} (${j.ferramenta}, ${j.commit})`);
}
