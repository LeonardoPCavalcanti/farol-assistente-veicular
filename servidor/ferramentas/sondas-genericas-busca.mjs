// A busca do manual nas perguntas genericas, sem limiar e sem LLM: a pagina da
// referencia vem no primeiro trecho? E entre os quatro?
// (docs/rodadas/planos/2026-11-27-busca-hibrida-nas-genericas.md)
//   node ferramentas/sondas-genericas-busca.mjs                      lexical
//   EMB_PROVEDOR=local node ferramentas/sondas-genericas-busca.mjs   hibrido
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

/** Paginas dos trechos recuperados contra as paginas da referencia ("150 249"). */
export function acertoDaBusca(paginasRecuperadas, paginasDaReferencia) {
  const ref = new Set(String(paginasDaReferencia).split(/\s+/).filter(Boolean).map(Number));
  if (ref.size === 0) throw new Error("referencia sem pagina");
  const quatro = paginasRecuperadas.slice(0, 4);
  return { primeiro: quatro.length > 0 && ref.has(quatro[0]), entreQuatro: quatro.some((p) => ref.has(p)) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const aqui = path.dirname(fileURLToPath(import.meta.url));
  const { carregarDados, carregarVetorial } = await import("../src/montagem.js");
  const { criarDominioManual } = await import("../src/dominios/manual.js");
  const sondas = lerCsv(await readFile(path.join(aqui, "../dados/sondas/genericas.csv"), "utf8"));
  const ref = new Map(lerCsv(await readFile(path.join(aqui, "../dados/sondas/genericas-referencia.csv"), "utf8")).map((l) => [l.id, l]));
  const { indice, vocabulario } = await carregarDados();
  const vetorial = await carregarVetorial({ log() {}, warn() {} });
  const manual = criarDominioManual(indice, null, vocabulario, vetorial);
  const braco = manual.hibrido ? "hibrido" : "lexical";
  const linhas = [];
  for (const s of sondas) {
    const r = ref.get(s.id);
    if (s.esperado !== "manual" || !r || r.referencia.trim() === "o manual nao responde") continue;
    const paginas = (await manual.recuperar(s.pergunta, 4)).map((a) => a.pagina);
    linhas.push({ id: s.id, paginas, ...acertoDaBusca(paginas, r.paginas) });
  }
  const quedas = manual.hibrido ? manual.buscaVetorial.quedas : null;
  const n = linhas.length, p1 = linhas.filter((l) => l.primeiro).length, p4 = linhas.filter((l) => l.entreQuatro).length;
  console.log(`BUSCA NAS PERGUNTAS GENERICAS, ${braco}, ${n} perguntas`);
  console.log(`  pagina da referencia no primeiro trecho: ${p1}/${n} ${formatarIc(wilson(p1, n))}`);
  console.log(`  pagina da referencia entre os quatro:    ${p4}/${n} ${formatarIc(wilson(p4, n))}`);
  console.log(`  erram entre os quatro: ${linhas.filter((l) => !l.entreQuatro).map((l) => `${l.id}:${l.paginas.join("/")}`).join(" ") || "nenhuma"}`);
  console.log(`  acertam so depois do primeiro: ${linhas.filter((l) => l.entreQuatro && !l.primeiro).map((l) => l.id).join(" ") || "nenhuma"}`);
  if (manual.hibrido) console.log(`  buscas vetoriais que cairam para a lexical: ${quedas}`);
  if (manual.hibrido && quedas > 0) { console.error("medida descartada: houve queda do vetorial."); process.exit(1); }
  await registrar("sondas-genericas-busca", { conjunto: "sondas",
    config: { arquivo: "dados/sondas/genericas.csv", referencia: "dados/sondas/genericas-referencia.csv", braco, k: 4, quedas_do_vetorial: quedas },
    medidas: [
      { metrica: `${braco}/referencia_no_primeiro`, acertos: p1, total: n, valor: p1 / n },
      { metrica: `${braco}/referencia_entre_os_quatro`, acertos: p4, total: n, valor: p4 / n },
    ] });
}
