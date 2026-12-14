// Rodada 3b (docs/rodadas/planos/2026-10-28-instrucao-executavel.md): as 15
// perguntas de acao pelo dialogo de verdade, com "sim" quando a fala termina
// em "Quer que eu continue?", ate duas vezes. Grava o texto somado no formato
// dos congelados, para o juiz de execucao (prejulgar --juiz x) ler igual.
//   LLM_PROVEDOR=groq LIMIAR_CONFIANCA=0.10 PROMPT_RESPOSTA=instrucao \
//     node --env-file=.env ferramentas/congelar-continuacao.mjs --arquivo <saida> --pausa-ms 8000
// Rodada 4 (recuperacao por secao): o mesmo com BUSCA_SECAO=1 e --pausa-ms 45000,
// porque o prompt chega a 5.000 tokens e a cota e de 8.000 por minuto.
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos, isoNatal } from "./comum.mjs";
import { PERGUNTAS_DE_ACAO, dormirDeVerdade } from "./julgamento.mjs";

export const MAX_CONTINUACOES = 2;

/** Frases que aparecem em mais de uma fala do mesmo turno somado. */
export function frasesRepetidas(falas) {
  const vistas = new Map();
  const repetidas = new Set();
  falas.forEach((fala, i) => {
    for (const f of fala.split(/(?<=[.!?])\s+/).map((x) => x.trim().toLowerCase()).filter(Boolean)) {
      if (/quer que eu continue/.test(f)) continue;
      if (vistas.has(f) && vistas.get(f) !== i) repetidas.add(f);
      if (!vistas.has(f)) vistas.set(f, i);
    }
  });
  return [...repetidas];
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  let a;
  try {
    a = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--arquivo", "--pausa-ms"]),
      aceitos: "--arquivo <saida>, --pausa-ms <ms>",
    });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const arquivo = a.valor("--arquivo");
  const pausaMs = Number(a.valor("--pausa-ms") ?? 8000);
  if (!arquivo || !(pausaMs >= 0)) {
    console.error("falta --arquivo <saida> ou --pausa-ms invalido");
    process.exit(1);
  }
  const { carregarDados, carregarVetorial, ligarLLM, montarRoteador } = await import("../src/montagem.js");
  const { criarDialogo, OFERTA_DE_CONTINUAR } = await import("../src/conversa/dialogo.js");
  const { criarMemoriaDeSessao } = await import("../src/conversa/memoria.js");
  const { VARIANTE_PROMPT } = await import("../src/dominios/contexto-manual.js");
  const { versaoDoCodigo } = await import("../src/banco/versao.js");
  const { config } = await import("../src/config.js");
  const llm = ligarLLM();
  if (!llm) {
    console.error("recusado: sem LLM ligado (LLM_PROVEDOR=groq).");
    process.exit(1);
  }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const gabarito = new Map(lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).map((c) => [c.id, c]));
  const dados = await carregarDados();
  const { AMOSTRAGEM_RESPOSTA } = await import("../src/provedores/llm.js");
  const vetorial = await carregarVetorial();
  const roteador = montarRoteador(dados, llm, vetorial);
  const dialogo = criarDialogo({
    roteador,
    memoria: criarMemoriaDeSessao(),
  });

  const respostas = [];
  for (const id of PERGUNTAS_DE_ACAO) {
    const pergunta = gabarito.get(id).pergunta;
    const falas = [];
    let fonte = null;
    try {
      for (let fala = pergunta, n = 0; n <= MAX_CONTINUACOES; n++, fala = "sim") {
        const r = await dialogo.responder(`continuacao-${id}`, fala);
        let texto = r.resultado.resposta.texto ?? "";
        if (r.resultado.resposta.fluxo) for await (const p of r.resultado.resposta.fluxo) texto += p;
        fonte ??= r.resultado.resposta.fonte;
        falas.push(texto.trim());
        if (pausaMs) await dormirDeVerdade(pausaMs);
        if (!OFERTA_DE_CONTINUAR.test(texto.trim())) break;
      }
      respostas.push({ id, pergunta, texto: falas.join(" "), falas, fonte, repetidas: frasesRepetidas(falas) });
      console.log(`${id}: ${falas.length} fala(s)`);
    } catch (e) {
      respostas.push({ id, pergunta, erro: e.message, falas });
      console.log(`${id}: erro ${e.message.slice(0, 200)}`);
    }
  }
  await writeFile(path.resolve(arquivo), JSON.stringify({
    formato: 1, conjunto: "dev", criado_em: isoNatal(),
    llm: { provedor: llm.nome, modelo: llm.modelo, raciocinio: llm.raciocinio, limiar: config.limiarConfianca,
      prompt: VARIANTE_PROMPT, continuacoes: MAX_CONTINUACOES, secao: config.buscaSecao, commit: versaoDoCodigo(),
      // Os bracos S3C e S5 (29/10) sairam sem estes campos: a temperatura e a
      // busca dependiam do ambiente e ninguem as gravou (auditoria de 05/11).
      temperatura: AMOSTRAGEM_RESPOSTA.temperatura, max_tokens: AMOSTRAGEM_RESPOSTA.maxTokens,
      busca: vetorial && roteador.obter("manual")?.hibrido ? `hibrido (${vetorial.dados.modelo})` : "lexical",
      busca_vetorial: roteador.obter("manual")?.buscaVetorial ?? null },
    respostas,
  }, null, 2) + "\n");
  const erros = respostas.filter((r) => r.erro).length;
  console.log(`gravado ${arquivo}: ${respostas.length - erros} ok, ${erros} com erro`);
  process.exit(erros ? 1 : 0);
}
