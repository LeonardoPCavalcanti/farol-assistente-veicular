// Em que posicao do ranking esta a pagina certa, no dev, sem LLM.
//   node ferramentas/posicao-da-pagina.mjs
//
// A calibracao mede so o primeiro trecho (12 de 22 com a pagina certa), mas o
// LLM le os quatro primeiros. Esta ferramenta mede a mesma coisa nas duas
// escalas, e marca quando o primeiro trecho erra por ate duas paginas, que e
// o sinal de procedimento que atravessa paginas (secao) e nao de busca que
// errou o assunto. Busca lexical com vocabulario, como a calibracao.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarBuscaManual } from "../src/dominios/manual.js";
import { lerCsv } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a posicao se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const LIDOS_PELO_LLM = 4;
const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (n) => JSON.parse(await readFile(path.join(aqui, "../dados", n), "utf8"));
const indice = await ler("indice.json");
const busca = criarBuscaManual(indice, await ler("vocabulario.json"), null);
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) =>
  c.conjunto === "dev" && c.dominio_esperado === "manual" && c.fora_de_escopo !== "sim"
  && c.fonte_canonica && c.fonte_canonica !== "a confirmar");
const paginasDe = (s) => [...String(s).matchAll(/\d+/g)].map((m) => +m[0]);

let top1 = 0, topLidos = 0, top10 = 0, vizinha = 0;
for (const c of casos) {
  const esperadas = paginasDe(c.fonte_canonica);
  const paginas = busca.lexical(c.pergunta, 10).slice(0, 10).map((x) => indice.trechos[x.indice].pagina);
  const pos = paginas.findIndex((p) => esperadas.includes(p));
  if (pos === 0) top1++;
  if (pos >= 0 && pos < LIDOS_PELO_LLM) topLidos++;
  if (pos >= 0) top10++;
  const perto = pos !== 0 && esperadas.some((p) => Math.abs(p - paginas[0]) <= 2);
  if (perto) vizinha++;
  if (pos !== 0) {
    console.log(`${c.id} esperada ${esperadas.join("/")}, primeiro trecho ${paginas[0]}, posicao ${pos < 0 ? "fora dos 10" : pos + 1}${perto ? ", vizinha" : ""} | ${c.pergunta}`);
  }
}
const n = casos.length;
console.log(`\npagina certa: primeiro trecho ${top1}/${n}, nos ${LIDOS_PELO_LLM} lidos pelo LLM ${topLidos}/${n}, nos 10 ${top10}/${n}`);
console.log(`primeiro trecho errado a ate 2 paginas da certa: ${vizinha} de ${n - top1}`);

const fracao = (metrica, acertos, total) => ({ metrica, acertos, total, valor: total ? acertos / total : 0 });
await registrar("posicao-da-pagina", {
  conjunto: "dev",
  config: { busca: "lexical", vocabulario: true, llm: "nenhum", lidos_pelo_llm: LIDOS_PELO_LLM },
  medidas: [
    fracao("pagina_certa_top1", top1, n),
    fracao(`pagina_certa_top${LIDOS_PELO_LLM}`, topLidos, n),
    fracao("pagina_certa_top10", top10, n),
    fracao("top1_errado_vizinho_da_certa", vizinha, n - top1),
  ],
});
