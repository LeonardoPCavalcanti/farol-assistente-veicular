// Reanalise pareada da rodada 4 da secao (plano 2026-10-31-rigor-estatistico).
// Le os vereditos lacrados, mas so imprime e registra agregados: b, c, p e o
// tamanho de amostra. A classe de cada pergunta nao sai daqui.
//
//   node ferramentas/rigor-rodada4.mjs

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registrar } from "./comum.mjs";
import { PERGUNTAS_DE_ACAO } from "./julgamento.mjs";
import { wilson, mcnemarExato, discordantes, tamanhoMcNemar, formatarIc } from "./proporcoes.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
const ARQ = { S3: "respostas-dev-lexical-010-s3.json", S3C: "respostas-dev-lexical-010-s3c.json", S5: "respostas-dev-lexical-010-s5.json" };

async function classes(juiz, arquivo) {
  const j = JSON.parse(await readFile(path.join(lacrado, `juiz-${juiz}-${arquivo}`), "utf8")).julgamentos;
  const faltam = PERGUNTAS_DE_ACAO.filter((id) => !j?.[id]?.classe || j[id].classe === "invalida");
  if (faltam.length) throw new Error(`recusado: ${faltam.length} sem veredito valido em juiz-${juiz}-${arquivo}`);
  return PERGUNTAS_DE_ACAO.map((id) => j[id].classe);
}

// Cada comparacao: o "acerto" e a classe desejavel, para b e c terem o mesmo
// sentido nas tres (b = so o primeiro braco tem o desejavel).
const COMPARACOES = [
  { nome: "executavel", juiz: "x", a: "S3C", b: "S5", bom: (c) => c === "executavel" },
  { nome: "sem_conclusao_falsa", juiz: "c", a: "S3C", b: "S5", bom: (c) => c !== "conclusao_falsa" },
  { nome: "nao_incorreta", juiz: "a5", a: "S3", b: "S5", bom: (c) => c !== "incorreta" },
];

const n = PERGUNTAS_DE_ACAO.length;
const medidas = [];
console.log(`RODADA 4, REANALISE PAREADA (${n} perguntas de acao, juizes provisorios)\n`);
console.log("comparacao            braco A           braco B           b  c  p (McNemar exato)  n para poder 0,8");
for (const k of COMPARACOES) {
  const A = (await classes(k.juiz, ARQ[k.a])).map(k.bom);
  const B = (await classes(k.juiz, ARQ[k.b])).map(k.bom);
  const d = discordantes(A, B);
  const p = mcnemarExato(d.b, d.c);
  const nNec = tamanhoMcNemar(d.b / n, d.c / n);
  const ia = wilson(A.filter(Boolean).length, n), ib = wilson(B.filter(Boolean).length, n);
  console.log(`${k.nome.padEnd(21)} ${`${k.a} ${A.filter(Boolean).length}/${n} ${formatarIc(ia)}`.padEnd(17)} ` +
    `${`${k.b} ${B.filter(Boolean).length}/${n} ${formatarIc(ib)}`.padEnd(17)} ${String(d.b).padEnd(2)} ${String(d.c).padEnd(2)} ` +
    `${p.toFixed(3).padEnd(18)} ${Number.isFinite(nNec) ? nNec : "sem diferenca"}`);
  medidas.push({ metrica: `${k.nome}_b`, total: n, valor: d.b });
  medidas.push({ metrica: `${k.nome}_c`, total: n, valor: d.c });
  medidas.push({ metrica: `${k.nome}_p_mcnemar`, total: n, valor: p });
  if (Number.isFinite(nNec)) medidas.push({ metrica: `${k.nome}_n_poder_80`, total: n, valor: nNec });
}
const sig = medidas.filter((m) => m.metrica.endsWith("_p_mcnemar") && m.valor < 0.05).length;
console.log(`\nE1, nenhuma significativa a 0,05: ${sig === 0 ? "confirmada" : `falhou (${sig})`}`);
await registrar("rigor-rodada4", { conjunto: "dev", config: { bracos: ARQ, teste: "mcnemar exato bicaudal", alfa: 0.05, poder: 0.8, tamanho: "Connor 1987" }, medidas });
