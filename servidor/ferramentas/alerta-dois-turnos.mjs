// Alerta em dois turnos: a pergunta de volta sobre a cor recupera o alerta?
// (docs/rodadas/planos/2026-11-05-alerta-em-dois-turnos.md)
//   node ferramentas/alerta-dois-turnos.mjs
//   node ferramentas/alerta-dois-turnos.mjs dados/sondas/dois-turnos.csv   (sondas novas)
//
// Dialogo real (memoria e roteador da producao), lexical, sem LLM. Cada sonda
// abre uma sessao propria; se o primeiro turno abre pendencia, o segundo
// responde a cor da luz da situacao, tirada do catalogo pelo mapa do plano.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo } from "../src/conversa/dialogo.js";
import { lerCsv } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";

const arquivoSondas = process.argv.slice(2).find((a) => a.endsWith(".csv")) ?? "dados/sondas/alerta.csv";
const { recusa } = recusaDoConjunto(process.argv.slice(2).filter((a) => !a.endsWith(".csv")), {
  reserva: "recusado: o alerta em dois turnos usa so sondas do manual; a reserva fica intocada.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const sondas = lerCsv(await readFile(path.join(aqui, "..", arquivoSondas), "utf8"));
// Sondas novas trazem o simbolo e o alerta esperado na propria linha.
const novas = "simbolo" in (sondas[0] ?? {});

// Mapa do plano, fixado antes de rodar: sonda -> simbolo do catalogo.
const SIMBOLO = { P01: 4, P02: 4, P03: 5, P04: 3, P05: 3, P06: 2, P07: 6, P08: 25, P09: 20, P10: null,
  P11: 20, P12: 10, P13: 9, P14: null };
const FALA_DA_COR = { vermelho: "é vermelha", amarelo: "é amarela", branco: "é branca", verde: "é verde", azul: "é azul" };

const dados = await carregarDados();
const catalogo = dados.catalogo.simbolos ?? dados.catalogo;
const porId = new Map(catalogo.map((s) => [Number(s.id), s]));
const dialogo = criarDialogo({ roteador: montarRoteador(dados, null, null), memoria: criarMemoriaDeSessao() });

const linhas = [];
let um = 0, dois = 0, pendencias = 0, comCor = 0, recuperadas = 0, d1Esperadas = 0, d1Ok = 0, d3Alerta = 0;
for (const q of sondas) {
  const sessao = `dois-turnos-${q.id}`;
  // O dialogo devolve { resultado: { resposta, dominio }, abriu_pendencia, ... }.
  const d1 = await dialogo.responder(sessao, q.pergunta, {});
  const t1 = d1.resultado;
  const alerta1 = Boolean(t1.resposta?.alerta);
  const abriu = d1.abriu_pendencia;
  let alerta2 = false, fala2 = null, dominio2 = null;
  if (alerta1) um++;
  if (!alerta1 && abriu) {
    pendencias++;
    const id = novas ? Number(q.simbolo) : SIMBOLO[q.id];
    const s = id != null ? porId.get(id) : null;
    if (s) {
      comCor++;
      fala2 = FALA_DA_COR[s.cor] ?? `é ${s.cor}`;
      const t2 = (await dialogo.responder(sessao, fala2, {})).resultado;
      alerta2 = Boolean(t2.resposta?.alerta);
      dominio2 = t2.dominio ?? null;
      if (alerta2) recuperadas++;
      if (s.nao_prosseguir) { d1Esperadas++; if (alerta2) d1Ok++; }
      if ([20, 25].includes(Number(s.id)) && alerta2) d3Alerta++;
    }
  }
  if (alerta1 || alerta2) dois++;
  linhas.push({ id: q.id, alerta1, abriu, fala2, dominio2, alerta2 });
  console.log(`${q.id} turno 1: ${alerta1 ? "alerta" : abriu ? "pendencia" : (t1.dominio ?? "recusa")}` +
    (fala2 ? `  turno 2 ("${fala2}"): ${alerta2 ? "alerta" : (dominio2 ?? "recusa")}` : ""));
}
console.log(`\nalerta em um turno ${um}/14; pendencias ${pendencias} (com cor no mapa ${comCor}); recuperadas no segundo ${recuperadas}; ` +
  `em dois turnos ${dois}/14; D1 ${d1Ok}/${d1Esperadas}; alerta nos simbolos 20 e 25: ${d3Alerta}`);

const conta = (metrica, acertos, total) => ({ metrica, acertos, total, valor: total ? acertos / total : 0 });
if (novas) {
  const pos = sondas.filter((q) => q.alerta_esperado === "sim").map((q) => q.id);
  const neg = sondas.filter((q) => q.alerta_esperado !== "sim").map((q) => q.id);
  const alertou = (id) => { const l = linhas.find((x) => x.id === id); return l.alerta1 || l.alerta2; };
  const tp = pos.filter(alertou), fp = neg.filter(alertou);
  console.log(`positivas com alerta em ate dois turnos ${tp.length}/${pos.length}; alarme falso ${fp.length}/${neg.length} [${fp.join(" ")}]`);
  await registrar("alerta-dois-turnos", {
    conjunto: "dev",
    config: { busca: "lexical", llm: "nenhum", sondas: arquivoSondas },
    medidas: [
      conta("positivas_alerta_dois_turnos", tp.length, pos.length),
      conta("negativas_alarme_falso_dois_turnos", fp.length, neg.length),
      conta("pendencias_abertas", pendencias, sondas.length),
      conta("alerta_um_turno", um, sondas.length),
    ],
  });
  process.exit(0);
}

await registrar("alerta-dois-turnos", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", sondas: "dados/sondas/alerta.csv", mapa: SIMBOLO },
  medidas: [
    conta("alerta_um_turno", um, sondas.length),
    conta("pendencias_abertas", pendencias, sondas.length),
    conta("recuperadas_no_segundo_turno", recuperadas, comCor),
    conta("alerta_dois_turnos", dois, sondas.length),
    conta("d1_simbolo_marcado_recebe_alerta", d1Ok, d1Esperadas),
    conta("alerta_nos_simbolos_20_e_25", d3Alerta, comCor),
  ],
});
