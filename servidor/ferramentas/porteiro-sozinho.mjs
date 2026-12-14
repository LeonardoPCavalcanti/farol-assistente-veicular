// Porteiro de escopo medido sozinho, sem busca e sem limiar
// (docs/rodadas/planos/2026-11-27-porteiro-de-escopo.md, etapa A, itens 1 a 3).
//   python ferramentas/embeddings-local.py        # noutro terminal
//   node ferramentas/porteiro-sozinho.mjs
//
// Tres variantes declaradas no plano: sem piso, piso no percentil 5 e no 10.
// A escolha entre elas e feita aqui, pela regra do plano, olhando so o dev. O
// conjunto novo e as sondas genericas so sao medidos na variante escolhida.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { config, carregarJson } from "../src/config.js";
import { criarProvedorEmbeddings } from "../src/busca/vetorial.js";
import { classificar, exemplosPorClasse, normalizarParaEscopo, pisoPorPercentil } from "../src/busca/escopo.js";
import { lerCsv } from "./medicao.mjs";
import { registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

export const VARIANTES = [{ nome: "sem-piso", percentil: null }, { nome: "piso-p5", percentil: 5 }, { nome: "piso-p10", percentil: 10 }];

/** As fora de escopo do dev e das sondas que nao citam carro: o que o porteiro foi feito para vetar. */
export const LONGE_DO_DEV = new Set(["G066", "G067", "G076", "G078", "G079"]);
export const LONGE_DAS_SONDAS = new Set(["S34", "S35", "S36", "S37", "S40"]);

/** Cada exemplo classificado pelos outros. Devolve [acertos, total] por classe. */
export function deixarUmDeFora(exemplos, piso = null) {
  const conta = (classe, esperadoDentro) => {
    let acertos = 0;
    exemplos[classe].forEach((v, i) => {
      const resto = { ...exemplos, [classe]: exemplos[classe].filter((_, j) => j !== i) };
      if (classificar(v, resto, piso).dentro === esperadoDentro) acertos++;
    });
    return [acertos, exemplos[classe].length];
  };
  return { dentro: conta("dentro", true), longe: conta("longe", false) };
}

/**
 * Regra do plano: menos vetos entre as perguntas de manual; no empate, mais
 * vetos entre as fora de escopo; em novo empate, a primeira da lista, que e a
 * mais simples.
 */
export function escolherVariante(linhas) {
  return linhas.reduce((melhor, l) =>
    l.manualVetadas < melhor.manualVetadas
      || (l.manualVetadas === melhor.manualVetadas && l.foraVetadas > melhor.foraVetadas) ? l : melhor);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const csv = async (rel) => lerCsv(await readFile(path.join(aqui, "..", rel), "utf8"));
  const exemplos = exemplosPorClasse(await carregarJson(`../dados/${config.porteiro.arquivo}`));
  const provedor = criarProvedorEmbeddings(config.embeddings.local);
  const embutir = async (casos) => {
    const vs = [];
    for (let i = 0; i < casos.length; i += 16) {
      vs.push(...await provedor.embutir(casos.slice(i, i + 16).map((c) => normalizarParaEscopo(c.pergunta)), "query"));
    }
    return vs;
  };
  const dev = (await csv("dados/gabarito.csv")).filter((c) => c.conjunto === "dev");
  const vDev = await embutir(dev);
  const m = (metrica, a, n) => {
    const ic = wilson(a, n);
    console.log(`  ${metrica.padEnd(44)} ${String(a).padStart(3)}/${String(n).padEnd(3)} ${formatarIc(ic)}`);
    return { metrica, acertos: a, total: n, valor: n ? a / n : 0, ic: [ic.baixo, ic.alto] };
  };
  const cfg = (v) => ({ variante: v.nome, k: 1, margem: 0, exemplos_dentro: exemplos.dentro.length, exemplos_longe: exemplos.longe.length });

  const linhas = [];
  for (const variante of VARIANTES) {
    const piso = variante.percentil === null ? null : pisoPorPercentil(exemplos.dentro, variante.percentil);
    console.log(`\nVARIANTE ${variante.nome}${piso === null ? "" : ` (piso ${piso.toFixed(4)})`}`);
    const loo = deixarUmDeFora(exemplos, piso);
    await registrar("porteiro-sozinho", { conjunto: "exemplos", config: cfg(variante), medidas: [
      m("um_de_fora_dentro_aceitos", ...loo.dentro), m("um_de_fora_longe_vetados", ...loo.longe)] });
    const vetado = dev.map((c, i) => !classificar(vDev[i], exemplos, piso).dentro);
    const conta = (filtro) => { const ids = dev.flatMap((c, i) => (filtro(c) ? [i] : [])); return [ids.filter((i) => vetado[i]).length, ids.length]; };
    const manual = conta((c) => c.dominio_esperado === "manual");
    const fora = conta((c) => c.dominio_esperado === "nenhum");
    await registrar("porteiro-sozinho", { conjunto: "dev", config: cfg(variante), medidas: [
      m("dev_manual_vetadas", ...manual),
      m("dev_fora_longe_vetadas", ...conta((c) => LONGE_DO_DEV.has(c.id))),
      m("dev_fora_outras_vetadas", ...conta((c) => c.dominio_esperado === "nenhum" && !LONGE_DO_DEV.has(c.id))),
      m("dev_simbolos_vetadas", ...conta((c) => c.dominio_esperado === "simbolos")),
      m("dev_conect2ai_vetadas", ...conta((c) => c.dominio_esperado === "conect2ai"))] });
    console.log(`  manual vetadas: ${dev.filter((c, i) => c.dominio_esperado === "manual" && vetado[i]).map((c) => c.id).join(" ") || "nenhuma"}`);
    console.log(`  fora aceitas:   ${dev.filter((c, i) => c.dominio_esperado === "nenhum" && !vetado[i]).map((c) => c.id).join(" ") || "nenhuma"}`);
    linhas.push({ ...variante, piso, manualVetadas: manual[0], foraVetadas: fora[0] });
  }

  const escolhida = escolherVariante(linhas);
  console.log(`\nESCOLHIDA pela regra do plano: ${escolhida.nome}`);

  const sondas = await csv("dados/sondas/genericas.csv");
  const vS = await embutir(sondas);
  const vetS = sondas.map((c, i) => !classificar(vS[i], exemplos, escolhida.piso).dentro);
  const contaS = (filtro, querVeto) => { const ids = sondas.flatMap((c, i) => (filtro(c) ? [i] : [])); return [ids.filter((i) => vetS[i] === querVeto).length, ids.length]; };
  console.log("\nSONDAS GENERICAS, porteiro sozinho");
  const medS = [
    m("genericas_manual_aceitas", ...contaS((c) => c.esperado === "manual", false)),
    m("genericas_fora_longe_vetadas", ...contaS((c) => LONGE_DAS_SONDAS.has(c.id), true)),
    m("genericas_fora_outras_vetadas", ...contaS((c) => c.esperado === "nenhum" && !LONGE_DAS_SONDAS.has(c.id), true))];
  console.log(`  manual vetadas: ${sondas.filter((c, i) => c.esperado === "manual" && vetS[i]).map((c) => c.id).join(" ") || "nenhuma"}`);
  console.log(`  fora aceitas:   ${sondas.filter((c, i) => c.esperado === "nenhum" && !vetS[i]).map((c) => c.id).join(" ") || "nenhuma"}`);

  const novo = await csv("dados/sondas/escopo.csv");
  const vN = await embutir(novo);
  const vetN = novo.map((c, i) => !classificar(vN[i], exemplos, escolhida.piso).dentro);
  console.log("\nCONJUNTO NOVO (dados/sondas/escopo.csv), porteiro sozinho");
  const medN = [];
  for (const grupo of ["longe-visto", "longe-novo", "perto", "dentro-espelho"]) {
    const ids = novo.flatMap((c, i) => (c.grupo === grupo ? [i] : []));
    const querVeto = grupo !== "dentro-espelho";
    medN.push(m(`novo_${grupo.replace("-", "_")}_${querVeto ? "vetadas" : "aceitas"}`, ids.filter((i) => vetN[i] === querVeto).length, ids.length));
    const erradas = ids.filter((i) => (grupo === "perto" ? vetN[i] : vetN[i] !== querVeto));
    console.log(`    ${grupo === "perto" ? "vetadas" : "erradas"}: ${erradas.map((i) => `${novo[i].id} ${novo[i].pergunta}`).join(" | ") || "nenhuma"}`);
  }
  await registrar("porteiro-sozinho", { conjunto: "sondas", config: { ...cfg(escolhida), arquivo: "genericas.csv e escopo.csv" }, medidas: [...medS, ...medN] });
}
