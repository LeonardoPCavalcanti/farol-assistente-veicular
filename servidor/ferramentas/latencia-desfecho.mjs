// Latencia separada por desfecho (auditoria de 05/11). A recusa sai em 70 a
// 180 ms e nao chama o LLM; misturada com as respondidas, ela baixa a mediana
// do TTFA de quem recusa mais. Em 04/11 o hibrido recusou 4 e a lexical 1, e o
// TTFA de todas dava 880 contra 996 ms, uma vantagem que nao existe entre as
// respondidas.
//   node ferramentas/latencia-desfecho.mjs <csv da bancada> [...]
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { resumir } from "../src/telemetria/estatistica.js";
import { registrar } from "./comum.mjs";

export const desfecho = (l) => (l.dominio && l.dominio !== "nenhum" && l.dominio !== "sem resposta" ? "respondida" : "recusada");
export const TETO_MS = 2000;

/** Mediana, p90 e turnos acima de 2 s por desfecho, so das linhas sem erro. */
export function medidasPorDesfecho(linhas, metricas = ["ttfa_artigo_ms", "fim_ms"]) {
  const boas = linhas.filter((l) => !l.erro);
  const medidas = [];
  for (const metrica of metricas) {
    const grupos = resumir(boas, metrica, desfecho);
    for (const [grupo, r] of Object.entries(grupos)) {
      if (!r?.n) continue;
      medidas.push({ metrica: `desfecho_${grupo}/${metrica}/mediana`, total: r.n, valor: r.mediana });
      medidas.push({ metrica: `desfecho_${grupo}/${metrica}/p90`, total: r.n, valor: r.p90 });
    }
  }
  const comTtfa = boas.filter((l) => l.ttfa_artigo_ms !== "" && l.ttfa_artigo_ms != null && Number.isFinite(Number(l.ttfa_artigo_ms)));
  const acima = comTtfa.filter((l) => Number(l.ttfa_artigo_ms) > TETO_MS).length;
  medidas.push({ metrica: `geral/ttfa_artigo_ms/acima_de_${TETO_MS}`, acertos: acima, total: comTtfa.length, valor: comTtfa.length ? acima / comTtfa.length : null });
  return medidas;
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const csvs = process.argv.slice(2);
  if (!csvs.length) {
    console.error("uso: node ferramentas/latencia-desfecho.mjs <csv> [...]");
    process.exit(2);
  }
  for (const c of csvs) {
    // O csv traz texto; a bancada ao vivo passa numeros. Celula vazia e
    // "nao medido" (null), nunca zero.
    const num = (x) => (x === "" || x == null ? null : Number(x));
    const linhas = lerCsv(await readFile(c, "utf8")).map((l) => ({ ...l, ttfa_artigo_ms: num(l.ttfa_artigo_ms), fim_ms: num(l.fim_ms) }));
    const medidas = medidasPorDesfecho(linhas);
    console.log(`\n${path.basename(c)}`);
    for (const m of medidas) console.log(`  ${m.metrica.padEnd(44)} ${m.acertos != null ? `${m.acertos}/${m.total}` : `${Math.round(m.valor)} ms, n ${m.total}`}`);
    await registrar("latencia-desfecho", { conjunto: "dev", config: { csv: path.basename(c) }, medidas });
  }
}
