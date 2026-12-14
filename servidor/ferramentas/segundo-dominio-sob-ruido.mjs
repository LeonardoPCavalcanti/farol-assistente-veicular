// O dominio de telemetria sob ruido de reconhecimento real, e a latencia de
// rotear por dominio (docs/rodadas/planos/2026-10-31-segundo-dominio-sob-ruido.md).
//   node ferramentas/segundo-dominio-sob-ruido.mjs
//
// Transcricoes do Whisper ja gravadas (dados/asr, voz Piper, ruido rosa), o
// roteador da producao com o dominio novo, a conta de pontuarCaso. Linha de
// base lexical, sem LLM e sem embeddings. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o ruido se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const DOMINIOS = ["conect2ai", "manual", "simbolos", "nenhum"];
const aqui = path.dirname(fileURLToPath(import.meta.url));
const roteador = montarRoteador(await carregarDados(), null, null);
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const porId = new Map(casos.map((c) => [c.id, c]));
const asr = JSON.parse(await readFile(path.join(aqui, "../dados/asr/transcricoes-dev-t2.json"), "utf8"));

/** Acumula uma transcricao pontuada na tabela da condicao. */
function acumular(tabela, caso, p) {
  const esperado = caso.dominio_esperado;
  const l = tabela[esperado] ??= { certo: 0, n: 0 };
  l.n++;
  if (p.roteamento) l.certo++;
  tabela.roubo ??= { certo: 0, n: 0 };
  if (esperado !== "conect2ai") {
    tabela.roubo.n++;
    if (p.obtido === "conect2ai") tabela.roubo.certo++;
  }
  return tabela;
}

const porCondicao = new Map();
const destinoDoErro = new Map();
for (const tr of asr.transcricoes) {
  const caso = porId.get(tr.id);
  if (!caso) continue;
  const p = pontuarCaso(caso, await roteador.rotear(tr.texto, {}), 0);
  acumular(porCondicao.get(tr.condicao) ?? porCondicao.set(tr.condicao, {}).get(tr.condicao), caso, p);
  if (caso.dominio_esperado === "conect2ai" && !p.roteamento) {
    const k = `${tr.condicao} ${tr.id} -> ${p.obtido}`;
    destinoDoErro.set(k, tr.texto);
  }
  if (caso.dominio_esperado !== "conect2ai" && p.obtido === "conect2ai") {
    console.log(`  ROUBO ${tr.condicao} ${tr.id} (${caso.dominio_esperado}): ${tr.texto}`);
  }
}

const cel = (l) => (l ? `${l.certo}/${l.n} ${formatarIc(wilson(l.certo, l.n))}`.padEnd(20) : "-".padEnd(20));
console.log("\nroteamento certo por dominio esperado (Wilson 95%), e roubo para conect2ai");
console.log(`condicao  ${DOMINIOS.map((d) => d.padEnd(20)).join("")}roubo`);
const medidas = [];
for (const [cond, t] of porCondicao) {
  console.log(`${cond.padEnd(9)} ${DOMINIOS.map((d) => cel(t[d])).join("")}${cel(t.roubo)}`);
  for (const d of [...DOMINIOS, "roubo"]) {
    if (t[d]) medidas.push({ metrica: `${d}_${cond}`, acertos: t[d].certo, total: t[d].n, valor: t[d].certo / t[d].n });
  }
}
console.log("\nperguntas de telemetria que nao foram para conect2ai:");
for (const [k, texto] of destinoDoErro) console.log(`  ${k} | ${texto}`);

// Latencia de rotear, em processo, nas perguntas limpas do gabarito.
const AQUECIMENTO = 3, REPETICOES = 20;
const tempos = new Map();
for (const c of casos) {
  for (let i = 0; i < AQUECIMENTO; i++) await roteador.rotear(c.pergunta, {});
  for (let i = 0; i < REPETICOES; i++) {
    const t0 = performance.now();
    const r = await roteador.rotear(c.pergunta, {});
    const ms = performance.now() - t0;
    const d = r.dominio ?? "nenhum";
    (tempos.get(d) ?? tempos.set(d, []).get(d)).push(ms);
  }
}
const quantil = (xs, q) => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
console.log(`\nlatencia de rotear por dominio obtido (${REPETICOES} repeticoes por pergunta limpa, ms)`);
for (const [d, xs] of [...tempos].sort()) {
  const med = quantil(xs, 0.5), p95 = quantil(xs, 0.95);
  console.log(`  ${d.padEnd(10)} n ${String(xs.length).padStart(4)}  mediana ${med.toFixed(3)}  p95 ${p95.toFixed(3)}`);
  medidas.push({ metrica: `latencia_rotear_mediana_ms_${d}`, total: xs.length, valor: med });
  medidas.push({ metrica: `latencia_rotear_p95_ms_${d}`, total: xs.length, valor: p95 });
}

await registrar("segundo-dominio-sob-ruido", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", asr: "dados/asr/transcricoes-dev-t2.json", repeticoes: REPETICOES, aquecimento: AQUECIMENTO },
  medidas,
});
