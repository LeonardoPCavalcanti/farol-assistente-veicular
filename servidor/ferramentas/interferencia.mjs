// Interferencia entre dominios: o vocabulario do conect2ai, portado do
// Glasses2Car, rouba pergunta do manual? (docs/rodadas/planos/
// 2026-11-05-interferencia-entre-dominios.md)
//   node ferramentas/interferencia.mjs
//
// Quatro bracos com a montagem real (montarRoteador), lexical, sem LLM:
// casamento por substring ou por palavra inteira, e o conect2ai antes ou
// depois do manual. Mede o dev do gabarito, as sondas de dados/sondas e a
// exposicao: quantos trechos do proprio manual o vocabulario reconheceria
// como pergunta de telemetria. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { intencaoDe } from "../src/dominios/conect2ai.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a interferencia se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const dados = await carregarDados();
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/interferencia.csv"), "utf8"));

const BRACOS = [
  { nome: "A0", casamentoConect2ai: "substring", manualAntesDoConect2ai: false },
  { nome: "A1", casamentoConect2ai: "palavra", manualAntesDoConect2ai: false },
  { nome: "A2", casamentoConect2ai: "substring", manualAntesDoConect2ai: true },
  { nome: "A3", casamentoConect2ai: "palavra", manualAntesDoConect2ai: true },
];

const medidas = [];
const fr = (a, n) => `${a}/${n} ${formatarIc(wilson(a, n))}`;
const conta = (metrica, acertos, total) => medidas.push({ metrica, acertos, total, valor: total ? acertos / total : null });

// Exposicao: independe da ordem, so do casamento.
const trechos = dados.indice.trechos;
for (const casamento of ["substring", "palavra"]) {
  const n = trechos.filter((t) => intencaoDe(t.texto, casamento)).length;
  console.log(`exposicao ${casamento}: ${n}/${trechos.length} trechos do manual seriam lidos como telemetria`);
  conta(`exposicao/${casamento}`, n, trechos.length);
}

for (const b of BRACOS) {
  const roteador = montarRoteador(dados, null, null, b);
  // Dev do gabarito.
  let certos = 0, roubo = 0, naoTele = 0;
  const porDominio = {};
  for (const c of casos) {
    const r = await roteador.rotear(c.pergunta, {});
    const p = pontuarCaso(c, r, 0);
    const d = c.dominio_esperado;
    (porDominio[d] ??= { a: 0, n: 0 }).n++;
    if (p.roteamento) { certos++; porDominio[d].a++; }
    if (d !== "conect2ai") { naoTele++; if (p.obtido === "conect2ai") roubo++; }
  }
  conta(`${b.nome}/dev/roteamento`, certos, casos.length);
  conta(`${b.nome}/dev/roubo`, roubo, naoTele);
  for (const [d, v] of Object.entries(porDominio)) conta(`${b.nome}/dev/${d}`, v.a, v.n);

  // Sondas.
  const s = { roubo: [0, 0], rouboSeg: [0, 0], alertaSeg: [0, 0], tele: [0, 0] };
  const roubadas = [];
  for (const q of sondas) {
    const r = await roteador.rotear(q.pergunta, {});
    if (q.esperado === "conect2ai") {
      s.tele[1]++;
      if (r.dominio === "conect2ai") s.tele[0]++;
      continue;
    }
    s.roubo[1]++;
    if (r.dominio === "conect2ai") { s.roubo[0]++; roubadas.push(q.id); }
    if (q.seguranca === "sim") {
      s.rouboSeg[1]++; s.alertaSeg[1]++;
      if (r.dominio === "conect2ai") s.rouboSeg[0]++;
      if (r.resposta?.alerta) s.alertaSeg[0]++;
    }
  }
  conta(`${b.nome}/sondas/roubo`, ...s.roubo);
  conta(`${b.nome}/sondas/roubo_seguranca`, ...s.rouboSeg);
  conta(`${b.nome}/sondas/alerta_seguranca`, ...s.alertaSeg);
  conta(`${b.nome}/sondas/telemetria`, ...s.tele);

  const pd = Object.entries(porDominio).map(([d, v]) => `${d} ${v.a}/${v.n}`).join("  ");
  console.log(`\n${b.nome} casamento ${b.casamentoConect2ai}, ${b.manualAntesDoConect2ai ? "manual antes" : "conect2ai antes"}`);
  console.log(`  dev: roteamento ${fr(certos, casos.length)}  roubo ${roubo}/${naoTele}  ${pd}`);
  console.log(`  sondas: roubo ${fr(...s.roubo)} [${roubadas.join(" ")}]  seguranca roubada ${s.rouboSeg[0]}/${s.rouboSeg[1]}  ` +
    `alerta ${s.alertaSeg[0]}/${s.alertaSeg[1]}  telemetria ${fr(...s.tele)}`);
}

await registrar("interferencia", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", sondas: "dados/sondas/interferencia.csv", bracos: BRACOS },
  medidas,
});
