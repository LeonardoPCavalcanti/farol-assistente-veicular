// Ruido de cabine real contra ruido rosa na mesma SNR da banda da fala
// (docs/rodadas/planos/2026-11-04-ruido-de-cabine.md).
//   node ferramentas/cabine-asr.mjs
//   ASR_DIR=<pasta> node ferramentas/cabine-asr.mjs   (teste a seco)
//
// Os dois bracos leem o mesmo audio (Kokoro com acento) e o mesmo sorteio por
// (pergunta, SNR, semente); a cabine foi escalada para dar, clipe a clipe, a
// SNR na banda de 300 a 3400 Hz do ruido rosa daquele sorteio (asr-vies.py).
// Por isso o par se le condicao a condicao. Mesma conta de voz-asr.mjs:
// roteador da producao com os dois dominios, lexical, sem LLM, WER contra o
// gabarito. So o dev.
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
const RUIDOS = { rosa: "kokoro-acento", cabine: "kokoro-acento-cabine" };
const ASRS = ["small", "turbo"];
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
  return { linhas, ruido: dados.config?.corpus?.ruido };
}

const medidas = [];
const mediana = (xs) => { const s = [...xs].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
for (const r of ASRS) {
  const b = {};
  for (const [nome, audio] of Object.entries(RUIDOS)) b[nome] = await lerBraco(audio, r);
  if (!b.cabine.ruido?.startsWith("cabine")) throw new Error(`recusado: o braco de cabine de ${r} nao foi gerado com RUIDO=cabine`);
  // Os dois bracos so contam os clipes que existem nos dois: braco incompleto
  // (teste a seco, ou rodada interrompida) nao compara 62 contra 3.
  for (const [x, y] of [["rosa", "cabine"], ["cabine", "rosa"]]) {
    for (const k of [...b[x].linhas.keys()]) if (!b[y].linhas.has(k)) b[x].linhas.delete(k);
  }
  console.log(`\n${r}: rosa contra cabine na mesma SNR da banda da fala`);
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
    for (const [k, la] of b.rosa.linhas) {
      const lb = b.cabine.linhas.get(k);
      if (!lb || la.condicao !== cond || la.caso.dominio_esperado !== "manual") continue;
      A.push(la.p.roteamento);
      B.push(lb.p.roteamento);
    }
    const d = discordantes(A, B), p = mcnemarExato(d.b, d.c);
    const ka = A.filter(Boolean).length, kb = B.filter(Boolean).length, n = A.length;
    const cel = (t, k) => (t[k] ? `${k} ${t[k].certo}/${t[k].n}` : "");
    const bandas = linha.cabine.banda;
    console.log(`  ${cond.padEnd(6)} banda ${bandas.length ? `${mediana(bandas).toFixed(1)} dB` : "  -    "}  ` +
      `WER rosa ${(100 * linha.rosa.wer).toFixed(1)}% cabine ${(100 * linha.cabine.wer).toFixed(1)}%  ` +
      `manual ${ka}/${n} ${formatarIc(wilson(ka, n))} contra ${kb}/${n} ${formatarIc(wilson(kb, n))} b ${d.b} c ${d.c} p ${p.toFixed(3)}`);
    console.log(`         rosa:   ${["simbolos", "conect2ai", "nenhum", "roubo"].map((k) => cel(linha.rosa.t, k)).join("  ")}`);
    console.log(`         cabine: ${["simbolos", "conect2ai", "nenhum", "roubo"].map((k) => cel(linha.cabine.t, k)).join("  ")}`);
    const base = `pareado/rosa_x_cabine/${r}/manual_${cond}`;
    medidas.push({ metrica: `${base}_a`, acertos: ka, total: n, valor: ka / n }, { metrica: `${base}_b`, acertos: kb, total: n, valor: kb / n });
    medidas.push({ metrica: `${base}_p_mcnemar`, total: n, valor: p }, { metrica: `${base}_discordantes`, total: n, valor: d.b + d.c });
    if (bandas.length) medidas.push({ metrica: `cabine/${r}/snr_banda_mediana_${cond}`, total: bandas.length, valor: mediana(bandas) });
  }
  // Controle: o limpo e o mesmo audio nos dois bracos. No small (local,
  // temperatura 0) o texto tem de sair igual; no turbo e uma API.
  let iguais = 0, total = 0;
  for (const [k, la] of b.rosa.linhas) {
    if (la.condicao !== "limpo") continue;
    const lb = b.cabine.linhas.get(k);
    if (!lb) continue;
    total++;
    if (lb.texto === la.texto) iguais++;
  }
  console.log(`  controle: textos iguais no limpo entre os dois bracos ${iguais}/${total}`);
  medidas.push({ metrica: `controle/${r}/limpo_textos_iguais`, acertos: iguais, total, valor: total ? iguais / total : null });
}

await registrar("cabine-asr", {
  conjunto: "dev",
  config: { busca: "lexical", llm: "nenhum", audio: "kokoro-acento", banda_hz: [300, 3400], passa_alta_hz: 80, pasta: process.env.ASR_DIR ? "a seco" : "dados/asr" },
  medidas,
});
