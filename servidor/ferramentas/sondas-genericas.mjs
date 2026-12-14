// Perguntas genericas, fora do gabarito, respondidas sem LLM e sem rede
// (docs/rodadas/planos/2026-11-27-perguntas-genericas.md).
//   node ferramentas/sondas-genericas.mjs
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv } from "./medicao.mjs";
import { registrar, carimboNatal } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

/** A pagina da resposta cai na janela da secao: de 2 antes a 12 depois do titulo. */
export function naJanela(pagina, paginaDaSecao) {
  return Number.isFinite(pagina) && pagina >= paginaDaSecao - 2 && pagina <= paginaDaSecao + 12;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/genericas.csv"), "utf8"));
  const roteador = montarRoteador(await carregarDados(), null, null);
  const linhas = [];
  for (const s of sondas) {
    const r = await roteador.rotear(s.pergunta, {});
    const ext = r.resposta.extrativa ?? null;
    const pagina = ext?.pagina ?? Number(/pagina (\d+)/.exec(r.resposta.fonte ?? "")?.[1]);
    linhas.push({ ...s, dominio: r.dominio ?? "nenhum", texto: r.resposta.texto, extraida: !!ext,
      pagina: Number.isFinite(pagina) ? pagina : null,
      janela: s.esperado === "manual" && r.dominio === "manual" ? naJanela(pagina, Number(s.pagina_da_secao)) : null });
  }
  const fora = linhas.filter((l) => l.esperado === "nenhum");
  const man = linhas.filter((l) => l.esperado === "manual");
  const resp = man.filter((l) => l.dominio === "manual");
  const outro = man.filter((l) => l.dominio !== "manual" && l.dominio !== "nenhum");
  const conta = (metrica, a, n) => ({ metrica, acertos: a, total: n, valor: n ? a / n : 0, ic: n ? Object.values(wilson(a, n)).slice(1, 3) : null });
  const medidas = [
    conta("fora_de_escopo_recusadas", fora.filter((l) => l.dominio === "nenhum").length, fora.length),
    conta("manual_respondidas", resp.length, man.length),
    conta("manual_recusadas", man.filter((l) => l.dominio === "nenhum").length, man.length),
    conta("manual_em_outro_dominio", outro.length, man.length),
    conta("respondidas_com_frase_extraida", resp.filter((l) => l.extraida).length, resp.length),
    conta("respondidas_com_pagina_na_secao", resp.filter((l) => l.janela).length, resp.length),
  ];
  console.log(`PERGUNTAS GENERICAS (${sondas.length}), producao, sem LLM`);
  for (const m of medidas) console.log(`  ${m.metrica.padEnd(34)} ${m.acertos}/${m.total} ${formatarIc(wilson(m.acertos, m.total))}`);
  console.log(`  em outro dominio: ${outro.map((l) => `${l.id}:${l.dominio}`).join(" ") || "nenhuma"}`);
  console.log(`  fora da janela:   ${resp.filter((l) => !l.janela).map((l) => `${l.id}:p${l.pagina}`).join(" ") || "nenhuma"}`);
  await registrar("sondas-genericas", { conjunto: "sondas", config: { arquivo: "dados/sondas/genericas.csv", llm: false, janela: "[-2, +12]" }, medidas });
  const pasta = path.join(aqui, "../dados/exportacao");
  await mkdir(pasta, { recursive: true });
  const arq = path.join(pasta, `genericas-lado-a-lado-${carimboNatal()}.md`);
  await writeFile(arq, ["# Perguntas genericas, lado a lado (sem LLM)", "",
    ...linhas.map((l) => `- **${l.id}** (${l.esperado}, secao p.${l.pagina_da_secao || "-"}) ${l.pergunta}\n  - [${l.dominio}${l.janela === false ? ", fora da janela" : ""}] ${l.texto}`)].join("\n"), "utf8");
  console.log(`lado a lado: ${path.relative(process.cwd(), arq)}`);
}
