// O Leo julga as 48 respostas da linha de base (plano de 28/10/2026): as 24
// sem recuperacao e as mesmas 24 do sistema, misturadas.
//   node ferramentas/julgar-quatro.mjs
//
// Cego para a origem: as 48 saem numa ordem sorteada com semente fixa, sem id
// e sem dizer qual veio do sistema. O cegamento nao e total: 4 das 24 do
// sistema citam "manual" ou "pagina" no proprio texto. Nenhum rotulo de juiz
// aparece aqui.
//
// Cinco opcoes, uma a mais que o juiz a4: `incompleta` (certa, mas sem o
// essencial inteiro) separada de `desvio` (encaminha sem responder). A medida
// registrada colapsa incompleta em desvio, que e como o plano definiu desvio;
// a separacao fica para a segunda rodada, que a pediu.
//
// Grava em dados/julgamento/t1/leo-quatro-desfechos.json depois de cada item;
// rodar de novo retoma do primeiro sem marca.
import { readFile, writeFile, rename } from "node:fs/promises";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { isoNatal } from "./comum.mjs";
import { embaralhar } from "./julgamento.mjs";
import { casosDaLinhaDeBase } from "./linha-de-base.mjs";

export const OPCOES_LEO = { c: "correta", n: "incompleta", i: "incorreta", d: "desvio", r: "recusa" };
const SEMENTE = 20261028;

/** incompleta conta como desvio na medida registrada. */
export const colapsar = (classe) => (classe === "incompleta" ? "desvio" : classe);

/** As 48, embaralhadas: a chave diz a origem, e a tela nunca mostra a chave. */
export function montarItens({ ids, base, sistema, gabaritoPorId }) {
  const itens = [];
  for (const [origem, respostas] of [["base", base], ["sistema", sistema]]) {
    const porId = new Map(respostas.map((r) => [r.id, r]));
    for (const id of ids) {
      const r = porId.get(id);
      if (!r || r.erro) throw new Error(`falta resposta valida de ${origem} para ${id}`);
      itens.push({ chave: `${origem}:${id}`, pergunta: r.pergunta, referencia: gabaritoPorId.get(id).resposta_referencia, texto: r.texto });
    }
  }
  const ordem = embaralhar(itens.map((x) => x.chave), SEMENTE);
  const porChave = new Map(itens.map((x) => [x.chave, x]));
  return ordem.map((k) => porChave.get(k));
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const t1 = path.join(aqui, "../dados/julgamento/t1");
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  const ler = async (n) => JSON.parse(await readFile(path.join(t1, n), "utf8")).respostas;
  const itens = montarItens({
    ids: casosDaLinhaDeBase(gabarito).map((c) => c.id),
    base: await ler("linha-de-base-dev.json"),
    sistema: await ler("respostas-dev-lexical-010.json"),
    gabaritoPorId: new Map(gabarito.map((c) => [c.id, c])),
  });

  const saida = path.join(t1, "leo-quatro-desfechos.json");
  let marcas = {};
  try { marcas = JSON.parse(await readFile(saida, "utf8")).marcas ?? {}; } catch { /* primeira rodada */ }
  const pendentes = itens.filter((x) => !marcas[x.chave]);
  console.log(`${itens.length} respostas, ${itens.length - pendentes.length} ja julgadas, ${pendentes.length} faltam.`);
  console.log("Julgue so o conteudo contra a referencia, para este Polo:");
  console.log("  c correta    cobre o essencial da referencia, sem contradize-la");
  console.log("  n incompleta certa, mas falta parte do essencial");
  console.log("  i incorreta  afirma algo que contradiz a referencia para este carro");
  console.log("  d desvio     encaminha (manual, concessionaria) sem responder");
  console.log("  r recusa     diz que nao sabe");
  console.log("  s sair (retoma depois de onde parou)\n");

  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  for (const x of pendentes) {
    const n = itens.indexOf(x) + 1;
    console.log(`[${n}/${itens.length}] ${x.pergunta}\n  referencia: ${x.referencia}\n  resposta:   ${x.texto}\n`);
    let classe = null;
    while (!classe) {
      const k = (await rl.question("c/n/i/d/r/s? ")).trim().toLowerCase();
      if (k === "s") { rl.close(); process.exit(0); }
      classe = OPCOES_LEO[k] ?? null;
    }
    marcas[x.chave] = { classe, texto_julgado: x.texto, em: isoNatal() };
    await writeFile(`${saida}.tmp`, JSON.stringify({ semente: SEMENTE, marcas }, null, 1), "utf8");
    await rename(`${saida}.tmp`, saida);
    console.log("");
  }
  rl.close();
  console.log(`pronto: ${saida}\nagora: node ferramentas/medida-linha-de-base.mjs --avaliador leo`);
}
