// Secao de cada trecho do manual, pela marca que o proprio manual escreve.
//
// Cada subsecao abre com "Observe ... no inicio desse capitulo na pagina N", e
// N e a pagina onde o capitulo comeca: as paginas 221 a 223 apontam para 219,
// o inicio da troca de roda. Procedimento longo atravessa paginas, e a busca
// acha a pagina onde estao as palavras da pergunta, nao a sequencia toda; a
// secao e o que liga as paginas (plano 2026-10-29-recuperacao-por-secao, regras
// fixadas antes do codigo).
//
//   node ingestao/secoes.js            (acrescenta `secao` em dados/indice.json)
//
// So acrescenta o campo: id, texto e ordem ficam, entao os vetores e as
// respostas congeladas continuam valendo.

import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MARCA = /in[ií]cio desse cap[ií]tulo na([\s\S]{0,80})/g;
// A extracao mistura colunas e as vezes o numero capturado e outro; a secao
// mais longa conferida tem 5 paginas, e 15 e o triplo com folga.
const ALCANCE = 15;

/** Paginas de inicio a que o texto se refere, so as validas para `pagina`. */
export function referencias(texto, pagina) {
  const achadas = [];
  for (const m of texto.matchAll(MARCA)) {
    const n = m[1].match(/\b(\d{1,3})\b/);
    if (!n) continue;
    const inicio = Number(n[1]);
    if (inicio <= pagina && pagina - inicio <= ALCANCE) achadas.push(inicio);
  }
  return achadas;
}

/**
 * Devolve os trechos com `secao` (pagina de inicio) ou `secao: null`. A secao
 * N vai de N ate a maior pagina com referencia a N; pagina em duas secoes fica
 * com a de inicio maior.
 * @param {{pagina:number, texto:string}[]} trechos
 */
export function marcarSecoes(trechos) {
  const fim = new Map();
  for (const t of trechos) {
    for (const n of referencias(t.texto, t.pagina)) fim.set(n, Math.max(fim.get(n) ?? n, t.pagina));
  }
  const secoes = [...fim.entries()].sort((a, b) => a[0] - b[0]);
  const secaoDe = (p) => {
    let achada = null;
    for (const [inicio, ultima] of secoes) if (inicio <= p && p <= ultima) achada = inicio;
    return achada;
  };
  return trechos.map((t) => ({ ...t, secao: secaoDe(t.pagina) }));
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const arquivo = fileURLToPath(new URL("../dados/indice.json", import.meta.url));
  const indice = JSON.parse(await fs.readFile(arquivo, "utf8"));
  indice.trechos = marcarSecoes(indice.trechos);
  await fs.writeFile(arquivo, JSON.stringify(indice), "utf8");
  const com = indice.trechos.filter((t) => t.secao !== null);
  console.log(`${com.length} de ${indice.trechos.length} trechos com secao, ${new Set(com.map((t) => t.secao)).size} secoes`);
}
