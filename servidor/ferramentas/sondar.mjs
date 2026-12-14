// Sonda o indice por topico. Serve para VERIFICAR a pagina canonica de uma
// pergunta do gabarito, nunca para escolher perguntas: escolher pergunta pelo
// que o sistema acha e exatamente o vies que o gabarito existe para evitar.
//   node ferramentas/sondar.mjs "pressao dos pneus" "troca de oleo"
import { readFile } from "node:fs/promises";
import { IndiceLexical } from "../src/busca/lexical.js";
const idx = JSON.parse(await readFile(new URL("../dados/indice.json", import.meta.url), "utf8"));
const lx = new IndiceLexical(idx.trechos);
for (const t of process.argv.slice(2)) {
  const r = lx.buscar(t, 1);
  const top = r[0] ? idx.trechos[r[0].indice] : null;
  console.log(`\n### ${t}`);
  console.log(top ? `   p.${top.pagina} (${r[0].escore.toFixed(1)}) :: ${top.texto.replace(/\s+/g," ").slice(0,200)}` : "   nada");
}
