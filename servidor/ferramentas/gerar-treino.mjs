// Dado de treino do ajuste fino (docs/rodadas/planos/2026-10-29-ajuste-fino.md).
//   node ferramentas/gerar-treino.mjs --contar
//       (so conta os trechos permitidos, sem rede)
//   node --env-file=.env ferramentas/gerar-treino.mjs --max 50 --pausa-ms 4000
//       (gera com o professor e acrescenta em dados/treino/bruto.jsonl)
//
// O treino ensina comportamento sobre os trechos, nao o manual: a pergunta sai
// de um trecho, a busca real devolve os 4 trechos que o modelo vai ler, e o
// professor responde com o prompt de producao. O exemplo grava as mensagens no
// mesmo molde de montarMensagens, para o modelo ajustado receber em uso
// exatamente o que viu no treino.
//
// CONTAMINACAO: nenhuma pagina canonica do gabarito (dev e reserva), nem a
// anterior ou a seguinte a ela, entra no treino, nem como origem da pergunta
// nem nos trechos que a busca devolve. Treinar sobre o que a avaliacao le
// mediria memoria, nao comportamento.
import { readFile, appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos } from "./comum.mjs";
import { embaralhar, comEspera, dormirDeVerdade } from "./julgamento.mjs";

/** Paginas canonicas do gabarito e as vizinhas delas. */
export function paginasProibidas(gabarito, margem = 1) {
  const proibidas = new Set();
  for (const c of gabarito) {
    for (const m of String(c.fonte_canonica ?? "").matchAll(/p\.\s*(\d+)/g)) {
      const p = Number(m[1]);
      for (let d = -margem; d <= margem; d++) proibidas.add(p + d);
    }
  }
  return proibidas;
}

export const trechosPermitidos = (trechos, proibidas) => trechos.filter((t) => !proibidas.has(t.pagina));

/** O contexto de um exemplo nao pode trazer pagina proibida, nem que a busca a ache. */
export const contextoLimpo = (achados, proibidas) => achados.every((a) => !proibidas.has(a.pagina));

// Quantos candidatos a busca devolve para a opcao (d) ter de onde repor.
export const CANDIDATOS = 12;

/**
 * Opcao (d) do plano: o trecho proibido sai e entra o proximo da lista da
 * busca, na ordem. Continuam `n` trechos e continua havendo trecho fraco no
 * meio, que e o ruido que o uso tem; so o conteudo proibido nao entra.
 * Remover sem repor (opcao b) ensinaria o modelo a confiar em todo trecho que
 * recebe. Devolve null se nao sobram `n` permitidos entre os candidatos.
 */
export function escolherContexto(candidatos, proibidas, n = 4) {
  const permitidos = candidatos.filter((a) => !proibidas.has(a.pagina));
  if (permitidos.length < n) return null;
  const contexto = permitidos.slice(0, n);
  // Quantos dos n primeiros da busca foram trocados: vai na origem do exemplo
  // para medir o quanto o ruido se deslocou.
  const substituidos = candidatos.slice(0, n).filter((a) => proibidas.has(a.pagina)).length;
  return { contexto, substituidos };
}

/** Um exemplo de conversa, no molde de producao, com a origem para auditar. */
export function montarExemplo({ mensagens, resposta, origem }) {
  if (!resposta || !resposta.trim()) throw new Error("exemplo sem resposta");
  return { messages: [...mensagens, { role: "assistant", content: resposta.trim() }], origem };
}

/**
 * Mensagem de parada quando o professor esgota a cota (429 depois das esperas
 * de comEspera). A cota diaria do Groq acaba no meio de uma rodada longa; isso
 * e o fim normal da rodada, nao defeito, e a proxima execucao retoma pulando os
 * trechos ja gravados. Qualquer outro erro devolve null e sobe como erro.
 */
export function mensagemDeCota(e, gravados, saida) {
  if (e?.status !== 429) return null;
  return `parado: cota do professor esgotada depois de ${gravados} exemplo(s) nesta execucao. ` +
    `O que ja foi gravado em ${saida} vale; rode de novo depois que a cota voltar e ele retoma de onde parou.`;
}

export const SISTEMA_PERGUNTA =
  "Voce escreve perguntas que um motorista faria, em voz, ao assistente de bordo de um Volkswagen Polo 1.0 TSI 2019 " +
  "automatico. Recebe um trecho do manual. Escreva UMA pergunta curta, falada, em portugues do Brasil, que este " +
  "trecho responde, do jeito que um leigo perguntaria (sem jargao do manual, sem citar pagina ou figura). Varie entre " +
  "como fazer, onde fica, o que significa e se pode. Se o trecho nao responde nada util a um motorista (indice, " +
  'legenda solta, aviso legal), devolva pergunta vazia. Devolva apenas JSON: {"pergunta": "..."}';

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  let a;
  try {
    a = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--max", "--pausa-ms", "--semente", "--saida", "--professor"]),
      booleanas: new Set(["--contar"]),
      aceitos: "--contar, --max <n>, --pausa-ms <ms>, --semente <s>, --saida <arquivo>, --professor <modelo da Groq>",
    });
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
  const indice = JSON.parse(await readFile(path.join(aqui, "../dados/indice.json"), "utf8"));
  const proibidas = paginasProibidas(gabarito);
  const permitidos = trechosPermitidos(indice.trechos, proibidas);
  console.log(`paginas proibidas ${proibidas.size}, trechos permitidos ${permitidos.length} de ${indice.trechos.length}`);
  if (a.tem("--contar")) process.exit(0);

  const max = Number(a.valor("--max") ?? 20);
  const pausaMs = Number(a.valor("--pausa-ms") ?? 4000);
  const semente = Number(a.valor("--semente") ?? 20261029);
  if (!(Number.isInteger(max) && max > 0) || !(pausaMs >= 0) || !Number.isInteger(semente)) {
    console.error("--max, --pausa-ms ou --semente invalido");
    process.exit(1);
  }
  const saida = path.resolve(a.valor("--saida") ?? path.join(aqui, "../dados/treino/bruto.jsonl"));
  await mkdir(path.dirname(saida), { recursive: true });
  const feitos = new Set();
  try {
    for (const linha of (await readFile(saida, "utf8")).split("\n")) if (linha.trim()) feitos.add(JSON.parse(linha).origem.trecho);
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }

  // Importados so aqui: --contar roda sem .env e sem rede.
  const { criarLLM } = await import("../src/provedores/llm.js");
  const { carregarDados, carregarVetorial } = await import("../src/montagem.js");
  const { criarDominioManual } = await import("../src/dominios/manual.js");
  const { montarMensagens, VARIANTE_PROMPT } = await import("../src/dominios/contexto-manual.js");
  const { config } = await import("../src/config.js");
  if (config.buscaVizinhos) {
    // Com vizinhos a producao junta trechos adjacentes ao contexto, e a opcao
    // (d) monta o contexto direto dos candidatos: o treino sairia diferente
    // do uso. Melhor nao gerar do que gerar o molde errado.
    console.error("BUSCA_VIZINHOS=1 ligado: a opcao (d) nao reproduz esse contexto. Desligue para gerar.");
    process.exit(1);
  }
  // O professor do plano e o gpt-oss-120b. --professor troca o modelo quando a
  // cota diaria dele acaba (cada modelo tem a sua), e o exemplo grava qual foi.
  const modeloProfessor = a.valor("--professor") ?? "openai/gpt-oss-120b";
  const professor = criarLLM("groq", { modelo: modeloProfessor, raciocinio: "medium" });
  const dados = await carregarDados();
  const dominio = criarDominioManual(dados.indice, null, dados.vocabulario, await carregarVetorial(),
    { vizinhos: config.buscaVizinhos });
  const porId = new Map(permitidos.map((t) => [t.id, t]));
  const ordem = embaralhar(permitidos.map((t) => t.id), semente).filter((id) => !feitos.has(id));
  // comEspera avisa as esperas por log.warn: uma funcao solta deixava o 429
  // em silencio e a rodada parecia travada.
  const log = { warn: (m) => console.log(`  ${m}`) };
  let gravados = 0, descartados = 0;
  try {
    for (const id of ordem) {
      if (gravados >= max) break;
      const t = porId.get(id);
      const q = await comEspera(() => professor.completar([
        { role: "system", content: SISTEMA_PERGUNTA },
        { role: "user", content: `Trecho (pagina ${t.pagina}):\n${t.texto}` },
      ], { json: true, maxTokens: 1500 }), dormirDeVerdade, log);
      let pergunta = "";
      try { pergunta = String(JSON.parse(q.texto).pergunta ?? "").trim(); } catch { pergunta = ""; }
      const marcar = async (motivo) => {
        descartados++;
        await appendFile(saida, JSON.stringify({ descartado: motivo, origem: { trecho: id, pagina: t.pagina } }) + "\n");
      };
      if (!pergunta) { await marcar("sem pergunta"); continue; }
      // A mesma busca da producao (recuperar), so que com mais candidatos.
      const candidatos = await dominio.recuperar(pergunta, CANDIDATOS);
      if (candidatos.length === 0) { await marcar("busca sem trechos"); continue; }
      const escolha = escolherContexto(candidatos, proibidas);
      if (!escolha) { await marcar("menos de 4 trechos permitidos entre os candidatos"); continue; }
      const completos = escolha.contexto.map((x) => dados.indice.trechos.find((y) => y.id === x.id));
      const mensagens = montarMensagens(completos, pergunta);
      const r = await comEspera(() => professor.completar(mensagens, { maxTokens: 1500 }), dormirDeVerdade, log);
      if (!r.texto.trim() || r.fim === "length") { await marcar("resposta vazia ou cortada"); continue; }
      const ex = montarExemplo({ mensagens, resposta: r.texto,
        origem: { trecho: id, pagina: t.pagina, prompt: VARIANTE_PROMPT, vizinhos: config.buscaVizinhos,
          contexto: "d", substituidos: escolha.substituidos, professor: modeloProfessor } });
      await appendFile(saida, JSON.stringify(ex) + "\n");
      gravados++;
      console.log(`${gravados}/${max} ${id} gravado`);
      if (pausaMs) await dormirDeVerdade(pausaMs);
    }
  } catch (e) {
    const parada = mensagemDeCota(e, gravados, saida);
    if (!parada) throw e;
    console.error(parada);
    // Codigo 2: quem roda em lote distingue "cota acabou" de "terminou".
    process.exitCode = 2;
  }
  console.log(`gravados ${gravados}, descartados ${descartados} -> ${saida}`);
}
