// Lexical contra hibrido no modo conectado, pareado por pergunta (emenda de
// 31/10 do plano 2026-10-31-rigor-estatistico). Mesma conta de recusa e de
// atendimento de medida-conectado.mjs; do juiz A lacrado so sai agregado.
//
//   node ferramentas/rigor-conectado.mjs

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { registrar } from "./comum.mjs";
import { mcnemarExato, discordantes, tamanhoMcNemar, wilson, formatarIc } from "./proporcoes.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const t1 = path.join(aqui, "../dados/julgamento/t1");
const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
const BRACOS = { lexical: "respostas-dev-lexical-010.json", hibrido: "respostas-dev-hibrido-010.json" };
const ler = async (p) => JSON.parse(await readFile(p, "utf8"));
const dev = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const fora = dev.filter((c) => c.fora_de_escopo === "sim");
const manual = dev.filter((c) => c.dominio_esperado === "manual");

async function braco(nome) {
  const porId = new Map((await ler(path.join(t1, nome))).respostas.map((r) => [r.id, r]));
  const marcas = (await ler(path.join(t1, `recusas-${nome}`))).marcas ?? {};
  // Recusou = o limiar recusou, ou chegou ao LLM e o autor marcou que o texto recusou.
  const recusou = fora.map((c) => porId.get(c.id).obtido === "nenhum" || marcas[c.id]?.marca === "recusou");
  const semMarca = fora.filter((c) => porId.get(c.id).obtido !== "nenhum" && !marcas[c.id]).length;
  if (semMarca) throw new Error(`recusado: ${semMarca} fora de escopo sem marca em ${nome}; o pareado precisa de todas`);
  const juiz = (await ler(path.join(lacrado, `juiz-a-${nome}`))).julgamentos ?? {};
  const atendeu = manual.map((c) => juiz[c.id]?.classe === "correta_fundamentada");
  return { recusou, atendeu };
}

const L = await braco(BRACOS.lexical), H = await braco(BRACOS.hibrido);
const medidas = [];
console.log("MODO CONECTADO, LEXICAL CONTRA HIBRIDO, PAREADO (atendimento provisorio: juiz A)\n");
for (const [nome, a, b] of [["recusa", L.recusou, H.recusou], ["atendimento", L.atendeu, H.atendeu]]) {
  const n = a.length, d = discordantes(a, b), p = mcnemarExato(d.b, d.c), nNec = tamanhoMcNemar(d.b / n, d.c / n);
  const ka = a.filter(Boolean).length, kb = b.filter(Boolean).length;
  console.log(`${nome.padEnd(12)} lexical ${ka}/${n} ${formatarIc(wilson(ka, n))}  hibrido ${kb}/${n} ${formatarIc(wilson(kb, n))}  ` +
    `b ${d.b} c ${d.c}  p ${p.toFixed(3)}  pares para poder 0,8: ${Number.isFinite(nNec) ? nNec : "sem diferenca"}`);
  medidas.push({ metrica: `${nome}_lexical`, acertos: ka, total: n, valor: ka / n });
  medidas.push({ metrica: `${nome}_hibrido`, acertos: kb, total: n, valor: kb / n });
  medidas.push({ metrica: `${nome}_b`, total: n, valor: d.b }, { metrica: `${nome}_c`, total: n, valor: d.c });
  medidas.push({ metrica: `${nome}_p_mcnemar`, total: n, valor: p });
  if (Number.isFinite(nNec)) medidas.push({ metrica: `${nome}_n_poder_80`, total: n, valor: nNec });
}
await registrar("rigor-conectado", { conjunto: "dev", config: { bracos: BRACOS, teste: "mcnemar exato bicaudal", juiz: "a (provisorio)" }, medidas });
