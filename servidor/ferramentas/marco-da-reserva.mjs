// Marco da reserva: a montagem de producao medida nas 28 perguntas que nenhum
// ajuste viu (docs/rodadas/planos/2026-11-26-marco-da-reserva.md).
//   node ferramentas/marco-da-reserva.mjs            so o dev (ensaio, nao toca a reserva)
//   node ferramentas/marco-da-reserva.mjs --marco    dev e reserva, uma vez por marco
//
// Lexical, sem LLM e sem rede: o roteador e o que o servidor monta
// (montarRoteador com as opcoes padrao). So metricas objetivas, as mesmas de
// medicao.mjs. Da reserva saem contagens e os ids dos erros, nunca o texto da
// pergunta: quem le a saida nao aprende o que ajustar.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const args = process.argv.slice(2);
const desconhecidas = args.filter((a) => a !== "--marco");
if (desconhecidas.length) {
  console.error(`argumento desconhecido: ${desconhecidas.join(" ")}. O unico aceito e --marco.`);
  process.exit(1);
}
const MARCO = args.includes("--marco");

const aqui = path.dirname(fileURLToPath(import.meta.url));
const todos = lerCsv(await readFile(path.join(aqui, "..", "dados/gabarito.csv"), "utf8"));
const dados = await carregarDados();
const roteador = montarRoteador(dados, null, null);

/** Mede um conjunto e devolve as contagens [acertos, total] por metrica e os ids errados. */
export async function medir(casos) {
  const m = { roteamento: [0, 0], manual: [0, 0], simbolos: [0, 0], conect2ai: [0, 0], recusa_fora_de_escopo: [0, 0],
    roubo_para_conect2ai: [0, 0], simbolo_correto: [0, 0], pagina_exata: [0, 0], pagina_perto: [0, 0], falso_alarme: [0, 0] };
  const errados = [];
  for (const c of casos) {
    const r = await roteador.rotear(c.pergunta, {});
    const p = pontuarCaso(c, r, 0);
    const soma = (k, ok) => { m[k][1]++; if (ok) m[k][0]++; };
    soma("roteamento", p.roteamento);
    if (!p.roteamento) errados.push(c.id);
    if (c.dominio_esperado !== "nenhum") soma(c.dominio_esperado, p.roteamento);
    if (p.recusaOk !== null) soma("recusa_fora_de_escopo", p.recusaOk);
    if (c.dominio_esperado !== "conect2ai") soma("roubo_para_conect2ai", r.dominio === "conect2ai");
    if (p.simboloOk !== null) soma("simbolo_correto", p.simboloOk);
    // Pagina com denominador fixo: toda pergunta com fonte canonica entra, e a
    // nao roteada ou roteada errado conta como erro (a mesma conta da ablacao).
    if (c.fonte_canonica && c.fonte_canonica !== "a confirmar") {
      soma("pagina_exata", p.roteamento && p.paginaOk === true);
      soma("pagina_perto", p.roteamento && p.paginaPerto === true);
    }
    if (!c.alerta_esperado) soma("falso_alarme", !!r.resposta.alerta);
  }
  return { m, errados };
}

const conjuntos = MARCO ? ["dev", "reserva"] : ["dev"];
if (MARCO) console.log("MARCO: a reserva e medida agora. Depois desta rodada nenhum parametro muda por causa dela.");
for (const conjunto of conjuntos) {
  const casos = todos.filter((c) => c.conjunto === conjunto);
  const { m, errados } = await medir(casos);
  console.log(`\n${conjunto.toUpperCase()} (${casos.length} perguntas), montagem de producao, lexical, sem LLM`);
  const medidas = [];
  for (const [k, [a, n]] of Object.entries(m)) {
    if (!n) continue;
    const ic = wilson(a, n);
    console.log(`  ${k.padEnd(24)} ${String(a).padStart(2)}/${String(n).padEnd(2)} ${formatarIc(ic)}`);
    medidas.push({ metrica: k, acertos: a, total: n, valor: a / n, ic: [ic.baixo, ic.alto] });
  }
  console.log(`  roteamento errado (ids): ${errados.join(" ") || "nenhum"}`);
  await registrar("marco-da-reserva", { conjunto, config: { montagem: "producao", busca: "lexical", llm: false, marco: MARCO }, medidas });
}
