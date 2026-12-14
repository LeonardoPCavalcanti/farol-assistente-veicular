// Portao de voz: quanto o Silero barra do que nao e fala e quanto perde do que
// e fala (docs/rodadas/planos/2026-11-05-portao-de-voz.md).
//   node ferramentas/vad-portao.mjs
//   DEPOIS_DE_VER=1 node ferramentas/vad-portao.mjs   (so a analise descritiva)
//
// Le dados/asr/vad-portao.json (gerado por ferramentas/vad-portao.py). So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o portao de voz usa so o audio do dev; a reserva fica intocada.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pasta = process.env.ASR_DIR ? path.resolve(process.env.ASR_DIR) : path.join(aqui, "../dados/asr");
const dados = JSON.parse(await readFile(path.join(pasta, "vad-portao.json"), "utf8"));
const { config, deteccoes } = dados;

const medidas = [];
const conta = (metrica, acertos, total) => medidas.push({ metrica, acertos, total, valor: total ? acertos / total : null });
const fr = (a, n) => `${a}/${n} ${formatarIc(wilson(a, n))}`;

const depoisDeVer = process.env.DEPOIS_DE_VER === "1";
for (const canal of depoisDeVer ? [] : config.canais) {
  console.log(`\nbanda ${canal}`);
  for (const [lado, conds, nome] of [["sem_fala", config.sem_fala, "falso_aceite"], ["com_fala", config.com_fala, "fala_perdida"]]) {
    for (const cond of conds) {
      const ls = deteccoes.filter((d) => d.canal === canal && d.lado === lado && d.condicao === cond);
      // Sem fala, o erro e passar; com fala, o erro e ser barrado.
      const erros = ls.filter((d) => (lado === "sem_fala" ? d.passa : !d.passa));
      conta(`${canal}/${lado}/${cond}/${nome}`, erros.length, ls.length);
      console.log(`  ${lado.padEnd(8)} ${cond.padEnd(13)} ${nome.replace("_", " ")} ${fr(erros.length, ls.length)}` +
        (erros.length && erros.length <= 12 ? `  [${erros.map((d) => d.id).join(" ")}]` : ""));
    }
  }
}

// Depois de ver (descritivo, nao previsto no plano): das falas que o portao
// barra na cabine em snr-5, quantas o turbo teria roteado certo no mesmo audio.
for (const [canal, arquivo] of depoisDeVer ? [["larga", "transcricoes-dev-voz-kokoro-acento-cabine-turbo.json"],
  ["estreita", "transcricoes-dev-voz-kokoro-acento-cabine-estreita-turbo.json"]] : []) {
  const roteador = montarRoteador(await carregarDados(), null, null);
  const gabarito = new Map(lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).map((c) => [c.id, c]));
  const ts = JSON.parse(await readFile(path.join(pasta, arquivo), "utf8")).transcricoes.filter((t) => t.condicao === "snr-5");
  const barradas = new Set(deteccoes.filter((d) => d.canal === canal && d.lado === "com_fala" && d.condicao === "cabine_snr-5" && !d.passa).map((d) => d.id));
  let certas = 0, certasBarradas = 0;
  for (const t of ts) {
    const r = await roteador.rotear(String(t.texto ?? "").trim(), {});
    const ok = pontuarCaso(gabarito.get(t.id), r, 0).roteamento;
    if (ok) { certas++; if (barradas.has(t.id)) certasBarradas++; }
  }
  conta(`${canal}/cabine_snr-5/turbo_roteamento_certo_sem_portao`, certas, ts.length);
  conta(`${canal}/cabine_snr-5/barradas_que_o_turbo_acertava`, certasBarradas, barradas.size);
  console.log(`\n${canal}, cabine snr-5, turbo: roteamento certo sem portao ${fr(certas, ts.length)}; ` +
    `das ${barradas.size} barradas, o turbo acertava ${certasBarradas}`);
}

await registrar("vad-portao", {
  conjunto: "dev",
  config: { ...(depoisDeVer ? { analise: "descritiva, depois de ver" } : {}), vad: config.vad, opcoes: config.opcoes, regra: config.regra, audio: config.audio,
    pasta: process.env.ASR_DIR ? "a seco" : "dados/asr" },
  medidas,
});
