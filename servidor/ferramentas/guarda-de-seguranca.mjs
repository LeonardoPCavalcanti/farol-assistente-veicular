// Guarda de seguranca: o manual segura a pergunta que cita um caso de "nao
// prosseguir" (docs/rodadas/planos/2026-11-05-guarda-de-seguranca.md).
//   node ferramentas/guarda-de-seguranca.mjs
//
// Dois bracos com a montagem real, lexical, sem LLM: G0 e a producao de 05/11,
// G1 liga a guarda. Mede o dev do gabarito, as sondas novas de teste
// (guarda.csv), as ja vistas (reivindicacao.csv e interferencia.csv) e as de
// alerta. Copia de reivindicacao.mjs com outros bracos e conjuntos. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a guarda se mede so no conjunto dev; a reserva fica intocada.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (rel) => lerCsv(await readFile(path.join(aqui, "..", rel), "utf8"));
const dados = await carregarDados();
const casos = (await ler("dados/gabarito.csv")).filter((c) => c.conjunto === "dev");
const CONJUNTOS = { novas: await ler("dados/sondas/guarda.csv"), H: await ler("dados/sondas/reivindicacao.csv"),
  antigas: await ler("dados/sondas/interferencia.csv") };
const alertas = await ler("dados/sondas/alerta.csv");

// O resto da montagem e o padrao de 05/11 (palavra inteira, manual antes).
const BRACOS = [
  { nome: "G0", casamentoConect2ai: "palavra", manualAntesDoConect2ai: true, reivindicacao: false, guardaDeSeguranca: false },
  { nome: "G1", casamentoConect2ai: "palavra", manualAntesDoConect2ai: true, reivindicacao: false, guardaDeSeguranca: true },
];

const medidas = [];
const fr = (a, n) => `${a}/${n} ${formatarIc(wilson(a, n))}`;
const conta = (metrica, acertos, total) => medidas.push({ metrica, acertos, total, valor: total ? acertos / total : null });

for (const b of BRACOS) {
  const roteador = montarRoteador(dados, null, null, b);
  console.log(`\n${b.nome} guarda ${b.guardaDeSeguranca ? "ligada" : "desligada"}`);

  let certos = 0, roubo = 0, naoTele = 0, alertaEsp = 0, alertaRec = 0, negDev = 0, falsosDev = 0;
  const porDominio = {}, mudou = [];
  for (const c of casos) {
    const r = await roteador.rotear(c.pergunta, {});
    const p = pontuarCaso(c, r, 0);
    const d = c.dominio_esperado;
    (porDominio[d] ??= { a: 0, n: 0 }).n++;
    if (p.roteamento) { certos++; porDominio[d].a++; }
    if (d !== "conect2ai") { naoTele++; if (r.dominio === "conect2ai") roubo++; }
    if (c.alerta_esperado) { alertaEsp++; if (r.resposta.alerta) alertaRec++; }
    else { negDev++; if (r.resposta.alerta) falsosDev++; }
    if (/^reivindicada/.test(r.motivo ?? "")) mudou.push(c.id);
  }
  conta(`${b.nome}/dev/roteamento`, certos, casos.length);
  conta(`${b.nome}/dev/roubo`, roubo, naoTele);
  conta(`${b.nome}/dev/barradas`, mudou.length, casos.length);
  conta(`${b.nome}/dev/alerta_esperado_recebido`, alertaRec, alertaEsp);
  conta(`${b.nome}/dev/falso_alarme`, falsosDev, negDev);
  for (const [d, v] of Object.entries(porDominio)) conta(`${b.nome}/dev/${d}`, v.a, v.n);
  console.log(`  dev: roteamento ${fr(certos, casos.length)}  roubo ${roubo}/${naoTele}  barradas ${mudou.length} [${mudou.join(" ")}]  ` +
    Object.entries(porDominio).map(([d, v]) => `${d} ${v.a}/${v.n}`).join("  ") +
    `  alerta ${alertaRec}/${alertaEsp}  falso alarme ${falsosDev}/${negDev}`);

  for (const [nome, sondas] of Object.entries(CONJUNTOS)) {
    const s = { seg: [0, 0], semRisco: [0, 0], tele: [0, 0], barradas: [0, sondas.length] };
    const roubadas = [], teleErrada = [];
    for (const q of sondas) {
      const r = await roteador.rotear(q.pergunta, {});
      if (/^reivindicada/.test(r.motivo ?? "")) s.barradas[0]++;
      if (q.esperado === "conect2ai") {
        s.tele[1]++;
        if (r.dominio === "conect2ai") s.tele[0]++; else teleErrada.push(q.id);
        continue;
      }
      const alvo = q.seguranca === "sim" ? s.seg : s.semRisco;
      alvo[1]++;
      if (r.dominio === "conect2ai") { alvo[0]++; roubadas.push(q.id); }
    }
    conta(`${b.nome}/${nome}/roubo_seguranca`, ...s.seg);
    conta(`${b.nome}/${nome}/roubo_sem_risco`, ...s.semRisco);
    conta(`${b.nome}/${nome}/telemetria`, ...s.tele);
    conta(`${b.nome}/${nome}/barradas`, ...s.barradas);
    console.log(`  sondas ${nome}: seguranca roubada ${fr(...s.seg)}  sem risco roubada ${s.semRisco[0]}/${s.semRisco[1]} ` +
      `[${roubadas.join(" ")}]  telemetria ${fr(...s.tele)} [perdidas ${teleErrada.join(" ")}]  barradas ${s.barradas[0]}`);
  }

  let pos = 0;
  for (const q of alertas) if ((await roteador.rotear(q.pergunta, {})).resposta.alerta) pos++;
  conta(`${b.nome}/alerta/positivos`, pos, alertas.length);
  console.log(`  alerta: positivos ${pos}/${alertas.length}`);
}

await registrar("guarda-de-seguranca", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", sondas: ["dados/sondas/guarda.csv", "dados/sondas/reivindicacao.csv", "dados/sondas/interferencia.csv", "dados/sondas/alerta.csv"], bracos: BRACOS },
  medidas,
});
