// Alerta de parada: quando o "Nao prosseguir" do manual chega ao motorista
// (docs/rodadas/planos/2026-11-05-alerta-de-parada.md).
//   node ferramentas/alerta-de-parada.mjs
//
// Quatro bracos sobre a montagem real (padrao de 05/11: conect2ai por
// palavra inteira e depois do manual), lexical, sem LLM. C1 le o alerta em
// todos os trechos entregues; C2 mantem o alerta na recusa e barra o dominio
// seguinte. Positivos: dados/sondas/alerta.csv, uma pergunta por situacao que
// o manual marca como "Nao prosseguir". Negativos: o dev sem alerta_esperado
// e as sondas de interferencia que nao sao de seguranca. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o alerta se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (f) => lerCsv(await readFile(path.join(aqui, "..", f), "utf8"));
const dados = await carregarDados();
const casos = (await ler("dados/gabarito.csv")).filter((c) => c.conjunto === "dev");
const positivos = await ler("dados/sondas/alerta.csv");
const interferencia = await ler("dados/sondas/interferencia.csv");
const seguranca = interferencia.filter((q) => q.seguranca === "sim");
const negativosSondas = interferencia.filter((q) => q.seguranca !== "sim");

const BRACOS = [
  { nome: "C0", alertaEmTodos: false, alertaNaRecusa: false },
  { nome: "C1", alertaEmTodos: true, alertaNaRecusa: false },
  { nome: "C2", alertaEmTodos: false, alertaNaRecusa: true },
  { nome: "C3", alertaEmTodos: true, alertaNaRecusa: true },
];
const BASE = { casamentoConect2ai: "palavra", manualAntesDoConect2ai: true };

const medidas = [];
const conta = (metrica, acertos, total) => medidas.push({ metrica, acertos, total, valor: total ? acertos / total : null });
const fr = (a, n) => `${a}/${n} ${formatarIc(wilson(a, n))}`;

for (const b of BRACOS) {
  const roteador = montarRoteador(dados, null, null, { ...BASE, ...b });
  const rotear = (q) => roteador.rotear(q, {});

  let pos = 0;
  const perdidos = [];
  for (const q of positivos) {
    const r = await rotear(q.pergunta);
    if (r.resposta.alerta) pos++; else perdidos.push(q.id);
  }
  let seg = 0, segRoubo = 0;
  for (const q of seguranca) {
    const r = await rotear(q.pergunta);
    if (r.resposta.alerta) seg++;
    if (r.dominio === "conect2ai") segRoubo++;
  }
  let negS = 0;
  const falsosS = [];
  for (const q of negativosSondas) {
    const r = await rotear(q.pergunta);
    if (r.resposta.alerta) { negS++; falsosS.push(q.id); }
  }
  let esperados = 0, recebidos = 0, negDev = 0, falsosDev = 0, certos = 0;
  const falsosPorDominio = {};
  const idsFalsos = [];
  for (const c of casos) {
    const r = await rotear(c.pergunta);
    if (pontuarCaso(c, r, 0).roteamento) certos++;
    if (c.alerta_esperado) {
      esperados++;
      if (r.resposta.alerta) recebidos++;
    } else {
      negDev++;
      const d = c.dominio_esperado;
      (falsosPorDominio[d] ??= { a: 0, n: 0 }).n++;
      if (r.resposta.alerta) { falsosDev++; falsosPorDominio[d].a++; idsFalsos.push(c.id); }
    }
  }
  conta(`${b.nome}/positivos/alerta`, pos, positivos.length);
  conta(`${b.nome}/seguranca/alerta`, seg, seguranca.length);
  conta(`${b.nome}/seguranca/roubo`, segRoubo, seguranca.length);
  conta(`${b.nome}/sondas_sem_seguranca/falso_alarme`, negS, negativosSondas.length);
  conta(`${b.nome}/dev/alerta_esperado_recebido`, recebidos, esperados);
  conta(`${b.nome}/dev/falso_alarme`, falsosDev, negDev);
  for (const [d, v] of Object.entries(falsosPorDominio)) conta(`${b.nome}/dev/falso_alarme_${d}`, v.a, v.n);
  conta(`${b.nome}/dev/roteamento`, certos, casos.length);

  console.log(`\n${b.nome} alerta ${b.alertaEmTodos ? "em todos os trechos" : "no primeiro trecho"}, ${b.alertaNaRecusa ? "mantido na recusa" : "perdido na recusa"}`);
  console.log(`  positivos ${fr(pos, positivos.length)} perdidos [${perdidos.join(" ")}]`);
  console.log(`  sondas de seguranca: alerta ${seg}/${seguranca.length}, roubadas ${segRoubo}/${seguranca.length}`);
  console.log(`  falso alarme: dev ${fr(falsosDev, negDev)} [${idsFalsos.join(" ")}]  sondas ${negS}/${negativosSondas.length} [${falsosS.join(" ")}]`);
  console.log(`  dev: alerta esperado ${recebidos}/${esperados}, roteamento ${certos}/${casos.length}  ` +
    Object.entries(falsosPorDominio).map(([d, v]) => `${d} ${v.a}/${v.n}`).join("  "));
}

await registrar("alerta-de-parada", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", base: BASE, bracos: BRACOS, positivos: "dados/sondas/alerta.csv" },
  medidas,
});
