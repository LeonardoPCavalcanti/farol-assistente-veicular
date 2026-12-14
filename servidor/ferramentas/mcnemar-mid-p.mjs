// Sensibilidade do McNemar: exato (pre-registrado) contra mid-p
// (docs/rodadas/planos/2026-11-05-mcnemar-mid-p.md).
//   node ferramentas/mcnemar-mid-p.mjs
//
// Le o registro, nao mede nada novo. Para cada _p_mcnemar acha os
// discordantes da mesma rodada, recupera o menor lado pelo p exato e calcula o
// mid-p = p exato - P(X = k), com X ~ Binomial(b + c, 1/2), dobrado como o exato.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { mcnemarExato } from "./proporcoes.mjs";
import { registrar } from "./comum.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const arquivo = process.env.REGISTRO_LEITURA ?? path.join(aqui, "../dados/registro/experimentos.jsonl");

function binom(n, k) {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return r / 2 ** n;
}
export function mcnemarMidP(b, c) {
  const n = b + c;
  if (n === 0) return 1;
  const k = Math.min(b, c);
  let cauda = 0;
  for (let i = 0; i < k; i++) cauda += binom(n, i);
  return Math.min(1, 2 * (cauda + binom(n, k) / 2));
}

const principal = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (principal) {
  const linhas = (await readFile(arquivo, "utf8")).trim().split(/\r?\n/).map((l, i) => ({ n: i + 1, ...JSON.parse(l) }));
  const daRodada = (l) => linhas.filter((x) => x.ferramenta === l.ferramenta && x.data === l.data);
  const resultados = [];
  for (const l of linhas) {
    if (!l.metrica?.endsWith("_p_mcnemar") || l.ferramenta === "mcnemar-mid-p") continue;
    const base = l.metrica.slice(0, -"_p_mcnemar".length);
    const irmas = daRodada(l);
    const v = (suf) => irmas.find((x) => x.metrica === base + suf)?.valor;
    let b = v("_b"), c = v("_c"), d;
    if (b != null && c != null) d = b + c;
    else {
      d = v("_discordantes");
      if (d == null) { console.log(`linha ${l.n} ${l.metrica}: sem discordantes, pulada`); continue; }
      // O menor lado e o unico k em [0, d/2] cujo p exato bate com o gravado.
      const ks = [];
      for (let k = 0; k <= Math.floor(d / 2); k++) if (Math.abs(mcnemarExato(k, d - k) - l.valor) < 1e-9) ks.push(k);
      if (ks.length !== 1) { console.log(`linha ${l.n} ${l.metrica}: menor lado ambiguo (${ks.join(",")}), pulada`); continue; }
      b = ks[0]; c = d - ks[0];
    }
    const exato = mcnemarExato(b, c);
    const confere = Math.abs(exato - l.valor) < 1e-9;
    const midp = mcnemarMidP(b, c);
    // Mais de um par por pergunta: o p e descritivo (a unidade e a pergunta).
    const descritivo = /_todas$|_todas_/.test(base) || l.total > 62;
    resultados.push({ linha: l.n, ferramenta: l.ferramenta, metrica: l.metrica, b, c, exato, midp, confere, descritivo });
  }
  let naoConfere = 0, maior = 0, cruzaPorPergunta = 0, cruzaDescritivo = 0, porPergunta = 0, descritivos = 0;
  for (const r of resultados) {
    if (!r.confere) naoConfere++;
    if (r.midp > r.exato + 1e-12) maior++;
    const cruza = r.exato >= 0.05 && r.midp < 0.05;
    if (r.descritivo) { descritivos++; if (cruza) cruzaDescritivo++; } else { porPergunta++; if (cruza) cruzaPorPergunta++; }
    if (cruza || r.midp < 0.05) {
      console.log(`linha ${r.linha} ${r.ferramenta} ${r.metrica}: b ${r.b} c ${r.c} exato ${r.exato.toFixed(4)} mid-p ${r.midp.toFixed(4)}` +
        `${r.descritivo ? " (descritivo)" : ""}${cruza ? "  CRUZA 0,05" : ""}`);
    }
  }
  console.log(`\n${resultados.length} testes; exato recalculado igual ao registro em ${resultados.length - naoConfere}; ` +
    `mid-p maior que o exato em ${maior}; um par por pergunta: ${cruzaPorPergunta}/${porPergunta} cruzam 0,05; ` +
    `descritivos: ${cruzaDescritivo}/${descritivos} cruzam 0,05`);
  await registrar("mcnemar-mid-p", {
    conjunto: "dev",
    config: { fonte: "dados/registro/experimentos.jsonl", linhas_lidas: linhas.length },
    medidas: [
      { metrica: "exato_recalculado_igual", acertos: resultados.length - naoConfere, total: resultados.length, valor: (resultados.length - naoConfere) / resultados.length },
      { metrica: "midp_maior_que_exato", acertos: maior, total: resultados.length, valor: maior / resultados.length },
      { metrica: "por_pergunta_cruzam_0_05", acertos: cruzaPorPergunta, total: porPergunta, valor: porPergunta ? cruzaPorPergunta / porPergunta : null },
      { metrica: "descritivos_cruzam_0_05", acertos: cruzaDescritivo, total: descritivos, valor: descritivos ? cruzaDescritivo / descritivos : null },
    ],
  });
}
