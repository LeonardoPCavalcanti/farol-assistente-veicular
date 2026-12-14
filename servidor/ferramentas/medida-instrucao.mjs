// A medida da rodada 3 (docs/rodadas/planos/2026-10-28-instrucao-executavel.md).
//   node ferramentas/medida-instrucao.mjs
//
// Tres bracos: S1 producao, S3 regra de instrucao, S4 instrucao com vizinhos.
// Juiz a5 nas 24 de manual, juiz de execucao (x) nas 15 de "como" e "onde",
// e duas medidas sem juiz: resposta que cita figura, e palavras por resposta.
// Do juiz sai so contagem; braco sem veredito valido recusa a medida inteira.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { registrar } from "./comum.mjs";
import { CLASSES_LINHA_DE_BASE_R2, CLASSES_EXECUCAO, PERGUNTAS_DE_ACAO } from "./julgamento.mjs";
import { casosDaLinhaDeBase } from "./linha-de-base.mjs";
import { parear } from "./medida-linha-de-base-r2.mjs";

export const BRACOS = {
  S1: "respostas-dev-lexical-010-s1.json",
  S3: "respostas-dev-lexical-010-s3.json",
  S4: "respostas-dev-lexical-010-s4.json",
};

// "fig." e "figura" saem do PDF; "seta" e "ilustracao" sao o jeito falado de
// apontar para a mesma imagem. Quem so ouve nao ve nenhuma das quatro.
export const CITA_FIGURA = /\bfig(\.|ura)|\bseta\b|\bilustra[cç][aã]o/i;

export const palavras = (texto) => (texto ?? "").split(/\s+/).filter(Boolean).length;

export function mediana(xs) {
  const v = [...xs].sort((a, b) => a - b);
  if (v.length === 0) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
  const t1 = path.join(aqui, "../dados/julgamento/t1");
  const ids = casosDaLinhaDeBase(lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"))).map((c) => c.id);
  const a5 = {}, x = {}, textos = {};
  const lerJuiz = async (arquivo, alvo) => {
    let j;
    try { j = JSON.parse(await readFile(arquivo, "utf8")).julgamentos; } catch { j = null; }
    const faltam = alvo.filter((id) => !j?.[id]?.classe || j[id].classe === "invalida");
    if (faltam.length) {
      console.error(`recusado: ${faltam.length} das ${alvo.length} sem veredito valido em ${arquivo}.`);
      process.exit(1);
    }
    return Object.fromEntries(alvo.map((id) => [id, j[id].classe]));
  };
  for (const [braco, nome] of Object.entries(BRACOS)) {
    a5[braco] = await lerJuiz(path.join(lacrado, `juiz-a5-${nome}`), ids);
    x[braco] = await lerJuiz(path.join(lacrado, `juiz-x-${nome}`), PERGUNTAS_DE_ACAO);
    const r = JSON.parse(await readFile(path.join(t1, nome), "utf8")).respostas;
    textos[braco] = Object.fromEntries(r.filter((y) => ids.includes(y.id)).map((y) => [y.id, y.texto ?? ""]));
  }

  const medidas = [];
  const m = (metrica, acertos, total, valor = total ? acertos / total : null) =>
    medidas.push({ metrica, acertos, total, valor });
  console.log(`\nRODADA 3, INSTRUCAO EXECUTAVEL: juiz a5 nas ${ids.length}, juiz x nas ${PERGUNTAS_DE_ACAO.length}, PROVISORIO\n`);
  console.log("braco  " + CLASSES_LINHA_DE_BASE_R2.map((c) => c.padEnd(11)).join("") + "executavel  cita_figura  palavras(med)");
  for (const braco of Object.keys(BRACOS)) {
    const cont = CLASSES_LINHA_DE_BASE_R2.map((c) => ids.filter((id) => a5[braco][id] === c).length);
    const exe = PERGUNTAS_DE_ACAO.filter((id) => x[braco][id] === "executavel").length;
    const fig = ids.filter((id) => CITA_FIGURA.test(textos[braco][id])).length;
    const med = mediana(ids.map((id) => palavras(textos[braco][id])));
    console.log(braco.padEnd(7) + cont.map((n) => String(n).padEnd(11)).join("") +
      `${exe}/${PERGUNTAS_DE_ACAO.length}`.padEnd(12) + `${fig}/${ids.length}`.padEnd(13) + med);
    CLASSES_LINHA_DE_BASE_R2.forEach((c, i) => m(`${braco}_${c}`, cont[i], ids.length));
    m(`${braco}_executavel`, exe, PERGUNTAS_DE_ACAO.length);
    m(`${braco}_cita_figura`, fig, ids.length);
    m(`${braco}_palavras_mediana`, null, ids.length, med);
  }
  const comparar = (titulo, p, q) => {
    console.log(`\n${titulo}`);
    const linha = (rot, r) => console.log(`  ${rot.padEnd(14)} as duas ${r.as_duas}, so ${p} ${r.so_primeiro}, ` +
      `so ${q} ${r.so_segundo}, sinal p = ${r.p.toFixed(3)}`);
    for (const c of ["correta", "incompleta", "incorreta"]) {
      const r = parear(ids, a5[p], a5[q], c);
      linha(c, r);
      m(`${p}x${q}_${c}_p`, r.so_primeiro, r.so_primeiro + r.so_segundo, r.p);
    }
    const r = parear(PERGUNTAS_DE_ACAO, x[p], x[q], "executavel");
    linha("executavel", r);
    m(`${p}x${q}_executavel_p`, r.so_primeiro, r.so_primeiro + r.so_segundo, r.p);
  };
  comparar("1. S1 x S3 (regra de instrucao)", "S1", "S3");
  comparar("2. S3 x S4 (vizinhos na busca)", "S3", "S4");

  await registrar("medida-instrucao", {
    conjunto: "dev",
    config: { juizes: ["a5", "x"], provisorio: true, bracos: BRACOS },
    medidas,
  });
}
