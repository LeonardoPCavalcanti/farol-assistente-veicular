// Resposta extrativa contra resposta de pagina e contra o LLM congelado
// (docs/rodadas/planos/2026-11-27-resposta-extrativa.md). So o dev.
//   node ferramentas/medida-extrativa.mjs                       corte de producao (0,275)
//   LIMIAR_CONFIANCA=0.10 node ferramentas/medida-extrativa.mjs  corte do modo conectado
//
// Lexical, sem LLM e sem rede. A cobertura da referencia e a fracao das
// palavras de conteudo da resposta de referencia do gabarito que aparecem na
// resposta (mesma tokenizacao da busca). Grava o lado a lado em
// dados/exportacao/, fora do git, para julgamento humano.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { config } from "../src/config.js";
import { tokenizar } from "../src/busca/lexical.js";
import { lerCsv } from "./medicao.mjs";
import { recusaDoConjunto, registrar, carimboNatal } from "./comum.mjs";
import { percentil } from "../src/telemetria/estatistica.js";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a resposta extrativa se mede so no conjunto dev; a reserva fica intocada.",
});
if (recusa) { console.error(recusa); process.exit(1); }

/** Fracao dos termos de conteudo da referencia presentes na resposta. */
export function coberturaDaReferencia(referencia, resposta) {
  const ref = [...new Set(tokenizar(referencia))];
  if (!ref.length) return null;
  const tem = new Set(tokenizar(resposta));
  return ref.filter((t) => tem.has(t)).length / ref.length;
}
const paginasDe = (s) => [...String(s ?? "").matchAll(/\d+/g)].map((m) => +m[0]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"))
    .filter((c) => c.conjunto === "dev" && c.dominio_esperado === "manual");
  const congelado = JSON.parse(await readFile(path.join(aqui, "../dados/julgamento/t1/respostas-dev-lexical-010.json"), "utf8"));
  const llmPorId = new Map(congelado.respostas.map((r) => [r.id, r]));
  const dados = await carregarDados();
  const pagina = montarRoteador(dados, null, null, { extrativa: false });
  const extrativa = montarRoteador(dados, null, null, { extrativa: true });
  const limiar = config.limiarConfianca;

  const linhas = [];
  for (const c of casos) {
    const rp = await pagina.rotear(c.pergunta, {});
    const re = await extrativa.rotear(c.pergunta, {});
    if (rp.dominio !== re.dominio) throw new Error(`${c.id}: a opcao mudou o roteamento (${rp.dominio} contra ${re.dominio})`);
    if (re.dominio !== "manual") continue;
    const ext = re.resposta.extrativa ?? null;
    const llm = llmPorId.get(c.id);
    const llmRespondeu = llm?.obtido === "manual" && !/^N[aã]o encontrei isso no manual/i.test(llm.texto ?? "");
    const canonicas = paginasDe(c.fonte_canonica);
    linhas.push({
      id: c.id, pergunta: c.pergunta, referencia: c.resposta_referencia,
      texto_pagina: rp.resposta.texto, texto_extrativa: re.resposta.texto, caiu: !ext,
      palavras: ext ? ext.frases.join(" ").split(/\s+/).length : null,
      cob_pagina: coberturaDaReferencia(c.resposta_referencia, rp.resposta.texto),
      cob_extrativa: coberturaDaReferencia(c.resposta_referencia, re.resposta.texto),
      cob_llm: llmRespondeu ? coberturaDaReferencia(c.resposta_referencia, llm.texto) : null,
      texto_llm: llmRespondeu ? llm.texto : null,
      pag_exata: ext ? canonicas.includes(ext.pagina) : null,
      pag_perto: ext ? canonicas.some((p) => Math.abs(p - ext.pagina) <= 2) : null,
    });
  }

  const n = linhas.length;
  const med = (v) => { const x = v.filter((y) => y !== null); return x.length ? +percentil(x, 50).toFixed(3) : null; };
  const comExt = linhas.filter((l) => !l.caiu);
  const pares = linhas.filter((l) => l.cob_llm !== null && !l.caiu);
  const difs = pares.map((l) => l.cob_llm - l.cob_extrativa);
  const dentro = comExt.filter((l) => l.palavras >= 8 && l.palavras <= 60).length;
  const rot = `limiar_${String(limiar).replace(".", "")}`;
  console.log(`\nRESPOSTA EXTRATIVA, dev, manual, limiar ${limiar}: ${n} de ${casos.length} respondidas pelo manual`);
  console.log(`  cairam para a resposta de pagina        ${linhas.length - comExt.length}/${n}`);
  console.log(`  cobertura da referencia, mediana        pagina ${med(linhas.map((l) => l.cob_pagina))}  extrativa ${med(linhas.map((l) => l.cob_extrativa))}  LLM congelado ${med(linhas.map((l) => l.cob_llm))} (n ${linhas.filter((l) => l.cob_llm !== null).length})`);
  console.log(`  pares com LLM: mediana de (LLM - extrativa) ${med(difs)} em ${pares.length}; extrativa maior em ${difs.filter((d) => d < 0).length}, igual em ${difs.filter((d) => d === 0).length}, menor em ${difs.filter((d) => d > 0).length}`);
  console.log(`  de 8 a 60 palavras                      ${dentro}/${comExt.length}`);
  console.log(`  frase da pagina canonica (exata, a ate 2) ${comExt.filter((l) => l.pag_exata).length}/${comExt.length}, ${comExt.filter((l) => l.pag_perto).length}/${comExt.length}`);
  console.log(`  extrativa cobre mais que a de pagina em ${linhas.filter((l) => l.cob_extrativa > l.cob_pagina).length}/${n}`);

  const medidas = [
    { metrica: `${rot}/respondidas`, acertos: n, total: casos.length, valor: n / casos.length },
    { metrica: `${rot}/caiu_para_pagina`, acertos: n - comExt.length, total: n, valor: n ? (n - comExt.length) / n : 0 },
    { metrica: `${rot}/cobertura_mediana_pagina`, total: n, valor: med(linhas.map((l) => l.cob_pagina)) ?? 0 },
    { metrica: `${rot}/cobertura_mediana_extrativa`, total: n, valor: med(linhas.map((l) => l.cob_extrativa)) ?? 0 },
    { metrica: `${rot}/de_8_a_60_palavras`, acertos: dentro, total: comExt.length, valor: comExt.length ? dentro / comExt.length : 0 },
    { metrica: `${rot}/pagina_exata`, acertos: comExt.filter((l) => l.pag_exata).length, total: comExt.length, valor: comExt.length ? comExt.filter((l) => l.pag_exata).length / comExt.length : 0 },
    { metrica: `${rot}/pagina_perto`, acertos: comExt.filter((l) => l.pag_perto).length, total: comExt.length, valor: comExt.length ? comExt.filter((l) => l.pag_perto).length / comExt.length : 0 },
  ];
  if (pares.length) {
    medidas.push({ metrica: `${rot}/cobertura_mediana_llm_congelado`, total: linhas.filter((l) => l.cob_llm !== null).length, valor: med(linhas.map((l) => l.cob_llm)) });
    medidas.push({ metrica: `${rot}/mediana_llm_menos_extrativa`, total: pares.length, valor: med(difs) });
    medidas.push({ metrica: `${rot}/extrativa_cobre_menos_que_llm`, acertos: difs.filter((d) => d > 0).length, total: pares.length, valor: difs.filter((d) => d > 0).length / pares.length });
  }
  await registrar("medida-extrativa", { conjunto: "dev", config: { limiar, busca: "lexical", llm: false, congelado: "t1/respostas-dev-lexical-010.json" }, medidas });

  const pasta = path.join(aqui, "../dados/exportacao");
  await mkdir(pasta, { recursive: true });
  const md = [`# Resposta extrativa, lado a lado (dev, manual, limiar ${limiar})`, "",
    ...linhas.flatMap((l) => [`## ${l.id} ${l.pergunta}`, "", `- **Referencia:** ${l.referencia}`, `- **Pagina:** ${l.texto_pagina}`,
      `- **Extrativa** (cobertura ${l.cob_extrativa?.toFixed(2)}): ${l.texto_extrativa}`,
      `- **LLM congelado** (cobertura ${l.cob_llm?.toFixed(2) ?? "sem resposta"}): ${l.texto_llm ?? "recusou ou nao roteou"}`, ""])].join("\n");
  const arq = path.join(pasta, `extrativa-lado-a-lado-${rot}-${carimboNatal()}.md`);
  await writeFile(arq, md, "utf8");
  console.log(`lado a lado: ${path.relative(process.cwd(), arq)}`);
}
