// Medida da correcao de palavra mal ouvida (src/busca/correcaoAsr.js), no dev.
//   node ferramentas/correcao-asr.mjs
//
// A regra foi commitada antes desta medida (b6fe2de). Tres populacoes:
//   - o gabarito limpo: toda correcao aqui e troca de texto que o motorista
//     disse certo, entao o ideal e zero;
//   - as fora de escopo limpas, o numero que reprovou o detector do ADR 12
//     (8 de 11 marcadas);
//   - as transcricoes reais do Whisper sob ruido (dados/asr, voz Piper): cada
//     uma roteada sem e com a correcao, e conta quantas melhoram e quantas
//     pioram. Certo = dominio certo e, quando se aplica, simbolo certo, pagina
//     certa e recusa certa.
// Linha de base lexical, sem LLM e sem embeddings. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador, montarCorretorAsr } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a correcao se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const dados = await carregarDados();
const corretor = await montarCorretorAsr(dados);
const roteador = montarRoteador(dados, null, null);
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const porId = new Map(casos.map((c) => [c.id, c]));

const fmt = (t) => t.map((x) => `${x.de}>${x.para}`).join(", ");
const limpas = casos.map((c) => ({ c, t: corretor.corrigir(c.pergunta).trocas })).filter((x) => x.t.length);
const fora = casos.filter((c) => c.fora_de_escopo === "sim");
const foraTrocadas = limpas.filter((x) => x.c.fora_de_escopo === "sim");
console.log(`gabarito limpo: ${limpas.length} de ${casos.length} perguntas com troca`);
for (const x of limpas) console.log(`  ${x.c.id} ${fmt(x.t)}  | ${x.c.pergunta}`);
console.log(`fora de escopo limpas: ${foraTrocadas.length} de ${fora.length} com troca`);

const certo = (p) => p.roteamento && p.simboloOk !== false && p.paginaOk !== false && p.recusaOk !== false;
const asr = JSON.parse(await readFile(path.join(aqui, "../dados/asr/transcricoes-dev-t2.json"), "utf8"));
const porCondicao = new Map();
const trocasVistas = new Map();
for (const tr of asr.transcricoes) {
  const caso = porId.get(tr.id);
  if (!caso) continue;
  const linha = porCondicao.get(tr.condicao) ?? { n: 0, comTroca: 0, melhorou: 0, piorou: 0 };
  porCondicao.set(tr.condicao, linha);
  linha.n++;
  const { texto, trocas } = corretor.corrigir(tr.texto);
  if (!trocas.length) continue;
  linha.comTroca++;
  for (const t of trocas) {
    const k = `${t.de.toLowerCase()}>${t.para}`;
    trocasVistas.set(k, (trocasVistas.get(k) ?? 0) + 1);
  }
  const antes = certo(pontuarCaso(caso, await roteador.rotear(tr.texto, {}), 0));
  const depois = certo(pontuarCaso(caso, await roteador.rotear(texto, {}), 0));
  if (!antes && depois) linha.melhorou++;
  if (antes && !depois) {
    linha.piorou++;
    console.log(`  piorou ${tr.id} ${tr.condicao}: ${fmt(trocas)} | ${tr.texto}`);
  }
}
console.log("\ncondicao   n  com troca  melhorou  piorou");
const total = { n: 0, comTroca: 0, melhorou: 0, piorou: 0 };
for (const [cond, l] of porCondicao) {
  console.log(`${cond.padEnd(8)} ${String(l.n).padStart(4)} ${String(l.comTroca).padStart(9)} ${String(l.melhorou).padStart(9)} ${String(l.piorou).padStart(7)}`);
  for (const k of Object.keys(total)) total[k] += l[k];
}
console.log(`${"total".padEnd(8)} ${String(total.n).padStart(4)} ${String(total.comTroca).padStart(9)} ${String(total.melhorou).padStart(9)} ${String(total.piorou).padStart(7)}`);
console.log("\ntrocas nas transcricoes:", [...trocasVistas].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} (${n})`).join(", ") || "nenhuma");

const fracao = (metrica, acertos, totalDe) => ({ metrica, acertos, total: totalDe, valor: totalDe ? acertos / totalDe : 0 });
await registrar("correcao-asr", {
  conjunto: "dev",
  config: { regra: "b6fe2de", busca: "lexical", llm: "nenhum", asr: "dados/asr/transcricoes-dev-t2.json" },
  medidas: [
    fracao("gabarito_limpo_com_troca", limpas.length, casos.length),
    fracao("fora_de_escopo_limpas_com_troca", foraTrocadas.length, fora.length),
    fracao("asr_transcricoes_com_troca", total.comTroca, total.n),
    fracao("asr_trocas_que_acertam", total.melhorou, total.comTroca),
    fracao("asr_trocas_que_erram", total.piorou, total.comTroca),
  ],
});
