// Mede a fronteira entre fundamentacao e latencia: para cada estrategia de
// contexto, o que chega ao prompt (pagina certa, cobertura) contra o tempo ate
// o primeiro token.
//   npm run contexto                                   (provedor local, todas as estrategias)
//   npm run contexto -- --provedor groq                (mesmas estrategias na nuvem)
//   npm run contexto -- --estrategias trechos-4,trechos-1 --max 5
//   npm run contexto -- --semente 7 --limite-ms 120000 --pausa-ms 2000
//   npm run contexto -- --provedor groq --modelo allam-2-7b             (outro modelo so nesta rodada)
//   npm run contexto -- --provedor groq --modelo qwen/qwen3.8-27b --raciocinio none   (preview, pode sair)
//   npm run contexto -- --provedor groq --modelo openai/gpt-oss-20b --raciocinio low   (modelo de raciocinio)
// O llama-3.1-8b-instant e o llama-3.3-70b-versatile responderam 404 para a chave do
// projeto em 25/10/2026; quais modelos existem depende do plano da chave.
//   npm run contexto -- --saida <pasta>                (padrao: dados/latencia)
//
// So o conjunto DEV do gabarito. A reserva nunca e lida. Monta o dominio do
// manual como o servidor de hoje (indice + vocabulario, sem vetorial) so para
// recuperar os achados; o prompt vem de dominios/contexto-manual.js.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarExpansor } from "../src/busca/vocabulario.js";
import { criarLLM } from "../src/provedores/llm.js";
import { ESTRATEGIAS } from "../src/dominios/contexto-manual.js";
import { medir, resumirPorEstrategia, csvDe, normalizarEstrategias, nomeDoArquivo, REPETICOES_429 } from "./contexto-nucleo.mjs";
import { analisarArgumentos, dataNatal } from "./comum.mjs";

const args = process.argv.slice(2);
if (args.some((a) => a.toLowerCase() === "reserva")) {
  console.error("recusado: a medicao de contexto usa so o conjunto dev; a reserva fica intocada.");
  process.exit(1);
}
const COM_VALOR = new Set(["--provedor", "--estrategias", "--max", "--semente", "--limite-ms", "--pausa-ms", "--saida", "--modelo",
  "--raciocinio"]);
let analisados;
try {
  analisados = analisarArgumentos(args, {
    comValor: COM_VALOR, aceitos: [...COM_VALOR].map((a) => `${a} <valor>`).join(", "),
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const opcao = (nome) => analisados.valor(nome);
const inteiro = (nome, padrao, minimo) => {
  const bruto = opcao(nome);
  if (bruto === null) return padrao;
  const v = Number(bruto);
  if (!(Number.isInteger(v) && v >= minimo)) { console.error(`${nome} invalido: ${bruto}`); process.exit(1); }
  return v;
};
const maximo = inteiro("--max", null, 1);
const semente = inteiro("--semente", 20261025, 0);
const limiteMs = inteiro("--limite-ms", 120000, 1);
const pausaMs = inteiro("--pausa-ms", 0, 0);
const nomeProvedor = opcao("--provedor") ?? "local";
let estrategias;
try {
  estrategias = normalizarEstrategias(opcao("--estrategias") ? opcao("--estrategias").split(",").map((x) => x.trim()) : ESTRATEGIAS);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

// Valor vazio seria lido como "sem opcao" e mediria o modelo padrao em silencio.
const modeloPedido = opcao("--modelo")?.trim();
if (modeloPedido === "") {
  console.error("falta o nome do modelo em --modelo");
  process.exit(1);
}

// Mesma guarda do --modelo: vazio cairia no raciocinio padrao sem avisar.
const raciocinioPedido = opcao("--raciocinio")?.trim();
if (raciocinioPedido === "") {
  console.error("falta o nivel de raciocinio em --raciocinio");
  process.exit(1);
}

// "nenhum" nao e valor do provedor: iria literal em reasoning_effort e seria recusado.
if (raciocinioPedido?.toLowerCase() === "nenhum") {
  console.error("use --raciocinio none para pedir ao provedor que desligue o raciocinio; com --modelo e sem --raciocinio o campo ja nao vai");
  process.exit(1);
}

let llm;
try {
  llm = criarLLM(nomeProvedor, { modelo: modeloPedido, raciocinio: raciocinioPedido });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const lerJson = async (rel) => JSON.parse(await readFile(new URL(rel, import.meta.url), "utf8"));
const indice = await lerJson("../dados/indice.json");
const vocabulario = await lerJson("../dados/vocabulario.json");
const manual = criarDominioManual(indice, llm, vocabulario, null);
const expansor = criarExpansor(vocabulario);

const gabarito = lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
let casos = gabarito.filter((c) => c.conjunto === "dev" && c.dominio_esperado === "manual" && c.fora_de_escopo === "nao");
const totalElegivel = casos.length;
if (maximo !== null) casos = casos.slice(0, maximo);

const agora = new Date();
console.log(`contexto: ${casos.length} de ${totalElegivel} perguntas dev do manual, ${estrategias.length} estrategias, ` +
  `provedor ${llm.nome}, modelo ${llm.modelo}, semente ${semente}, ${dataNatal(agora)}`);

let linhas;
let repeticoesAquecimento = 0;
try {
  linhas = await medir({
    casos, recuperar: (p, k) => manual.recuperar(p, k), llm, provedor: llm.nome, modelo: llm.modelo,
    estrategias, semente, expansor, limiteMs, pausaMs,
    aoAquecimento: (a) => { repeticoesAquecimento = a.repeticoes; },
    aoEspera: ({ ms, repeticao }) => console.log(`limite de taxa (429): espera de ${Math.round(ms / 1000)} s, repeticao ${repeticao} de ${REPETICOES_429}`),
    aoLinha: (l) => console.log(`${l.caso} ${l.estrategia}: ` + (l.erro ? `ERRO ${l.erro}` :
      `ttft ${Math.round(l.ttft_ms)} ms, tokens ${l.tokens_prompt ?? "nao informado pelo provedor"}`)),
  });
} catch (e) {
  // Aquecimento que falha: sem CSV, sem numero que parece valido (ver medir()).
  console.error(e.aquecimentoFalhou ? e.message : `medicao interrompida: ${e.message}`);
  process.exit(1);
}

// --saida existe para os testes nao sujarem a pasta das medidas reais.
const pasta = opcao("--saida") ? path.resolve(opcao("--saida")) : fileURLToPath(new URL("../dados/latencia/", import.meta.url));
await mkdir(pasta, { recursive: true });
const arquivo = path.join(pasta, nomeDoArquivo(llm.nome, llm.modelo, agora, llm.raciocinio));
await writeFile(arquivo, csvDe(linhas));

console.log("");
console.log(`provedor ${llm.nome} | modelo ${llm.modelo} | raciocinio ${llm.raciocinio || "nenhum"} | semente ${semente} | ${dataNatal(agora)}` +
  (repeticoesAquecimento > 0 ? ` | repeticoes do aquecimento por limite de taxa ${repeticoesAquecimento}` : "") +
  (casos.length < totalElegivel ? " | AMOSTRA, nao o conjunto inteiro" : ""));
for (const l of resumirPorEstrategia(linhas, estrategias)) console.log(l);
console.log(`\ncsv: ${arquivo}`);
process.exit(linhas.some((l) => !l.erro && l.ttft_ms !== null) ? 0 : 1);
