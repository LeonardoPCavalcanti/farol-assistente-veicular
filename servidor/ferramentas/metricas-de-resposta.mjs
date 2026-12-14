// Metricas de resposta que nao precisam de juiz (Emenda 3 do plano de ajuste
// fino, docs/rodadas/planos/2026-10-29-ajuste-fino.md).
//
// Le um congelado no formato de dados/julgamento/t1 (cada resposta com os
// `trechos` que o modelo leu) e mede, so nas respostas do manual que nao sao
// recusa:
//   1. especifico inventado: numero ou sigla que nao aparece em trecho nenhum
//   2. formato: palavras, primeira frase, cita pagina, cita a pagina canonica,
//      primeira pessoa fora da recusa
//   3. tokens gerados, estimados em 4 caracteres por token
// Com --treino, divide pelas perguntas cujos trechos estavam no treino.
//
//   node ferramentas/metricas-de-resposta.mjs --congelado <arquivo> [--treino dados/treino/bruto.jsonl] [--registrar]

import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { analisarArgumentos, registrar } from "./comum.mjs";
import { SISTEMA } from "../src/dominios/contexto-manual.js";

const NUMERO = /\d+(?:[.,]\d+)?/g;
const SIGLA = /(?<![\p{L}\p{N}])\p{Lu}{2,}(?![\p{L}\p{N}])/gu;
const PRIMEIRA_PESSOA = /(?<![\p{L}])(eu|meu|minha|meus|minhas)(?![\p{L}])/iu;
const RECUSA = /^N[ãa]o encontrei isso no manual/i;

const mediana = (xs) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Numeros e siglas da resposta. Numero sai com virgula decimal ("2,3"). */
export function especificosDe(texto) {
  const numeros = (String(texto).match(NUMERO) ?? []).map((n) => n.replace(".", ","));
  const siglas = String(texto).match(SIGLA) ?? [];
  return [...new Set([...numeros, ...siglas])];
}

/**
 * Os especificos que nao aparecem em nenhum trecho nem no prompt de sistema,
 * como palavra inteira. O prompt entra porque diz o carro ("Polo 1.0 TSI
 * 2019"): na primeira rodada contra o braco N, 3 dos 6 acusados eram o "2019"
 * dele, artefato do medidor e nao invencao (31/10).
 */
export function inventados(texto, trechos, permitido = SISTEMA) {
  const fonte = [...trechos.map((t) => t.texto ?? t), permitido].join("\n");
  const numerosDaFonte = new Set((fonte.match(NUMERO) ?? []).map((n) => n.replace(".", ",")));
  const siglasDaFonte = new Set((fonte.match(/[\p{L}]+/gu) ?? []).map((w) => w.toUpperCase()));
  return especificosDe(texto).filter((e) => (/\d/.test(e) ? !numerosDaFonte.has(e) : !siglasDaFonte.has(e)));
}

export const primeiraFrase = (texto) => String(texto).trim().split(/(?<=[.!?])\s/)[0];
export const citaPagina = (texto) => /p[áa]gina\s+\d+/i.test(texto);
export const ehRecusa = (r) => r.fonte === "recusa" || RECUSA.test(String(r.texto).trim());
/**
 * Primeira pessoa ("eu", "meu", "minha" e plurais): aproximacao da regra 5 do
 * prompt. A frase de recusa ("Nao encontrei...") nao tem nenhuma dessas
 * palavras, entao nao precisa ser tirada antes.
 */
export const primeiraPessoa = (texto) => PRIMEIRA_PESSOA.test(String(texto));

/** Paginas citadas no texto, e se alguma e a canonica do gabarito. */
export function citaPaginaCanonica(texto, fonteCanonica) {
  const canonicas = [...String(fonteCanonica ?? "").matchAll(/\d+/g)].map((m) => +m[0]);
  const citadas = [...String(texto).matchAll(/p[áa]gina\s+(\d+)/gi)].map((m) => +m[1]);
  return canonicas.length ? citadas.some((p) => canonicas.includes(p)) : null;
}

/**
 * Metricas de um conjunto de respostas. `canonica` mapeia id para a fonte
 * canonica do gabarito; `doTreino`, quando existe, e o conjunto de ids de
 * trecho que geraram exemplos de treino.
 */
export function medir(respostas, { canonica = new Map(), doTreino = null } = {}) {
  const geradas = respostas.filter((r) => r.obtido === "manual" && r.trechos?.length && !ehRecusa(r));
  const linha = (lista) => {
    const comInventado = lista.map((r) => ({ id: r.id, inv: inventados(r.texto, r.trechos) })).filter((x) => x.inv.length);
    const comCanonica = lista.map((r) => citaPaginaCanonica(r.texto, canonica.get(r.id))).filter((x) => x !== null);
    return {
      n: lista.length,
      com_inventado: comInventado.length,
      inventados: comInventado,
      palavras_mediana: mediana(lista.map((r) => r.texto.trim().split(/\s+/).length)),
      primeira_frase_mediana: mediana(lista.map((r) => primeiraFrase(r.texto).length)),
      cita_pagina: lista.filter((r) => citaPagina(r.texto)).length,
      cita_pagina_canonica: comCanonica.filter(Boolean).length,
      com_pagina_canonica: comCanonica.length,
      primeira_pessoa: lista.filter((r) => primeiraPessoa(r.texto)).length,
      tokens_mediana: mediana(lista.map((r) => Math.round(r.texto.length / 4))),
    };
  };
  const out = { todas: linha(geradas) };
  if (doTreino) {
    const dentro = (r) => r.trechos.some((t) => doTreino.has(t.id));
    out.dentro_do_treino = linha(geradas.filter(dentro));
    out.fora_do_treino = linha(geradas.filter((r) => !dentro(r)));
  }
  return out;
}

const principal = fileURLToPath(import.meta.url) === path.resolve(process.argv[1] ?? "");
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const args = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--congelado", "--treino"]), booleanas: new Set(["--registrar"]),
    aceitos: "--congelado <arquivo>, --treino <jsonl>, --registrar",
  });
  const arquivo = args.valor("--congelado");
  if (!arquivo) throw new Error("falta --congelado <arquivo>");
  const congelado = JSON.parse(await readFile(arquivo, "utf8"));
  if (congelado.respostas.some((r) => r.conjunto && r.conjunto !== "dev")) {
    throw new Error("recusado: o congelado tem resposta fora do dev; a reserva so se mede em marco.");
  }
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  const canonica = new Map(gabarito.map((c) => [c.id, c.fonte_canonica]));
  let doTreino = null;
  if (args.valor("--treino")) {
    const linhas = (await readFile(args.valor("--treino"), "utf8")).trim().split("\n").filter(Boolean);
    // So exemplo que vai para o treino: o descartado por contaminacao tambem
    // tem `origem`, e contar ele marcaria como "dentro" o que o modelo nao viu.
    doTreino = new Set(linhas.map((l) => JSON.parse(l)).filter((j) => j.messages)
      .map((j) => j.origem?.trecho).filter(Boolean));
  }
  const m = medir(congelado.respostas, { canonica, doTreino });
  console.log(`METRICAS SEM JUIZ, ${path.basename(arquivo)} (${congelado.llm?.provedor ?? "?"} ${congelado.llm?.modelo ?? ""})\n`);
  for (const [parte, l] of Object.entries(m)) {
    console.log(`${parte}: ${l.n} respostas geradas do manual`);
    console.log(`  com especifico inventado  ${l.com_inventado}/${l.n}`);
    for (const x of l.inventados) console.log(`     ${x.id}: ${x.inv.join(", ")}`);
    console.log(`  palavras (mediana)        ${l.palavras_mediana}`);
    console.log(`  primeira frase (mediana)  ${l.primeira_frase_mediana} caracteres`);
    console.log(`  cita pagina               ${l.cita_pagina}/${l.n}`);
    console.log(`  cita a pagina canonica    ${l.cita_pagina_canonica}/${l.com_pagina_canonica}`);
    console.log(`  primeira pessoa           ${l.primeira_pessoa}/${l.n}`);
    console.log(`  tokens estimados (mediana) ${l.tokens_mediana}`);
  }
  if (args.tem("--registrar")) {
    const l = m.todas;
    const fr = (metrica, a, t) => ({ metrica, acertos: a, total: t, valor: t ? a / t : 0 });
    await registrar("metricas-de-resposta", {
      conjunto: "dev",
      config: { congelado: path.basename(arquivo), llm: congelado.llm ?? null, treino: args.valor("--treino") },
      medidas: [
        fr("com_especifico_inventado", l.com_inventado, l.n),
        { metrica: "palavras_mediana", total: l.n, valor: l.palavras_mediana },
        { metrica: "primeira_frase_mediana", total: l.n, valor: l.primeira_frase_mediana },
        fr("cita_pagina", l.cita_pagina, l.n),
        fr("cita_pagina_canonica", l.cita_pagina_canonica, l.com_pagina_canonica),
        fr("primeira_pessoa", l.primeira_pessoa, l.n),
        { metrica: "tokens_estimados_mediana", total: l.n, valor: l.tokens_mediana },
      ],
    });
  }
}
