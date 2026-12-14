// Voz e acento: o quanto do 2/24 do manual falado e da voz sintetica e do
// texto sem acento que ela le (docs/rodadas/planos/2026-11-04-voz-e-acento.md).
//   node ferramentas/voz-asr.mjs
//
// Mesma conta de vies-asr.mjs (roteador da producao com os dois dominios,
// lexical, sem LLM), num desenho 2x2: voz (Piper, Kokoro) por texto lido
// (gabarito sem acento, falas-acentuadas.json), cada um no Whisper small local
// e no whisper-large-v3-turbo da Groq. O braco Piper sem acento e o audio de
// 31/10 (audio-vies), o mesmo de vies-asr.mjs. A WER e o roteamento sao sempre
// contra o texto do gabarito. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc, mcnemarExato, discordantes } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: voz e acento se medem so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const asr = (nome) => path.join(aqui, "../dados/asr", nome);
const AUDIOS = ["piper", "piper-acento", "kokoro", "kokoro-acento"];
const ASRS = ["small", "turbo"];
const arquivoDe = (a, r) => asr(a === "piper" ? `transcricoes-dev-vies-${r}.json` : `transcricoes-dev-voz-${a}-${r}.json`);
const DOMINIOS = ["manual", "simbolos", "conect2ai", "nenhum"];

// WER com a normalizacao de comparar-asr.mjs: minusculas, sem acento, so
// letras e digitos. Por isso o acento da fala nao conta como acerto nem erro.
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
const bracos = new Map();
for (const a of AUDIOS) {
  for (const r of ASRS) {
    let dados;
    try {
      dados = JSON.parse(await readFile(arquivoDe(a, r), "utf8"));
    } catch {
      console.log(`(sem ${a}/${r}: ${path.basename(arquivoDe(a, r))})`);
      continue;
    }
    if (dados.config?.prompt) throw new Error(`recusado: ${path.basename(arquivoDe(a, r))} tem prompt; aqui so bracos sem vies`);
    const linhas = new Map();
    for (const t of dados.transcricoes) {
      const caso = porId.get(t.id);
      if (!caso) continue;
      const p = pontuarCaso(caso, await roteador.rotear(t.texto, {}), 0);
      const ref = palavras(caso.pergunta);
      linhas.set(chave(t), { ...t, caso, p, wer: edicoes(ref, palavras(t.texto)) / ref.length });
    }
    bracos.set(`${a}/${r}`, { linhas, voz: dados.voz, audio: dados.config?.audio });
  }
}

const medidas = [];
const condicoes = ["limpo", "snr20", "snr10", "snr5", "snr0", "snr-5"];
console.log("\nroteamento certo por dominio esperado, roubo para conect2ai e WER media");
for (const [b, { linhas, voz, audio }] of bracos) {
  console.log(`\n${b}  (voz ${voz}, audio ${audio})`);
  for (const cond of condicoes) {
    const ls = [...linhas.values()].filter((l) => l.condicao === cond);
    if (!ls.length) continue;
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
    const wer = ls.reduce((s, l) => s + l.wer, 0) / ls.length;
    const cel = (k) => (t[k] ? `${k} ${t[k].certo}/${t[k].n}` : "").padEnd(18);
    console.log(`  ${cond.padEnd(6)} ${[...DOMINIOS, "roubo"].map(cel).join("")}WER ${(100 * wer).toFixed(1)}%`);
    for (const k of [...DOMINIOS, "roubo"]) {
      if (t[k]) medidas.push({ metrica: `${b}/${k}_${cond}`, acertos: t[k].certo, total: t[k].n, valor: t[k].certo / t[k].n });
    }
    medidas.push({ metrica: `${b}/wer_media_${cond}`, total: ls.length, valor: wer });
  }
}

// Quais perguntas de manual cada braco acerta no limpo, e o que ouviu nas que
// o texto acerta: e onde se ve se o acento devolveu a palavra.
const textoCerto = [];
for (const c of casos.filter((c) => c.dominio_esperado === "manual")) {
  if (pontuarCaso(c, await roteador.rotear(c.pergunta, {}), 0).roteamento) textoCerto.push(c.id);
}
console.log(`\nmanual no limpo, por pergunta (o texto do gabarito acerta ${textoCerto.length}: ${textoCerto.join(" ")})`);
for (const [b, { linhas }] of bracos) {
  const certos = [...linhas.values()].filter((l) => l.condicao === "limpo" && l.caso.dominio_esperado === "manual" && l.p.roteamento).map((l) => l.id).sort();
  console.log(`  ${b.padEnd(20)} ${String(certos.length).padStart(2)}: ${certos.join(" ")}`);
}
for (const id of textoCerto) {
  console.log(`  ${id}`);
  for (const [b, { linhas }] of bracos) {
    const l = linhas.get(`${id}|limpo|0`);
    if (l) console.log(`    ${b.padEnd(20)} ${l.p.roteamento ? "certo" : "     "} ${l.texto}`);
  }
}

console.log("\nmanual, pareado por (pergunta, condicao, semente), McNemar exato");
const PARES = [["piper", "piper-acento"], ["kokoro", "kokoro-acento"], ["piper", "kokoro"], ["piper", "kokoro-acento"]];
for (const r of ASRS) {
  for (const [x, y] of PARES) {
    const a = `${x}/${r}`, b = `${y}/${r}`;
    if (!bracos.has(a) || !bracos.has(b)) continue;
    for (const recorte of ["limpo", "todas"]) {
      const A = [], B = [];
      for (const [k, la] of bracos.get(a).linhas) {
        const lb = bracos.get(b).linhas.get(k);
        if (!lb || la.caso.dominio_esperado !== "manual" || (recorte === "limpo" && la.condicao !== "limpo")) continue;
        A.push(la.p.roteamento);
        B.push(lb.p.roteamento);
      }
      if (!A.length) continue;
      const d = discordantes(A, B), p = mcnemarExato(d.b, d.c), n = A.length;
      const ka = A.filter(Boolean).length, kb = B.filter(Boolean).length;
      console.log(`  ${`${a} x ${b}`.padEnd(34)} ${recorte.padEnd(6)} ${ka}/${n} ${formatarIc(wilson(ka, n))} contra ${kb}/${n} ${formatarIc(wilson(kb, n))}  b ${d.b} c ${d.c}  p ${p.toFixed(3)}`);
      const base = `pareado/${x}_x_${y}/${r}/manual_${recorte}`;
      medidas.push({ metrica: `${base}_a`, acertos: ka, total: n, valor: ka / n }, { metrica: `${base}_b`, acertos: kb, total: n, valor: kb / n });
      medidas.push({ metrica: `${base}_p_mcnemar`, total: n, valor: p }, { metrica: `${base}_discordantes`, total: n, valor: d.b + d.c });
    }
  }
}

await registrar("voz-asr", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", bracos: [...bracos.keys()] },
  medidas,
});
