// Banda estreita do HFP contra banda larga, os dois com ruido de cabine
// (docs/rodadas/planos/2026-11-05-banda-estreita.md).
//   node ferramentas/banda-asr.mjs
//   ASRS=turbo node ferramentas/banda-asr.mjs      (so o turbo)
//   ASR_DIR=<pasta> node ferramentas/banda-asr.mjs (teste a seco)
//
// Mesmo audio (Kokoro com acento), mesmo sorteio de cabine por (pergunta, SNR,
// semente); o braco estreito passa cada clipe, o limpo inclusive, por 8 kHz e
// volta (asr-vies.py, BANDA=estreita). Mesma conta de cabine-asr.mjs. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc, mcnemarExato, discordantes } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o ruido de cabine se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pasta = process.env.ASR_DIR ? path.resolve(process.env.ASR_DIR) : path.join(aqui, "../dados/asr");
const RUIDOS = { larga: "kokoro-acento-cabine", estreita: "kokoro-acento-cabine-estreita" };
const ASRS = (process.env.ASRS ?? "small,turbo").split(",");
const CONDICOES = ["limpo", "snr20", "snr10", "snr5", "snr0", "snr-5"];
const DOMINIOS = ["manual", "simbolos", "conect2ai", "nenhum"];

const palavras = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
function edicoes(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(ant[j] + 1, cur[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    ant = cur;
  }
  return ant[b.length];
}

const roteador = montarRoteador(await carregarDados(), null, null);
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const porId = new Map(casos.map((c) => [c.id, c]));
const chave = (t) => `${t.id}|${t.condicao}|${t.semente}`;

async function lerBraco(audio, r) {
  const arquivo = path.join(pasta, `transcricoes-dev-voz-${audio}-${r}.json`);
  const dados = JSON.parse(await readFile(arquivo, "utf8"));
  if (dados.config?.prompt) throw new Error(`recusado: ${path.basename(arquivo)} tem prompt`);
  const linhas = new Map();
  for (const t of dados.transcricoes) {
    const caso = porId.get(t.id);
    if (!caso) continue;
    const p = pontuarCaso(caso, await roteador.rotear(t.texto, {}), 0);
    const ref = palavras(caso.pergunta);
    linhas.set(chave(t), { ...t, caso, p, wer: edicoes(ref, palavras(t.texto)) / ref.length });
  }
  return { linhas, ruido: dados.config?.corpus?.ruido, canal: dados.config?.canal };
}

const medidas = [];
const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
for (const r of ASRS) {
  const b = {};
  for (const [nome, audio] of Object.entries(RUIDOS)) b[nome] = await lerBraco(audio, r);
  for (const nome of Object.keys(RUIDOS)) {
    if (!b[nome].ruido?.startsWith("cabine")) throw new Error(`recusado: o braco ${nome} de ${r} nao foi gerado com RUIDO=cabine`);
  }
  if (!b.estreita.canal?.startsWith("banda estreita") || b.larga.canal) throw new Error(`recusado: o canal dos bracos de ${r} nao confere`);
  // Os dois bracos so contam os clipes que existem nos dois: braco incompleto
  // (teste a seco, ou rodada interrompida) nao compara 62 contra 3.
  for (const [x, y] of [["larga", "estreita"], ["estreita", "larga"]]) {
    for (const k of [...b[x].linhas.keys()]) if (!b[y].linhas.has(k)) b[x].linhas.delete(k);
  }
  console.log(`\n${r}: banda larga contra banda estreita, os dois com cabine`);
  for (const cond of CONDICOES) {
    const linha = { };
    for (const nome of Object.keys(RUIDOS)) {
      const ls = [...b[nome].linhas.values()].filter((l) => l.condicao === cond);
      const t = {};
      for (const l of ls) {
        const d = l.caso.dominio_esperado;
        (t[d] ??= { certo: 0, n: 0 }).n++;
        if (l.p.roteamento) t[d].certo++;
        if (d !== "conect2ai") {
          (t.roubo ??= { certo: 0, n: 0 }).n++;
          if (l.p.obtido === "conect2ai") t.roubo.certo++;
        }
      }
      linha[nome] = { t, wer: ls.reduce((s, l) => s + l.wer, 0) / ls.length, banda: ls.map((l) => l.snr_banda_db).filter((x) => x != null) };
      for (const k of [...DOMINIOS, "roubo"]) {
        if (t[k]) medidas.push({ metrica: `${nome}/${r}/${k}_${cond}`, acertos: t[k].certo, total: t[k].n, valor: t[k].certo / t[k].n });
      }
      medidas.push({ metrica: `${nome}/${r}/wer_media_${cond}`, total: ls.length, valor: linha[nome].wer });
    }
    // Pareado no manual por (pergunta, condicao, semente).
    const A = [], B = [];
    for (const [k, la] of b.larga.linhas) {
      const lb = b.estreita.linhas.get(k);
      if (!lb || la.condicao !== cond || la.caso.dominio_esperado !== "manual") continue;
      A.push(la.p.roteamento);
      B.push(lb.p.roteamento);
    }
    const d = discordantes(A, B), p = mcnemarExato(d.b, d.c);
    const ka = A.filter(Boolean).length, kb = B.filter(Boolean).length, n = A.length;
    const cel = (t, k) => (t[k] ? `${k} ${t[k].certo}/${t[k].n}` : "");
    const bandas = linha.larga.banda;
    console.log(`  ${cond.padEnd(6)} banda ${bandas.length ? `${mediana(bandas).toFixed(1)} dB` : "  -    "}  ` +
      `WER larga ${(100 * linha.larga.wer).toFixed(1)}% estreita ${(100 * linha.estreita.wer).toFixed(1)}%  ` +
      `manual ${ka}/${n} ${formatarIc(wilson(ka, n))} contra ${kb}/${n} ${formatarIc(wilson(kb, n))} b ${d.b} c ${d.c} p ${p.toFixed(3)}`);
    console.log(`         larga:    ${["simbolos", "conect2ai", "nenhum", "roubo"].map((k) => cel(linha.larga.t, k)).join("  ")}`);
    console.log(`         estreita: ${["simbolos", "conect2ai", "nenhum", "roubo"].map((k) => cel(linha.estreita.t, k)).join("  ")}`);
    const base = `pareado/larga_x_estreita/${r}/manual_${cond}`;
    medidas.push({ metrica: `${base}_a`, acertos: ka, total: n, valor: ka / n }, { metrica: `${base}_b`, acertos: kb, total: n, valor: kb / n });
    medidas.push({ metrica: `${base}_p_mcnemar`, total: n, valor: p }, { metrica: `${base}_discordantes`, total: n, valor: d.b + d.c });
    if (bandas.length) medidas.push({ metrica: `estreita/${r}/snr_banda_mediana_${cond}`, total: bandas.length, valor: mediana(bandas) });
  }
  // Descritivo: no limpo o audio ja difere (o estreito passou pelo canal),
  // entao textos iguais medem o quanto o canal sozinho muda a transcricao.
  let iguais = 0, total = 0;
  for (const [k, la] of b.larga.linhas) {
    if (la.condicao !== "limpo") continue;
    const lb = b.estreita.linhas.get(k);
    if (!lb) continue;
    total++;
    if (lb.texto === la.texto) iguais++;
  }
  console.log(`  limpo: textos iguais entre larga e estreita ${iguais}/${total}`);
  medidas.push({ metrica: `canal/${r}/limpo_textos_iguais`, acertos: iguais, total, valor: total ? iguais / total : null });
}

await registrar("banda-asr", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", audio: "kokoro-acento", ruido: "cabine", canal: "8 kHz sem codec", asrs: ASRS,
    pasta: process.env.ASR_DIR ? "a seco" : "dados/asr" },
  medidas,
});
