// H4 e H5 do plano de 28/10/2026: ruido sintetico contra ASR real.
//   node ferramentas/comparar-asr.mjs --sintetico <carimbo> --asr <carimbo>
//   ... --pasta <pasta>      (padrao: dados/robustez)
//
// Le os CSV de acerto e de perguntas das duas rodadas da robustez (a sintetica
// e a com --transcricoes) e aplica as regras do plano, que foram commitadas
// antes de qualquer medida:
//   - pareamento: cada nivel sintetico com o nivel de SNR de WER media mais
//     proxima, decidido so pela WER, antes de ler recuperacao;
//   - H4: dano relativo do vetorial (perda de top-5 do vetorial menos a do
//     lexical + vocabulario, contra o limpo do proprio regime) maior sob ASR,
//     com IC 95% bootstrap acima de zero em 2 dos 3 pares;
//   - H5: algum par de metodos "a frente" num regime (IC da diferenca acima de
//     zero) com a estimativa empatada ou invertida no outro.
// O bootstrap reamostra perguntas, que sao a unidade: as sementes de cada
// pergunta entram pela media.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "./medicao.mjs";
import { analisarArgumentos, registrar } from "./comum.mjs";

let analisados;
try {
  analisados = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--sintetico", "--asr", "--pasta"]),
    aceitos: "--sintetico <carimbo>, --asr <carimbo>, --pasta <pasta>",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));
const pasta = analisados.valor("--pasta") ?? path.join(aqui, "../dados/robustez");
const [cSint, cAsr] = [analisados.valor("--sintetico"), analisados.valor("--asr")];
if (!cSint || !cAsr) {
  console.error("faltam --sintetico <carimbo> e --asr <carimbo> (o sufixo dos CSV da robustez)");
  process.exit(1);
}
const ler = async (nome) => lerCsv(await readFile(path.join(pasta, nome), "utf8"));
const regimes = {
  sintetico: { acertos: await ler(`robustez-acertos-${cSint}.csv`), perguntas: await ler(`robustez-perguntas-${cSint}.csv`) },
  asr: { acertos: await ler(`robustez-asr-acertos-${cAsr}.csv`), perguntas: await ler(`robustez-asr-perguntas-${cAsr}.csv`) },
};
const METODOS = ["lexical", "vocabulario", "vetorial", "hibrido"];
for (const [nome, r] of Object.entries(regimes)) {
  const tem = new Set(r.acertos.map((a) => a.metodo));
  const faltam = METODOS.filter((m) => !tem.has(m));
  if (faltam.length) {
    console.error(`recusado: a rodada ${nome} nao tem ${faltam.join(", ")}. Rode a robustez com EMB_PROVEDOR=local.`);
    process.exit(1);
  }
}

// WER com a normalizacao do tokenizador (minusculas, sem acento, so letras e
// digitos), mas sem tirar palavra vazia nem curta: erro de ASR em "de" ou "o"
// e erro de palavra mesmo.
const palavras = (t) => String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").split(/[^a-z0-9]+/).filter(Boolean);
function edicoes(a, b) {
  let ant = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    ant = atual;
  }
  return ant[b.length];
}
const media = (xs) => xs.reduce((s, x) => s + x, 0) / xs.length;
function werPorNivel(perguntas) {
  const por = new Map();
  for (const p of perguntas) {
    const ref = palavras(p.pergunta);
    if (!por.has(p.nivel)) por.set(p.nivel, []);
    por.get(p.nivel).push(edicoes(ref, palavras(p.ruidosa)) / ref.length);
  }
  return new Map([...por].map(([n, xs]) => [n, media(xs)]));
}
const wer = { sintetico: werPorNivel(regimes.sintetico.perguntas), asr: werPorNivel(regimes.asr.perguntas) };

// Pareamento, so pela WER.
const NIVEIS_SINT = ["leve", "medio", "pesado"];
const niveisAsr = [...wer.asr.keys()].filter((n) => n !== "limpo");
const pares = NIVEIS_SINT.map((ns) => {
  const alvo = wer.sintetico.get(ns);
  const na = niveisAsr.reduce((m, n) => (Math.abs(wer.asr.get(n) - alvo) < Math.abs(wer.asr.get(m) - alvo) ? n : m));
  return { sintetico: ns, asr: na };
});
console.log("\nWER media (todas as perguntas do dev, contra o texto do gabarito)");
for (const [r, m] of Object.entries(wer)) console.log(`  ${r.padEnd(10)} ` + [...m].map(([n, w]) => `${n} ${(100 * w).toFixed(1)}%`).join("  "));
console.log("pareamento: " + pares.map((p) => `${p.sintetico} -> ${p.asr}`).join(", "));

// Acerto top-5 por pergunta, media das sementes: Map metodo -> Map nivel -> Map id -> taxa.
function taxaPorPergunta(acertos, campo = "top5") {
  const soma = new Map();
  for (const a of acertos) {
    const chave = `${a.metodo}|${a.nivel}|${a.id}`;
    const s = soma.get(chave) ?? [0, 0];
    s[0] += Number(a[campo]);
    s[1]++;
    soma.set(chave, s);
  }
  return (metodo, nivel, id) => {
    const s = soma.get(`${metodo}|${nivel}|${id}`);
    if (!s) throw new Error(`sem acerto para ${metodo} ${nivel} ${id}`);
    return s[0] / s[1];
  };
}
const taxa = { sintetico: taxaPorPergunta(regimes.sintetico.acertos), asr: taxaPorPergunta(regimes.asr.acertos) };
const ids = [...new Set(regimes.sintetico.acertos.map((a) => a.id))];
const idsAsr = new Set(regimes.asr.acertos.map((a) => a.id));
if (ids.length !== idsAsr.size || ids.some((id) => !idsAsr.has(id))) {
  console.error("recusado: as duas rodadas nao medem as mesmas perguntas");
  process.exit(1);
}

// Bootstrap da media, reamostrando perguntas; sorteio com semente fixa para o
// intervalo reproduzir.
function bootstrap(valores, n = 10000, semente = 20261028) {
  let s = semente >>> 0;
  const aleatorio = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
  const medias = [];
  for (let b = 0; b < n; b++) {
    let soma = 0;
    for (let i = 0; i < valores.length; i++) soma += valores[Math.floor(aleatorio() * valores.length)];
    medias.push(soma / valores.length);
  }
  medias.sort((a, b) => a - b);
  return { media: media(valores), baixo: medias[Math.floor(0.025 * n)], alto: medias[Math.floor(0.975 * n)] };
}
const pp = (x) => (100 * x).toFixed(1);
const ic = (b) => `${pp(b.media)} [${pp(b.baixo)}; ${pp(b.alto)}]`;
const medidas = [];

// H4.
console.log("\nH4: dano relativo do vetorial (perda top-5 do vetorial - perda do vocabulario), pp");
const perda = (r, m, nivel, id) => taxa[r](m, "limpo", id) - taxa[r](m, nivel, id);
let h4Acima = 0;
let h4Abaixo = 0;
for (const par of pares) {
  const dano = (r, nivel, id) => perda(r, "vetorial", nivel, id) - perda(r, "vocabulario", nivel, id);
  const d = ids.map((id) => dano("asr", par.asr, id) - dano("sintetico", par.sintetico, id));
  const b = bootstrap(d);
  const dSint = media(ids.map((id) => dano("sintetico", par.sintetico, id)));
  const dAsr = media(ids.map((id) => dano("asr", par.asr, id)));
  if (b.baixo > 0) h4Acima++;
  if (b.alto < 0) h4Abaixo++;
  console.log(`  ${par.sintetico} x ${par.asr}: sintetico ${pp(dSint)}, asr ${pp(dAsr)}, asr - sintetico ${ic(b)}`);
  medidas.push({ metrica: `h4_asr_menos_sintetico_${par.sintetico}_${par.asr}`, total: ids.length, valor: b.media,
    ic: [b.baixo, b.alto] });
}
const h4 = h4Acima >= 2 ? "CONFIRMADA" : h4Abaixo >= 2 ? "REFUTADA" : "INCONCLUSIVA";
console.log(`  H4 ${h4} (IC acima de zero em ${h4Acima} de 3 pares, abaixo em ${h4Abaixo})`);

// H5.
console.log("\nH5: diferenca pareada de top-5 entre metodos (linha - coluna), pp, por regime");
const relacoes = [];
for (const par of pares) {
  for (let i = 0; i < METODOS.length; i++) {
    for (let j = i + 1; j < METODOS.length; j++) {
      const [a, b] = [METODOS[i], METODOS[j]];
      const est = {};
      for (const [r, nivel] of [["sintetico", par.sintetico], ["asr", par.asr]]) {
        est[r] = bootstrap(ids.map((id) => taxa[r](a, nivel, id) - taxa[r](b, nivel, id)));
      }
      relacoes.push({ par, a, b, est });
      console.log(`  ${par.sintetico}/${par.asr} ${a} - ${b}: sintetico ${ic(est.sintetico)}  asr ${ic(est.asr)}`);
    }
  }
}
// "A frente" num regime: IC inteiro de um lado do zero. Contradiz no outro
// regime quando a estimativa pontual la e zero ou do lado oposto.
const sinal = (b) => (b.baixo > 0 ? 1 : b.alto < 0 ? -1 : 0);
let aFrente = 0;
const contradicoes = [];
for (const rel of relacoes) {
  for (const [r, outro] of [["sintetico", "asr"], ["asr", "sintetico"]]) {
    const s = sinal(rel.est[r]);
    if (s === 0) continue;
    aFrente++;
    if (s * rel.est[outro].media <= 0) contradicoes.push(`${rel.par.sintetico}/${rel.par.asr}: ${rel.a} x ${rel.b} a frente no ${r}, nao no ${outro}`);
  }
}
const h5 = aFrente === 0 ? "INCONCLUSIVA" : contradicoes.length ? "CONFIRMADA" : "REFUTADA";
console.log(`  H5 ${h5}: ${aFrente} relacoes "a frente", ${contradicoes.length} sem o mesmo sentido no outro regime`);
for (const c of contradicoes) console.log(`    ${c}`);

for (const [r, m] of Object.entries(wer)) for (const [n, w] of m) medidas.push({ metrica: `wer_${r}_${n}`, valor: w });
medidas.push({ metrica: "h4_pares_ic_acima_de_zero", acertos: h4Acima, total: 3, valor: h4Acima / 3 });
medidas.push({ metrica: "h5_contradicoes", acertos: contradicoes.length, total: aFrente, valor: contradicoes.length });
await registrar("comparar-asr", {
  conjunto: "dev",
  config: { sintetico: cSint, asr: cAsr, pareamento: pares, bootstrap: { n: 10000, semente: 20261028 }, h4, h5 },
  medidas,
});
