// Segundo marco (docs/rodadas/planos/2026-11-27-segundo-marco.md): a reserva
// de outubro e a reserva nova, medidas com a entrada de simbolos que estiver
// ligada. Rodou duas vezes no segundo marco, uma por entrada, e uma terceira
// no terceiro marco (plano 2026-11-27-entrada-de-simbolos-variacoes-de-forma).
// Nao roda de novo sem plano proprio.
//   node ferramentas/marco-2.mjs --marco
//   CAPTURA_SIMBOLOS=combinada node ferramentas/marco-2.mjs --marco
//
// Montagem de producao, lexical, sem LLM e sem rede. Da saida constam
// contagens e ids dos erros, nunca o texto da pergunta.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { config } from "../src/config.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

/**
 * Contagens [acertos, total] de um conjunto ja pontuado. Cada item:
 * { caso, roteamento, recusaOk, simboloOk, alerta }.
 * Os estratos `com_pista` e `sem_pista` so aparecem se o caso tiver a coluna.
 */
export function resumir(itens) {
  const m = {};
  const soma = (k, ok) => { m[k] ??= [0, 0]; m[k][1]++; if (ok) m[k][0]++; };
  for (const { caso, roteamento, recusaOk, simboloOk, alerta } of itens) {
    soma("roteamento", roteamento);
    if (caso.dominio_esperado !== "nenhum") soma(caso.dominio_esperado, roteamento);
    if (recusaOk !== null) soma("recusa_fora_de_escopo", recusaOk);
    if (simboloOk !== null) soma("simbolo_correto", simboloOk);
    if (caso.alerta_esperado) soma("alerta_esperado_dado", alerta);
    else soma("falso_alarme", alerta);
    if (caso.pista && (caso.dominio_esperado === "manual" || caso.dominio_esperado === "nenhum")) {
      soma(`${caso.dominio_esperado === "manual" ? "manual" : "recusa"}_${caso.pista === "sim" ? "com" : "sem"}_pista`, roteamento);
    }
  }
  return m;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv[2] !== "--marco" || process.argv.length !== 3) {
    console.error("Esta ferramenta mede as duas reservas. So roda com --marco, em marco com plano proprio.");
    process.exit(1);
  }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const csv = async (rel) => lerCsv(await readFile(path.join(aqui, "..", rel), "utf8"));
  const conjuntos = {
    reserva: (await csv("dados/gabarito.csv")).filter((c) => c.conjunto === "reserva"),
    reserva2: await csv("dados/gabarito-reserva-2.csv"),
  };
  const roteador = montarRoteador(await carregarDados(), null, null);
  console.log(`MARCO DAS RESERVAS, entrada de simbolos: ${config.capturaSimbolos}`);
  for (const [nome, casos] of Object.entries(conjuntos)) {
    const itens = [];
    for (const caso of casos) {
      const r = await roteador.rotear(caso.pergunta, {});
      const p = pontuarCaso(caso, r, 0);
      itens.push({ caso, roteamento: p.roteamento, recusaOk: p.recusaOk, simboloOk: p.simboloOk, alerta: !!r.resposta.alerta, obtido: p.obtido });
    }
    console.log(`\n${nome.toUpperCase()} (${casos.length} perguntas)`);
    const medidas = [];
    for (const [k, [a, n]] of Object.entries(resumir(itens))) {
      const ic = wilson(a, n);
      console.log(`  ${k.padEnd(24)} ${String(a).padStart(2)}/${String(n).padEnd(2)} ${formatarIc(ic)}`);
      medidas.push({ metrica: k, acertos: a, total: n, valor: a / n, ic: [ic.baixo, ic.alto] });
    }
    console.log(`  roteamento errado (id:obtido): ${itens.filter((i) => !i.roteamento).map((i) => `${i.caso.id}:${i.obtido}`).join(" ") || "nenhum"}`);
    console.log(`  simbolo errado (ids): ${itens.filter((i) => i.simboloOk === false).map((i) => i.caso.id).join(" ") || "nenhum"}`);
    await registrar("marco-2", { conjunto: nome, config: { montagem: "producao", busca: "lexical", llm: false, entrada: config.capturaSimbolos }, medidas });
  }
}
