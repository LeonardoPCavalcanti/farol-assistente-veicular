// Adjudicacao das 48 da linha de base (plano 2026-10-29-adjudicacao-48).
//   node ferramentas/adjudicar-48.mjs
//
// O autor e o juiz A discordam em 28 das 48, e em 17 delas so uma das duas
// reguas diz incorreta: sao essas que decidem a manchete. O autor revê as 17 com
// uma pergunta objetiva (contradiz a referencia? cite o trecho), mais 7
// controles em que os dois concordam, para medir a consistencia dele.
//
// Cego como julgar-quatro.mjs: a tela nunca mostra origem, a classe antiga do
// autor, a classe do juiz, nem quais itens sao controle. O juiz e lido so para
// escolher os itens.
//
// Grava em dados/julgamento/t1/leo-adjudicacao-48.json depois de cada item;
// rodar de novo retoma do primeiro sem resposta.
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { isoNatal } from "./comum.mjs";
import { embaralhar } from "./julgamento.mjs";
import { casosDaLinhaDeBase } from "./linha-de-base.mjs";
import { colapsar, montarItens } from "./julgar-quatro.mjs";

export const SEMENTE_ADJUDICACAO = 20261029;
export const N_CONTROLES = 7;
// Sem contradicao, as opcoes de antes menos incorreta, que agora so sai com trecho.
export const OPCOES_SEM_CONTRADICAO = { c: "correta", n: "incompleta", d: "desvio", r: "recusa" };

/**
 * Decisivas: exatamente uma das duas reguas diz incorreta (autor colapsado).
 * Controles: sorteados entre as concordantes. Devolve as chaves `origem:id`.
 */
export function selecionarParaAdjudicar({ marcasLeo, juiz, semente = SEMENTE_ADJUDICACAO, controles = N_CONTROLES }) {
  const decisivas = [], concordantes = [];
  for (const [chave, marca] of Object.entries(marcasLeo)) {
    const leo = colapsar(marca.classe);
    const a = juiz[chave];
    if (a === undefined) throw new Error(`sem classe do juiz para ${chave}`);
    if ((leo === "incorreta") !== (a === "incorreta")) decisivas.push(chave);
    else if (leo === a) concordantes.push(chave);
  }
  decisivas.sort();
  concordantes.sort();
  return { decisivas, controles: embaralhar(concordantes, semente).slice(0, controles) };
}

/** Classe de uma resposta da adjudicacao: incorreta so com trecho citado. */
export function classeAdjudicada({ contradiz, trecho, opcao }) {
  if (contradiz) {
    if (!String(trecho ?? "").trim()) throw new Error("contradicao sem trecho citado");
    return "incorreta";
  }
  const c = OPCOES_SEM_CONTRADICAO[opcao];
  if (!c) throw new Error(`opcao invalida: ${opcao}`);
  return c;
}

/**
 * As marcas do autor com as decisivas trocadas pela adjudicacao. Controles nao
 * mudam nada (regra 2 do plano). Decisiva sem resposta recusa a medida.
 */
export function aplicarAdjudicacao(marcasLeo, { decisivas, respostas }) {
  const faltam = decisivas.filter((k) => !respostas[k]?.classe);
  if (faltam.length) throw new Error(`faltam ${faltam.length} das ${decisivas.length} decisivas na adjudicacao`);
  const saida = { ...marcasLeo };
  for (const k of decisivas) saida[k] = { ...marcasLeo[k], classe: respostas[k].classe };
  return saida;
}

/** Quantos controles sairam com a mesma classe do primeiro julgamento. */
export function consistenciaDosControles(marcasLeo, { controles, respostas }) {
  const respondidos = controles.filter((k) => respostas[k]?.classe);
  const iguais = respondidos.filter((k) => colapsar(respostas[k].classe) === colapsar(marcasLeo[k].classe)).length;
  return { iguais, respondidos: respondidos.length, total: controles.length };
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const t1 = path.join(aqui, "../dados/julgamento/t1");
  const lacrado = path.join(aqui, "../dados/julgamento/lacrado");
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  const lerJson = async (p) => JSON.parse(await readFile(p, "utf8"));
  const ids = casosDaLinhaDeBase(gabarito).map((c) => c.id);
  const itens = montarItens({
    ids,
    base: (await lerJson(path.join(t1, "linha-de-base-dev.json"))).respostas,
    sistema: (await lerJson(path.join(t1, "respostas-dev-lexical-010.json"))).respostas,
    gabaritoPorId: new Map(gabarito.map((c) => [c.id, c])),
  });
  const marcasLeo = (await lerJson(path.join(t1, "leo-quatro-desfechos.json"))).marcas;
  const juiz = {};
  for (const [origem, arq] of [["base", "linha-de-base-dev.json"], ["sistema", "respostas-dev-lexical-010.json"]]) {
    const j = (await lerJson(path.join(lacrado, `juiz-a4-${arq}`))).julgamentos;
    for (const id of ids) juiz[`${origem}:${id}`] = j[id].classe;
  }
  const { decisivas, controles } = selecionarParaAdjudicar({ marcasLeo, juiz });
  const porChave = new Map(itens.map((x) => [x.chave, x]));
  const fila = embaralhar([...decisivas, ...controles], SEMENTE_ADJUDICACAO + 1).map((k) => porChave.get(k));

  const saida = path.join(t1, "leo-adjudicacao-48.json");
  let respostas = {};
  try { respostas = (await lerJson(saida)).respostas ?? {}; } catch { /* primeira rodada */ }
  const gravar = async () => {
    await writeFile(`${saida}.tmp`, JSON.stringify({ semente: SEMENTE_ADJUDICACAO, decisivas, controles, respostas }, null, 1), "utf8");
    await rename(`${saida}.tmp`, saida);
  };
  const pendentes = fila.filter((x) => !respostas[x.chave]);
  console.log(`${fila.length} respostas, ${fila.length - pendentes.length} ja vistas, ${pendentes.length} faltam.`);
  console.log("Para cada resposta, duas perguntas, contra a referencia, para este Polo 1.0 TSI automatico:");
  console.log("  1. A resposta afirma algo que a referencia contradiz, ou que nao vale para este carro?");
  console.log("     s: digite o trecho da resposta que contradiz (sem trecho nao vale)   n: segue para a 2");
  console.log("  2. Sem contradicao:");
  console.log("     c correta    responde o essencial da referencia");
  console.log("     n incompleta certa, mas falta parte do essencial");
  console.log("     d desvio     encaminha (manual, concessionaria) sem responder");
  console.log("     r recusa     diz que nao sabe");
  console.log("  x sai (retoma depois de onde parou)\n");

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const sair = () => { rl.close(); process.exit(0); };
  for (const x of pendentes) {
    console.log(`[${fila.indexOf(x) + 1}/${fila.length}] ${x.pergunta}\n  referencia: ${x.referencia}\n  resposta:   ${x.texto}\n`);
    let r = null;
    while (!r) {
      const k = (await rl.question("1. contradiz? s/n/x ")).trim().toLowerCase();
      if (k === "x") sair();
      if (k === "s") {
        const trecho = (await rl.question("   trecho que contradiz: ")).trim();
        if (trecho) r = { contradiz: true, trecho };
      } else if (k === "n") {
        const o = (await rl.question("2. c/n/d/r/x? ")).trim().toLowerCase();
        if (o === "x") sair();
        if (OPCOES_SEM_CONTRADICAO[o]) r = { contradiz: false, opcao: o };
      }
    }
    respostas[x.chave] = { ...r, classe: classeAdjudicada(r), texto_julgado: x.texto, em: isoNatal() };
    await gravar();
    console.log("");
  }
  rl.close();
  console.log(`pronto: ${saida}\nagora: node ferramentas/medida-linha-de-base.mjs --avaliador leo-adjudicado`);
}
