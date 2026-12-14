// Teste manual do caminho A. Roda sem nenhuma chave de API.
//   node ferramentas/testar-simbolos.mjs
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";

const cat = JSON.parse(await readFile(new URL("../dados/simbolos.json", import.meta.url)));
const ap = JSON.parse(await readFile(new URL("../dados/aparencia.json", import.meta.url)));
const or = JSON.parse(await readFile(new URL("../dados/orientacao.json", import.meta.url)));
const d = criarDominioSimbolos(cat, ap, or);
const perguntas = process.argv.length > 2 ? [process.argv.slice(2).join(" ")] : [
  "acendeu uma luz amarela com um ponto de exclamacao dentro de um triangulo",
  "apareceu uma luz vermelha que parece um oleo",
  "tem uma luz amarela de motor acesa",
  "uma luz vermelha de bateria acendeu no painel",
  "luz amarela de pneu",
  "acendeu uma luz azul",
  "qual a pressao correta do pneu",
];
for (const p of perguntas) {
  const r = await d.responder(p, {});
  if (!r.suportada) { console.log(`\n"${p}"\n  -> fora do dominio (${r.fonte})`); continue; }
  console.log(`\n"${p}"\n  -> ${r.texto}\n     fonte: ${r.fonte} | confianca ${r.confianca.toFixed(2)}`
    + (r.alerta ? `\n     ALERTA: ${r.alerta}` : "")
    + (r.simbolo ? `\n     simbolo #${r.simbolo.id} (${r.simbolo.cor})` : "\n     sem simbolo: pediu a descricao do desenho"));
}
