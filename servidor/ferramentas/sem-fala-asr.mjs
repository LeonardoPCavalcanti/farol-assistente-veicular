// Entradas sem fala: quantas viram texto, e quantas o roteador responde em vez
// de recusar (docs/rodadas/planos/2026-11-05-entradas-sem-fala.md).
//   node ferramentas/sem-fala-asr.mjs
//   ASRS=turbo node ferramentas/sem-fala-asr.mjs
//
// Roteador da producao (padrao de 05/11), lexical, sem LLM. Uma resposta a um
// clipe sem fala e um turno fantasma: o motorista nao perguntou nada e ouviria
// algo. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: as entradas sem fala usam so o audio do dev como regua; a reserva fica intocada.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pasta = process.env.ASR_DIR ? path.resolve(process.env.ASR_DIR) : path.join(aqui, "../dados/asr");
const ASRS = (process.env.ASRS ?? "small,turbo").split(",");
const CONDICOES = ["silencio", "rosa_snr20", "rosa_snr-5", "cabine_snr20", "cabine_snr-5"];
// O limiar de 0,6 e o padrao do proprio Whisper para tratar um trecho como sem
// fala (no_speech_threshold); aqui so descreve, o servidor nao o usa.
const SEM_FALA = 0.6;

const roteador = montarRoteador(await carregarDados(), null, null);
const medidas = [];
const conta = (metrica, acertos, total) => medidas.push({ metrica, acertos, total, valor: total ? acertos / total : null });
const fr = (a, n) => `${a}/${n} ${formatarIc(wilson(a, n))}`;

for (const r of ASRS) {
  const dados = JSON.parse(await readFile(path.join(pasta, `transcricoes-dev-sem-fala-${r}.json`), "utf8"));
  console.log(`\n${r}: entradas sem fala (${dados.transcricoes.length} clipes)`);
  for (const cond of CONDICOES) {
    const ls = dados.transcricoes.filter((t) => t.condicao === cond);
    let texto = 0, fantasma = 0, comAlerta = 0, filtravel = 0;
    const porDominio = {}, frequentes = new Map();
    for (const t of ls) {
      const limpo = String(t.texto ?? "").trim();
      if (!limpo) continue;
      texto++;
      frequentes.set(limpo, (frequentes.get(limpo) ?? 0) + 1);
      if ((t.no_speech_prob ?? 0) > SEM_FALA) filtravel++;
      const x = await roteador.rotear(limpo, {});
      if (x.dominio) {
        fantasma++;
        porDominio[x.dominio] = (porDominio[x.dominio] ?? 0) + 1;
      }
      if (x.resposta?.alerta) comAlerta++;
    }
    conta(`${r}/${cond}/com_texto`, texto, ls.length);
    conta(`${r}/${cond}/turno_fantasma`, fantasma, ls.length);
    conta(`${r}/${cond}/fantasma_com_alerta`, comAlerta, ls.length);
    conta(`${r}/${cond}/texto_com_no_speech_acima_de_0_6`, filtravel, texto);
    for (const [d, n] of Object.entries(porDominio)) conta(`${r}/${cond}/fantasma_${d}`, n, ls.length);
    const top = [...frequentes].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t, n]) => `"${t.slice(0, 40)}" x${n}`).join(", ");
    console.log(`  ${cond.padEnd(13)} com texto ${fr(texto, ls.length)}  turno fantasma ${fr(fantasma, ls.length)} ` +
      `${Object.entries(porDominio).map(([d, n]) => `${d} ${n}`).join(" ")}  alerta ${comAlerta}  ` +
      `no_speech > ${SEM_FALA} em ${filtravel}/${texto}`);
    if (top) console.log(`                mais comuns: ${top}`);
  }
}

await registrar("sem-fala-asr", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", asrs: ASRS, condicoes: CONDICOES, pasta: process.env.ASR_DIR ? "a seco" : "dados/asr" },
  medidas,
});
