// O sistema inteiro nas 80 perguntas novas de escopo, sem LLM
// (docs/rodadas/planos/2026-11-27-porteiro-de-escopo.md, etapa A, item 4).
//   INDICE=indice-v2.json node ferramentas/sondas-escopo.mjs
//   INDICE=indice-v2.json PORTEIRO=embeddings node ferramentas/sondas-escopo.mjs
//
// Conta, por grupo, quantas perguntas o manual respondeu, quantas foram para
// outro dominio e quantas foram recusadas. Para as 60 de fora, responder e o
// erro; para as 20 de dentro, o numero so informa (ninguem conferiu se o
// manual trata de cada uma).
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv } from "./medicao.mjs";
import { registrar, carimboNatal } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

export const GRUPOS = ["longe-visto", "longe-novo", "perto", "dentro-espelho"];

/** Contagens por grupo a partir das linhas {grupo, dominio}. */
export function contarPorGrupo(linhas) {
  const saida = {};
  for (const grupo of GRUPOS) {
    const doGrupo = linhas.filter((l) => l.grupo === grupo);
    saida[grupo] = {
      total: doGrupo.length,
      manual: doGrupo.filter((l) => l.dominio === "manual").length,
      outro: doGrupo.filter((l) => l.dominio !== "manual" && l.dominio !== "nenhum").length,
      recusadas: doGrupo.filter((l) => l.dominio === "nenhum").length,
    };
  }
  return saida;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/escopo.csv"), "utf8"));
  const roteador = montarRoteador(await carregarDados(), null, null);
  const linhas = [];
  for (const s of sondas) {
    const r = await roteador.rotear(s.pergunta, {});
    linhas.push({ ...s, dominio: r.dominio ?? "nenhum", texto: r.resposta.texto, motivo: r.motivo ?? "" });
  }
  const c = contarPorGrupo(linhas);
  const medidas = [];
  const m = (metrica, a, n) => {
    const ic = wilson(a, n);
    console.log(`  ${metrica.padEnd(40)} ${String(a).padStart(2)}/${String(n).padEnd(2)} ${formatarIc(ic)}`);
    medidas.push({ metrica, acertos: a, total: n, valor: n ? a / n : 0, ic: [ic.baixo, ic.alto] });
  };
  console.log(`PERGUNTAS NOVAS DE ESCOPO (${sondas.length}), producao, sem LLM, porteiro ${process.env.PORTEIRO ?? "desligado"}`);
  for (const grupo of GRUPOS) {
    const nome = grupo.replace("-", "_");
    m(`${nome}_respondidas_pelo_manual`, c[grupo].manual, c[grupo].total);
    m(`${nome}_em_outro_dominio`, c[grupo].outro, c[grupo].total);
    m(`${nome}_recusadas`, c[grupo].recusadas, c[grupo].total);
  }
  const fora = linhas.filter((l) => l.esperado === "fora");
  m("fora_respondidas_pelo_manual", fora.filter((l) => l.dominio === "manual").length, fora.length);
  m("fora_respondidas_por_qualquer_dominio", fora.filter((l) => l.dominio !== "nenhum").length, fora.length);
  console.log(`  fora respondidas: ${fora.filter((l) => l.dominio !== "nenhum").map((l) => `${l.id}:${l.dominio}`).join(" ") || "nenhuma"}`);
  console.log(`  dentro respondidas: ${linhas.filter((l) => l.esperado === "dentro" && l.dominio !== "nenhum").map((l) => `${l.id}:${l.dominio}`).join(" ") || "nenhuma"}`);
  await registrar("sondas-escopo", { conjunto: "sondas", config: { arquivo: "dados/sondas/escopo.csv", llm: false }, medidas });
  const pasta = path.join(aqui, "../dados/exportacao");
  await mkdir(pasta, { recursive: true });
  const arq = path.join(pasta, `escopo-lado-a-lado-${carimboNatal()}.md`);
  await writeFile(arq, ["# Perguntas novas de escopo, lado a lado (sem LLM)", "",
    ...linhas.map((l) => `- **${l.id}** (${l.grupo}) ${l.pergunta}\n  - [${l.dominio}${l.motivo ? `: ${l.motivo}` : ""}] ${l.texto}`)].join("\n"), "utf8");
  console.log(`lado a lado: ${path.relative(process.cwd(), arq)}`);
}
