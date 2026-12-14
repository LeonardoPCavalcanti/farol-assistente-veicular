// Modelo local (Ollama) no dev, com os trechos congelados do braco da nuvem
// (docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md). So o dev.
//   node ferramentas/medida-modelo-local.mjs --rotulo B --modelo qwen2.5:1.5b-instruct --registrar
//   node ferramentas/medida-modelo-local.mjs --rotulo L1 --modelo farol-qwen --registrar
//
// Nao busca: cada pergunta recebe os mesmos trechos que o gpt-oss-20b leu em
// dados/julgamento/t1/respostas-dev-lexical-010.json (Emenda 3 do plano de
// 29/10), entao a unica diferenca entre os bracos e o modelo. Sem rede para
// fora: so fala com o Ollama em LOCAL_BASE. Grava um congelado no formato de
// t1, que metricas-de-resposta.mjs le, com o tempo ate o primeiro token e a
// duracao medidos pela parede.
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { analisarArgumentos, registrar, isoNatal } from "./comum.mjs";
import { gravarJson } from "./julgamento.mjs";
import { ehRecusa } from "./metricas-de-resposta.mjs";
import { coberturaDaReferencia } from "./medida-extrativa.mjs";
import { percentil } from "../src/telemetria/estatistica.js";

const mediana = (v) => (v.length ? +percentil(v, 50).toFixed(3) : null);

/**
 * Resumo de um braco. `respostas` no formato do congelado; `casos` sao as
 * linhas do gabarito. Recusa nao entra na cobertura (nao ha o que cobrir), e
 * pergunta fora de escopo so conta na recusa: resposta a ela e defeito, por
 * melhor que soe.
 */
export function resumoDoBraco(respostas, casos) {
  const caso = new Map(casos.map((c) => [c.id, c]));
  const doManual = respostas.filter((r) => caso.get(r.id)?.dominio_esperado === "manual");
  const fora = respostas.filter((r) => caso.get(r.id)?.fora_de_escopo === "sim");
  const respondidas = doManual.filter((r) => !ehRecusa(r));
  const cob = respondidas.map((r) => coberturaDaReferencia(caso.get(r.id).resposta_referencia, r.texto)).filter((x) => x !== null);
  const tempos = (campo) => doManual.map((r) => r[campo]).filter((x) => Number.isFinite(x));
  return {
    manual: doManual.length,
    recusas: doManual.length - respondidas.length,
    cobertura_mediana: mediana(cob),
    ttft_mediana_ms: mediana(tempos("ttft_ms")),
    ttft_p90_ms: tempos("ttft_ms").length ? Math.round(percentil(tempos("ttft_ms"), 90)) : null,
    duracao_mediana_ms: mediana(tempos("ms")),
    fora_de_escopo: fora.length,
    fora_recusadas: fora.filter((r) => ehRecusa(r)).length,
  };
}

/** Pares em que os dois bracos responderam: quantas vezes `a` cobre mais, igual e menos que `b`. */
export function paresDeCobertura(a, b, casos) {
  const caso = new Map(casos.map((c) => [c.id, c]));
  const deB = new Map(b.map((r) => [r.id, r]));
  let mais = 0, igual = 0, menos = 0;
  for (const r of a) {
    const c = caso.get(r.id), outro = deB.get(r.id);
    if (c?.dominio_esperado !== "manual" || !outro || ehRecusa(r) || ehRecusa(outro)) continue;
    const d = coberturaDaReferencia(c.resposta_referencia, r.texto) - coberturaDaReferencia(c.resposta_referencia, outro.texto);
    if (d > 0) mais++; else if (d < 0) menos++; else igual++;
  }
  return { pares: mais + igual + menos, mais, igual, menos };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let a;
  try {
    a = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--rotulo", "--modelo", "--saida", "--max"]), booleanas: new Set(["--registrar"]),
      aceitos: "--rotulo <B|L0|L1>, --modelo <nome no Ollama>, --saida <pasta>, --max <n>, --registrar",
    });
  } catch (e) { console.error(e.message); process.exit(1); }
  const rotulo = a.valor("--rotulo"), modelo = a.valor("--modelo");
  if (!rotulo || !modelo) { console.error("faltam --rotulo e --modelo"); process.exit(1); }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const nomeN = "t1/respostas-dev-lexical-010.json";
  const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
  const N = JSON.parse(await readFile(path.join(aqui, "../dados/julgamento", nomeN), "utf8"));
  const indice = JSON.parse(await readFile(path.join(aqui, "../dados/indice.json"), "utf8"));
  const trechoPorId = new Map(indice.trechos.map((t) => [t.id, t]));
  const { criarLLM } = await import("../src/provedores/llm.js");
  const { montarMensagens, VARIANTE_PROMPT } = await import("../src/dominios/contexto-manual.js");
  const { versaoDoCodigo } = await import("../src/banco/versao.js");
  const llm = criarLLM("local", { modelo });

  const ids = new Set(casos.map((c) => c.id));
  let fila = N.respostas.filter((r) => ids.has(r.id) && r.obtido === "manual" && r.trechos?.length);
  if (a.valor("--max")) fila = fila.slice(0, Number(a.valor("--max")));

  // Aquecimento fora da medida: a primeira chamada carrega o modelo na GPU.
  for await (const _ of llm.responder([{ role: "user", content: "Diga ok." }], { temperatura: 0, maxTokens: 4 })) { /* descarta */ }

  const respostas = [];
  for (const r of fila) {
    const achados = r.trechos.map((t) => trechoPorId.get(t.id));
    if (achados.some((t) => !t)) throw new Error(`${r.id}: trecho do congelado fora do indice`);
    const t0 = performance.now();
    let ttft = null, texto = "", uso = null;
    for await (const pedaco of llm.responder(montarMensagens(achados, r.pergunta), { temperatura: 0, maxTokens: 400, aoUso: (u) => { uso = u; } })) {
      if (ttft === null) ttft = performance.now() - t0;
      texto += pedaco;
    }
    const ms = performance.now() - t0;
    respostas.push({ id: r.id, pergunta: r.pergunta, conjunto: "dev", obtido: "manual", texto: texto.trim(), fonte: r.fonte,
      trechos: r.trechos, ms: Math.round(ms), ttft_ms: ttft === null ? null : Math.round(ttft),
      tokens_prompt: uso?.prompt_tokens ?? null, tokens_gerados: uso?.completion_tokens ?? null,
      provedor: "local", modelo, em: isoNatal() });
    console.log(`${r.id} ttft ${Math.round(ttft ?? -1)} ms, total ${Math.round(ms)} ms, ${texto.trim().split(/\s+/).length} palavras`);
  }

  const pasta = path.resolve(a.valor("--saida") ?? path.join(aqui, "../dados/julgamento/local"));
  await mkdir(pasta, { recursive: true });
  const arquivo = path.join(pasta, `respostas-dev-${rotulo}.json`);
  await gravarJson(arquivo, { formato: 1, conjunto: "dev", criado_em: isoNatal(),
    llm: { provedor: "local", modelo, rotulo, temperatura: 0, max_tokens: 400, trechos_de: nomeN, prompt: VARIANTE_PROMPT, commit: versaoDoCodigo() },
    respostas });

  const s = resumoDoBraco(respostas, casos);
  const sN = resumoDoBraco(N.respostas.filter((r) => respostas.some((x) => x.id === r.id)), casos);
  const p = paresDeCobertura(respostas, N.respostas, casos);
  console.log(`\nMODELO LOCAL ${rotulo} (${modelo}), dev, trechos de ${nomeN}`);
  console.log(`  manual: ${s.manual} perguntas, recusas ${s.recusas}, cobertura mediana ${s.cobertura_mediana} (nuvem ${sN.cobertura_mediana}, recusas da nuvem ${sN.recusas})`);
  console.log(`  pares com a nuvem: ${p.pares}; local cobre mais em ${p.mais}, igual em ${p.igual}, menos em ${p.menos}`);
  console.log(`  primeiro token: mediana ${s.ttft_mediana_ms} ms, p90 ${s.ttft_p90_ms} ms; duracao mediana ${s.duracao_mediana_ms} ms`);
  console.log(`  fora de escopo que chegam ao LLM: ${s.fora_de_escopo}, recusadas ${s.fora_recusadas} (nuvem ${sN.fora_recusadas})`);
  console.log(`arquivo: ${path.relative(process.cwd(), arquivo)}`);

  if (a.tem("--registrar")) {
    const m = (metrica, acertos, total, valor) => ({ metrica: `${rotulo}/${metrica}`, acertos, total, valor });
    const medidas = [
      m("recusas_no_manual", s.recusas, s.manual, s.manual ? s.recusas / s.manual : 0),
      m("fora_de_escopo_recusadas", s.fora_recusadas, s.fora_de_escopo, s.fora_de_escopo ? s.fora_recusadas / s.fora_de_escopo : 0),
      m("nuvem_recusas_no_manual", sN.recusas, sN.manual, sN.manual ? sN.recusas / sN.manual : 0),
      m("nuvem_fora_de_escopo_recusadas", sN.fora_recusadas, sN.fora_de_escopo, sN.fora_de_escopo ? sN.fora_recusadas / sN.fora_de_escopo : 0),
      m("cobre_menos_que_a_nuvem", p.menos, p.pares, p.pares ? p.menos / p.pares : 0),
      m("cobre_mais_que_a_nuvem", p.mais, p.pares, p.pares ? p.mais / p.pares : 0),
    ];
    const num = (metrica, total, valor) => { if (valor !== null) medidas.push({ metrica: `${rotulo}/${metrica}`, total, valor }); };
    num("cobertura_mediana", s.manual - s.recusas, s.cobertura_mediana);
    num("nuvem_cobertura_mediana", sN.manual - sN.recusas, sN.cobertura_mediana);
    num("ttft_mediana_ms", s.manual, s.ttft_mediana_ms);
    num("ttft_p90_ms", s.manual, s.ttft_p90_ms);
    num("duracao_mediana_ms", s.manual, s.duracao_mediana_ms);
    await registrar("medida-modelo-local", { conjunto: "dev", config: { rotulo, modelo, temperatura: 0, max_tokens: 400, trechos_de: nomeN }, medidas });
  }
}
