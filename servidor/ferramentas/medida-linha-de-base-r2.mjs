// A medida da rodada 2 da linha de base (docs/rodadas/planos/2026-10-28-linha-de-base-r2.md).
//   node ferramentas/medida-linha-de-base-r2.mjs
//
// Le o juiz a5 (cinco desfechos, lacrado) sobre os quatro bracos: B linha de
// base, S0 sistema da rodada 1, S1 com o veiculo nomeado, S2 com o essencial
// completo. As tres comparacoes do plano, pareadas por pergunta, com o teste do
// sinal exato sobre os discordantes. PROVISORIO pelo juiz A ate o autor julgar.
// Do juiz sai so contagem; braco sem veredito valido em alguma das 24 recusa a
// medida inteira.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { registrar } from "./comum.mjs";
import { CLASSES_LINHA_DE_BASE_R2 } from "./julgamento.mjs";
import { casosDaLinhaDeBase } from "./linha-de-base.mjs";

export const BRACOS = {
  B: "linha-de-base-dev.json",
  S0: "respostas-dev-lexical-010.json",
  S1: "respostas-dev-lexical-010-s1.json",
  S2: "respostas-dev-lexical-010-s2.json",
};

/** Teste do sinal exato, bilateral, sobre `a` contra `b` discordantes. */
export function testeDoSinalExato(a, b) {
  const n = a + b;
  if (n === 0) return 1;
  const k = Math.min(a, b);
  let cauda = 0, comb = 1;
  for (let i = 0; i <= k; i++) {
    if (i > 0) comb = (comb * (n - i + 1)) / i;
    cauda += comb;
  }
  return Math.min(1, (2 * cauda) / 2 ** n);
}

/** Pareado: quantas so `x` tem na classe, quantas so `y`, e o p dos discordantes. */
export function parear(ids, x, y, classe) {
  const soX = ids.filter((id) => x[id] === classe && y[id] !== classe).length;
  const soY = ids.filter((id) => x[id] !== classe && y[id] === classe).length;
  const asDuas = ids.filter((id) => x[id] === classe && y[id] === classe).length;
  return { as_duas: asDuas, so_primeiro: soX, so_segundo: soY, p: testeDoSinalExato(soX, soY) };
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
  const ids = casosDaLinhaDeBase(lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"))).map((c) => c.id);
  const classes = {};
  for (const [braco, nome] of Object.entries(BRACOS)) {
    const arquivo = path.join(lacrado, `juiz-a5-${nome}`);
    let j;
    try { j = JSON.parse(await readFile(arquivo, "utf8")).julgamentos; } catch { j = null; }
    const faltam = ids.filter((id) => !j?.[id]?.classe || j[id].classe === "invalida");
    if (faltam.length) {
      console.error(`recusado: ${braco} tem ${faltam.length} das ${ids.length} sem veredito valido em ${arquivo}.`);
      process.exit(1);
    }
    classes[braco] = Object.fromEntries(ids.map((id) => [id, j[id].classe]));
  }

  console.log(`\nLINHA DE BASE, RODADA 2: ${ids.length} perguntas de manual do dev, juiz a5, PROVISORIO\n`);
  console.log("braco  " + CLASSES_LINHA_DE_BASE_R2.map((c) => c.padEnd(11)).join(""));
  const medidas = [];
  for (const braco of Object.keys(BRACOS)) {
    const cont = CLASSES_LINHA_DE_BASE_R2.map((c) => ids.filter((id) => classes[braco][id] === c).length);
    console.log(braco.padEnd(7) + cont.map((n) => String(n).padEnd(11)).join(""));
    CLASSES_LINHA_DE_BASE_R2.forEach((c, i) => medidas.push({ metrica: `${braco}_${c}`, acertos: cont[i], total: ids.length, valor: cont[i] / ids.length }));
  }
  const comparar = (titulo, x, y, lista) => {
    console.log(`\n${titulo}`);
    for (const c of lista) {
      const r = parear(ids, classes[x], classes[y], c);
      console.log(`  ${c.padEnd(10)} as duas ${r.as_duas}, so ${x} ${r.so_primeiro}, so ${y} ${r.so_segundo}, sinal p = ${r.p.toFixed(3)}`);
      medidas.push({ metrica: `${x}x${y}_${c}_p`, acertos: r.so_primeiro, total: r.so_primeiro + r.so_segundo, valor: r.p });
    }
  };
  comparar("1. principal, B x S1 (veiculo pareado)", "B", "S1", ["correta", "incorreta"]);
  comparar("2. S0 x S1 (efeito do veiculo nomeado)", "S0", "S1", ["correta", "incorreta"]);
  comparar("3. S1 x S2 (efeito do limite de duas frases)", "S1", "S2", ["incompleta", "incorreta", "correta"]);

  await registrar("medida-linha-de-base-r2", {
    conjunto: "dev",
    config: { juiz: "a5", provisorio: true, bracos: BRACOS },
    medidas,
  });
}
