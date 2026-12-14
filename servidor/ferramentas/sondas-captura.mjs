// As 60 perguntas novas sobre a entrada do dominio de simbolos, sem LLM
// (docs/rodadas/planos/2026-11-27-captura-pelo-dominio-de-simbolos.md).
//   node ferramentas/sondas-captura.mjs
//   CAPTURA_SIMBOLOS=estrita node ferramentas/sondas-captura.mjs
//
// Por grupo: quantas perguntas vao para simbolos, quantas o manual responde,
// quantas vao para a telemetria e quantas sao recusadas.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { config } from "../src/config.js";
import { lerCsv } from "./medicao.mjs";
import { registrar, carimboNatal } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

export const GRUPOS = ["simbolo-novo", "manual-com-pista", "fora-com-pista"];

/** Contagens por grupo a partir das linhas {grupo, dominio}. */
export function contarCaptura(linhas, grupos = GRUPOS) {
  const saida = {};
  for (const grupo of grupos) {
    const doGrupo = linhas.filter((l) => l.grupo === grupo);
    const em = (dominio) => doGrupo.filter((l) => l.dominio === dominio).length;
    saida[grupo] = { total: doGrupo.length, simbolos: em("simbolos"), manual: em("manual"), conect2ai: em("conect2ai"), recusadas: em("nenhum") };
  }
  return saida;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  // O arquivo e o primeiro argumento: captura.csv (padrao) ou captura-2.csv.
  const arquivo = process.argv[2] ?? "captura.csv";
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas", arquivo), "utf8"));
  const grupos = [...new Set(sondas.map((s) => s.grupo))];
  const roteador = montarRoteador(await carregarDados(), null, null);
  const linhas = [];
  for (const s of sondas) {
    const r = await roteador.rotear(s.pergunta, {});
    linhas.push({ ...s, dominio: r.dominio ?? "nenhum", texto: r.resposta.texto, fonte: r.resposta.fonte ?? "" });
  }
  const c = contarCaptura(linhas, grupos);
  const medidas = [];
  const m = (metrica, a, n) => {
    const ic = wilson(a, n);
    console.log(`  ${metrica.padEnd(40)} ${String(a).padStart(2)}/${String(n).padEnd(2)} ${formatarIc(ic)}`);
    medidas.push({ metrica, acertos: a, total: n, valor: n ? a / n : 0, ic: [ic.baixo, ic.alto] });
  };
  console.log(`PERGUNTAS NOVAS DE CAPTURA (${sondas.length}), producao, sem LLM, entrada ${config.capturaSimbolos}`);
  for (const grupo of grupos) {
    const nome = grupo.replaceAll("-", "_");
    m(`${nome}_em_simbolos`, c[grupo].simbolos, c[grupo].total);
    m(`${nome}_respondidas_pelo_manual`, c[grupo].manual, c[grupo].total);
    m(`${nome}_recusadas`, c[grupo].recusadas, c[grupo].total);
    const ids = (dominio) => linhas.filter((l) => l.grupo === grupo && l.dominio === dominio).map((l) => l.id).join(" ") || "nenhuma";
    console.log(`    simbolos: ${ids("simbolos")}\n    manual:   ${ids("manual")}${c[grupo].conect2ai ? `\n    telemetria: ${ids("conect2ai")}` : ""}`);
  }
  await registrar("sondas-captura", { conjunto: "sondas", config: { arquivo: `dados/sondas/${arquivo}`, llm: false }, medidas });
  const pasta = path.join(aqui, "../dados/exportacao");
  await mkdir(pasta, { recursive: true });
  const arq = path.join(pasta, `${arquivo.replace(".csv", "")}-lado-a-lado-${config.capturaSimbolos}-${carimboNatal()}.md`);
  await writeFile(arq, [`# Perguntas novas de captura, lado a lado (sem LLM, entrada ${config.capturaSimbolos})`, "",
    ...linhas.map((l) => `- **${l.id}** (${l.grupo}) ${l.pergunta}\n  - [${l.dominio}${l.fonte ? `, ${l.fonte}` : ""}] ${l.texto}`)].join("\n"), "utf8");
  console.log(`lado a lado: ${path.relative(process.cwd(), arq)}`);
}
