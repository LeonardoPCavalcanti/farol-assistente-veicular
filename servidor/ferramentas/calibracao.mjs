// Confianca calibrada contra a heuristica (plano de 28/10/2026, trilha 3).
//   node ferramentas/calibracao.mjs
//   node ferramentas/calibracao.mjs --transcricoes <arquivo>   (H6 sob ASR real)
//
// Alvo objetivo, sem julgamento humano: "a pagina do primeiro trecho do
// dominio manual esta entre as canonicas". Entram as perguntas de manual com
// fonte canonica (1 ou 0 pelo acerto) e as fora de escopo (0 sempre: qualquer
// citacao e errada). As de simbolo ficam fora: a pagina delas vem do catalogo,
// nao da confianca que se quer calibrar.
//
// Features, as que o dominio ja calcula: cobertura, bm25 do vencedor, termos
// cobertos (a massa, em peso de IDF), trechos com escore positivo e termos da
// pergunta. A regressao, a validacao deixa-um-fora e o bootstrap rodam em
// calibracao.py (scikit-learn da .venv-asr); aqui so se extrai e se registra.
//
// Busca offline: lexical com vocabulario, sem LLM, no limiar do config. So o
// dev. Comparacao, nao substituicao: nada disto muda o roteador.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDominioManual, criarBuscaManual, confiancaHeuristica } from "../src/dominios/manual.js";
import { tokenizar } from "../src/busca/lexical.js";
import { lerCsv } from "./medicao.mjs";
import { config } from "../src/config.js";
import { analisarArgumentos, carimboNatal, recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a calibracao treina e valida so no dev; a reserva e o holdout do marco, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, { comValor: new Set(["--transcricoes"]), aceitos: "--transcricoes <arquivo>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (n) => JSON.parse(await readFile(path.join(aqui, "../dados", n), "utf8"));
const indice = await ler("indice.json");
const vocabulario = await ler("vocabulario.json");
const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const comCanonica = (c) => c.fonte_canonica && c.fonte_canonica !== "a confirmar";
const amostra = casos.filter((c) => (c.dominio_esperado === "manual" && comCanonica(c)) || c.fora_de_escopo === "sim");
if (amostra.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}

const dominio = criarDominioManual(indice, null, vocabulario, null);
const busca = criarBuscaManual(indice, vocabulario, null);
const lexical = busca.indiceLexical;
const idf = (t) => lexical.idf(t);
const CONSTANTE = 7; // a do dominio; a curva de 26/10 mostrou que e substituivel
const paginasDe = (s) => [...String(s).matchAll(/\d+/g)].map((m) => +m[0]);

// A mesma conta do dominio (manual.js), aberta nas partes. A cobertura com
// massa e p * c / (c + 7); com a massa desligada sai so p, e dai c.
async function linha(caso, pergunta) {
  const achados = await dominio.recuperar(pergunta, 4);
  const termos = tokenizar(pergunta).length;
  if (achados.length === 0) {
    return { id: caso.id, y: 0, cobertura: 0, bm25: 0, cobertos: 0, trechos: 0, termos, heuristica: 0 };
  }
  const texto = achados[0].texto;
  const cobertura = busca.expansor.cobertura(pergunta, texto, idf, { massa: true, constanteMassa: CONSTANTE });
  const proporcao = busca.expansor.cobertura(pergunta, texto, idf, { massa: false });
  const m = proporcao > 0 ? cobertura / proporcao : 0;
  const cobertos = m < 1 ? (CONSTANTE * m) / (1 - m) : 0;
  const acertou = caso.fora_de_escopo !== "sim" && paginasDe(caso.fonte_canonica).includes(achados[0].pagina);
  return {
    id: caso.id, y: acertou ? 1 : 0, cobertura, bm25: achados[0].bm25, cobertos,
    trechos: busca.lexical(pergunta, indice.trechos.length).length, termos,
    heuristica: confiancaHeuristica({ cobertura, bm25: achados[0].bm25 }),
  };
}

const limpo = [];
for (const c of amostra) limpo.push(await linha(c, c.pergunta));

const asr = {};
const arquivoAsr = analisados.valor("--transcricoes");
if (arquivoAsr) {
  const t = JSON.parse(await readFile(path.resolve(arquivoAsr), "utf8"));
  const porId = new Map(amostra.map((c) => [c.id, c]));
  for (const tr of t.transcricoes) {
    if (tr.condicao === "limpo" || !porId.has(tr.id)) continue;
    (asr[tr.condicao] ??= []).push(await linha(porId.get(tr.id), tr.texto));
  }
  for (const [nivel, ls] of Object.entries(asr)) {
    const esperado = amostra.length * new Set(t.transcricoes.filter((x) => x.condicao === nivel).map((x) => x.semente)).size;
    if (ls.length !== esperado) {
      console.error(`recusado: ${nivel} tem ${ls.length} linhas, esperado ${esperado}. Arquivo de transcricoes incompleto.`);
      process.exit(1);
    }
  }
}

const pasta = path.join(aqui, "../dados/calibracao");
await mkdir(pasta, { recursive: true });
const carimbo = carimboNatal();
const entrada = path.join(pasta, `entrada-${carimbo}.json`);
const saida = path.join(pasta, `calibracao-${carimbo}.json`);
await writeFile(entrada, JSON.stringify({ limiar: config.limiarConfianca, w: 10, limpo, asr }), "utf8");

const python = path.join(aqui, ".venv-asr/Scripts/python.exe");
const r = spawnSync(python, [path.join(aqui, "calibracao.py"), entrada, saida], { stdio: "inherit", windowsHide: true });
if (r.error || r.status !== 0) {
  console.error(r.error ? `nao subiu o Python da .venv-asr (${r.error.message})` : `calibracao.py saiu com ${r.status}`);
  process.exit(1);
}
const res = JSON.parse(await readFile(saida, "utf8"));
const n = limpo.length;
await registrar("calibracao", {
  conjunto: "dev",
  config: { carimbo, n, positivos: limpo.filter((l) => l.y).length, limiar: config.limiarConfianca, w: 10,
    features: res.features, modelo: res.modelo, h6: res.h6 },
  medidas: [
    ...Object.entries(res.limpo).flatMap(([nome, m]) => [
      { metrica: `${nome}/auc`, total: n, valor: m.auc },
      { metrica: `${nome}/brier`, total: n, valor: m.brier },
      { metrica: `${nome}/custo_w10`, total: n, valor: m.custo },
    ]),
    { metrica: "logistica_menos_heuristica/auc", total: n, valor: res.diferenca_auc.media, ic: [res.diferenca_auc.baixo, res.diferenca_auc.alto] },
    ...Object.entries(res.asr ?? {}).flatMap(([nivel, m]) => Object.entries(m).filter(([, v]) => Number.isFinite(v))
      .map(([nome, v]) => ({ metrica: `${nivel}/${nome}`, valor: v }))),
  ],
});
