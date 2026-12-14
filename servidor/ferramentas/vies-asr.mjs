// Vies do ASR pelo lexico da camada, e um ASR maior: roteamento sobre as
// transcricoes de asr-vies.py (docs/rodadas/planos/2026-10-31-vies-do-asr.md).
//   node ferramentas/vies-asr.mjs
//
// Mesma conta de segundo-dominio-sob-ruido.mjs (roteador da producao com os
// dois dominios, lexical, sem LLM), por braco e condicao, mais a WER contra o
// texto do gabarito e o eco do prompt. O braco "small" e o controle: tem de
// reproduzir o t2. So o dev.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { lerCsv, pontuarCaso } from "./medicao.mjs";
import { recusaDoConjunto, registrar } from "./comum.mjs";
import { wilson, formatarIc, mcnemarExato, discordantes } from "./proporcoes.mjs";

const { recusa } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o vies do ASR se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const asr = (nome) => path.join(aqui, "../dados/asr", nome);
const BRACOS = ["t2", "small", "small-prompt", "turbo", "turbo-prompt"];
const arquivoDe = (b) => asr(b === "t2" ? "transcricoes-dev-t2.json" : `transcricoes-dev-vies-${b}.json`);
const DOMINIOS = ["manual", "simbolos", "conect2ai", "nenhum"];

// WER com a mesma normalizacao de comparar-asr.mjs: minusculas, sem acento,
// so letras e digitos.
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
// Eco do prompt: pedacos do prefixo que nao estao em pergunta nenhuma do dev.
const ECO = /perguntas de um|motorista sobre/;
const temEco = (t) => ECO.test(palavras(t).join(" "));

const roteador = montarRoteador(await carregarDados(), null, null);
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const porId = new Map(casos.map((c) => [c.id, c]));
const comEco = casos.filter((c) => temEco(c.pergunta));
if (comEco.length) throw new Error(`recusado: a marca de eco aparece em pergunta do dev (${comEco.map((c) => c.id)})`);

const chave = (t) => `${t.id}|${t.condicao}|${t.semente}`;
const bracos = new Map();
for (const b of BRACOS) {
  let dados;
  try {
    dados = JSON.parse(await readFile(arquivoDe(b), "utf8"));
  } catch {
    console.log(`(sem ${b}: ${path.basename(arquivoDe(b))})`);
    continue;
  }
  const linhas = new Map();
  for (const t of dados.transcricoes) {
    const caso = porId.get(t.id);
    if (!caso) continue;
    const p = pontuarCaso(caso, await roteador.rotear(t.texto, {}), 0);
    const ref = palavras(caso.pergunta);
    linhas.set(chave(t), { ...t, caso, p, wer: edicoes(ref, palavras(t.texto)) / ref.length, eco: temEco(t.texto) });
  }
  bracos.set(b, { config: dados.config ?? null, linhas });
}

const medidas = [];
// O Piper e estocastico: o small sobre o audio novo e o t2 sao o mesmo ASR em
// dois sorteios da voz. A concordancia mede a variacao de sorteio, nao um
// defeito.
if (bracos.has("t2") && bracos.has("small")) {
  const t2 = bracos.get("t2").linhas, sm = bracos.get("small").linhas;
  let iguais = 0, comuns = 0;
  for (const [k, l] of sm) if (t2.has(k)) { comuns++; if (t2.get(k).texto === l.texto) iguais++; }
  console.log(`SORTEIO small (audio novo) contra t2 (audio de 28/10): ${iguais}/${comuns} textos iguais`);
  if (comuns) medidas.push({ metrica: "sorteio_small_igual_t2", acertos: iguais, total: comuns, valor: iguais / comuns });
}

const condicoes = ["limpo", "snr20", "snr10", "snr5", "snr0", "snr-5"];
console.log("\nroteamento certo por dominio esperado, roubo para conect2ai, eco e WER media");
for (const [b, { linhas }] of bracos) {
  // O t2 entra na tabela como conferencia: o manual limpo tem de dar o 2/24
  // de segundo-dominio-sob-ruido.mjs.
  console.log(`\n${b}`);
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
    t.eco = { certo: ls.filter((l) => l.eco).length, n: ls.length };
    const wer = ls.reduce((s, l) => s + l.wer, 0) / ls.length;
    const cel = (k) => (t[k] ? `${k} ${t[k].certo}/${t[k].n}` : "").padEnd(18);
    console.log(`  ${cond.padEnd(6)} ${[...DOMINIOS, "roubo", "eco"].map(cel).join("")}WER ${(100 * wer).toFixed(1)}%`);
    for (const k of [...DOMINIOS, "roubo", "eco"]) {
      if (t[k]) medidas.push({ metrica: `${b}/${k}_${cond}`, acertos: t[k].certo, total: t[k].n, valor: t[k].certo / t[k].n });
    }
    medidas.push({ metrica: `${b}/wer_media_${cond}`, total: ls.length, valor: wer });
  }
}

// Pareados no manual: so as chaves que os dois bracos tem.
console.log("\nmanual, pareado por (pergunta, condicao, semente), McNemar exato");
const PARES = [["small", "small-prompt"], ["turbo", "turbo-prompt"], ["small", "turbo"]];
for (const [a, b] of PARES) {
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
    console.log(`  ${`${a} x ${b}`.padEnd(26)} ${recorte.padEnd(6)} ${ka}/${n} ${formatarIc(wilson(ka, n))} contra ${kb}/${n} ${formatarIc(wilson(kb, n))}  b ${d.b} c ${d.c}  p ${p.toFixed(3)}`);
    const base = `pareado/${a}_x_${b}/manual_${recorte}`;
    medidas.push({ metrica: `${base}_a`, acertos: ka, total: n, valor: ka / n }, { metrica: `${base}_b`, acertos: kb, total: n, valor: kb / n });
    medidas.push({ metrica: `${base}_p_mcnemar`, total: n, valor: p }, { metrica: `${base}_discordantes`, total: n, valor: d.b + d.c });
  }
}

const prompt = bracos.get("small-prompt")?.config?.prompt ?? bracos.get("turbo-prompt")?.config?.prompt ?? null;
await registrar("vies-asr", {
  conjunto: "dev",
  config: {
    busca: "lexical", llm: "nenhum", bracos: [...bracos.keys()],
    prompt: prompt && { tokens: prompt.tokens, termos: prompt.termos, fora: prompt.fora.length },
  },
  medidas,
});
