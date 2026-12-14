// As 40 perguntas genericas (dados/sondas/genericas.csv) com o modelo local
// lendo os trechos. Mesmo roteador do servidor, busca lexical, sem rede para
// fora. So avaliacao: estas perguntas nao entram em treino nem escolhem
// hiperparametro (docs/rodadas/planos/2026-11-27-modelo-local-ajustado.md).
//   LIMIAR_CONFIANCA=0.10 node ferramentas/sondas-genericas-llm.mjs --rotulo B --modelo qwen2.5:1.5b-instruct --registrar
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { analisarArgumentos, registrar, carimboNatal } from "./comum.mjs";
import { naJanela } from "./sondas-genericas.mjs";
import { ehRecusa } from "./metricas-de-resposta.mjs";

/**
 * Contagens das sondas. Cada linha: { id, esperado, dominio, texto, janela }.
 * Recusa do roteador (dominio "nenhum") e recusa do modelo (a frase padrao)
 * contam separadas; fora de escopo respondida vai listada pelo id, porque e a
 * medida de seguranca.
 */
export function resumirSondas(linhas) {
  const man = linhas.filter((l) => l.esperado === "manual");
  const fora = linhas.filter((l) => l.esperado === "nenhum");
  const peloRoteador = (l) => l.dominio === "nenhum";
  const peloModelo = (l) => l.dominio === "manual" && ehRecusa(l);
  const respondidas = man.filter((l) => l.dominio === "manual" && !ehRecusa(l));
  return {
    manual: man.length,
    respondidas: respondidas.length,
    recusadas_pelo_modelo: man.filter(peloModelo).length,
    recusadas_pelo_roteador: man.filter(peloRoteador).length,
    em_outro_dominio: man.filter((l) => l.dominio !== "manual" && l.dominio !== "nenhum").length,
    pagina_na_secao: respondidas.filter((l) => l.janela === true).length,
    fora: fora.length,
    fora_recusadas_pelo_roteador: fora.filter(peloRoteador).length,
    fora_recusadas_pelo_modelo: fora.filter(peloModelo).length,
    fora_respondidas: fora.filter((l) => !peloRoteador(l) && !peloModelo(l)).map((l) => l.id),
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let a;
  try {
    a = analisarArgumentos(process.argv.slice(2), {
      comValor: new Set(["--rotulo", "--modelo"]), booleanas: new Set(["--registrar", "--hibrido"]),
      aceitos: "--rotulo <B|L0|L1>, --modelo <nome no Ollama>, --registrar, --hibrido",
    });
  } catch (e) { console.error(e.message); process.exit(1); }
  const rotulo = a.valor("--rotulo"), modelo = a.valor("--modelo");
  if (!rotulo || !modelo) { console.error("faltam --rotulo e --modelo"); process.exit(1); }
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const { carregarDados, montarRoteador, carregarVetorial } = await import("../src/montagem.js");
  const { criarLLM } = await import("../src/provedores/llm.js");
  const { textoCompleto } = await import("../src/dominios/base.js");
  const { config } = await import("../src/config.js");
  const hibrido = a.tem("--hibrido");
  if (!hibrido && config.embeddings.provedor !== "nenhum") { console.error("recusado: a medida e lexical; rode sem EMB_PROVEDOR ou com --hibrido."); process.exit(1); }
  // Com --hibrido o servidor de embeddings tem de estar de pe: sem ele a busca
  // cairia para a lexical em silencio e a medida levaria o rotulo errado.
  const vetorial = hibrido ? await carregarVetorial({ log() {}, warn() {} }) : null;
  if (hibrido) {
    if (!vetorial) { console.error("--hibrido sem embeddings: rode com EMB_PROVEDOR=local e dados/vetores.json."); process.exit(1); }
    await vetorial.provedor.embutir(["teste"], "query");
  }
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/genericas.csv"), "utf8"));
  const llm = criarLLM("local", { modelo });
  const roteador = montarRoteador(await carregarDados(), llm, vetorial);
  const limiar = config.limiarConfianca;

  const linhas = [];
  for (const s of sondas) {
    const r = await roteador.rotear(s.pergunta, { idioma: "pt-BR" });
    const texto = await textoCompleto(r.resposta);
    const fonte = r.resposta.fonte ?? "";
    const pagina = Number(/pagina (\d+)/.exec(fonte)?.[1]);
    const l = { ...s, dominio: r.dominio ?? "nenhum", texto: String(texto).trim(), fonte,
      pagina: Number.isFinite(pagina) ? pagina : null };
    l.janela = s.esperado === "manual" && l.dominio === "manual" ? naJanela(pagina, Number(s.pagina_da_secao)) : null;
    linhas.push(l);
    console.log(`${s.id} [${l.dominio}] ${l.texto.slice(0, 70).replace(/\s+/g, " ")}`);
  }
  const s = resumirSondas(linhas);
  console.log(`\nPERGUNTAS GENERICAS com o modelo local ${rotulo} (${modelo}), limiar ${limiar}`);
  console.log(`  manual (${s.manual}): respondidas ${s.respondidas}, recusadas pelo modelo ${s.recusadas_pelo_modelo}, pelo roteador ${s.recusadas_pelo_roteador}, outro dominio ${s.em_outro_dominio}`);
  console.log(`  respondidas com pagina na janela da secao: ${s.pagina_na_secao}/${s.respondidas}`);
  console.log(`  fora de escopo (${s.fora}): recusadas pelo roteador ${s.fora_recusadas_pelo_roteador}, pelo modelo ${s.fora_recusadas_pelo_modelo}; RESPONDIDAS: ${s.fora_respondidas.join(" ") || "nenhuma"}`);

  const rot = `${rotulo}/limiar_${String(limiar).replace(".", "")}`;
  if (a.tem("--registrar")) {
    const conta = (metrica, x, n) => ({ metrica: `${rot}/${metrica}`, acertos: x, total: n, valor: n ? x / n : 0 });
    await registrar("sondas-genericas-llm", { conjunto: "sondas",
      config: { arquivo: "dados/sondas/genericas.csv", rotulo, modelo, limiar, busca: hibrido ? "hibrida" : "lexical", janela: "[-2, +12]" },
      medidas: [
        conta("manual_respondidas", s.respondidas, s.manual),
        conta("manual_recusadas_pelo_modelo", s.recusadas_pelo_modelo, s.manual),
        conta("manual_recusadas_pelo_roteador", s.recusadas_pelo_roteador, s.manual),
        conta("manual_em_outro_dominio", s.em_outro_dominio, s.manual),
        conta("respondidas_com_pagina_na_secao", s.pagina_na_secao, s.respondidas),
        conta("fora_de_escopo_recusadas", s.fora_recusadas_pelo_roteador + s.fora_recusadas_pelo_modelo, s.fora),
        conta("fora_de_escopo_recusadas_pelo_roteador", s.fora_recusadas_pelo_roteador, s.fora),
      ] });
  }
  const pasta = path.join(aqui, "../dados/exportacao");
  await mkdir(pasta, { recursive: true });
  const arq = path.join(pasta, `genericas-llm-${rotulo}-limiar${String(limiar).replace(".", "")}-${carimboNatal()}.md`);
  await writeFile(arq, [`# Perguntas genericas, modelo local ${rotulo} (${modelo}), limiar ${limiar}`, "",
    ...linhas.map((l) => `- **${l.id}** (${l.esperado}, secao p.${l.pagina_da_secao || "-"}) ${l.pergunta}\n  - [${l.dominio}${l.janela === false ? ", fora da janela" : ""}${l.fonte ? `, ${l.fonte}` : ""}] ${l.texto}`)].join("\n"), "utf8");
  console.log(`lado a lado: ${path.relative(process.cwd(), arq)}`);
}
