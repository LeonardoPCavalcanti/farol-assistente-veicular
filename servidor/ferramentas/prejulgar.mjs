// Dois juizes automaticos sobre o mesmo arquivo congelado, lacrados.
//   node --env-file=.env ferramentas/prejulgar.mjs --congelado dados/julgamento/respostas-dev-<carimbo>.json
//   ... --juiz a|b|ambos     (padrao ambos)
//   ... --pausa-ms 20000     (pausa entre chamadas: 8.000 tokens/min e 1.000 pedidos/dia na Groq)
//   ... --max 2              (amostra)
//   ... --saida <pasta>      (padrao: dados/julgamento/lacrado, fora do git)
//   ... --juiz a4            (quatro desfechos, linha de base sem recuperacao;
//                             nao entra em "ambos")
//   ... --juiz a5            (cinco desfechos, rodada 2: incompleta separada)
//   ... --so-manual          (so as 24 do manual dentro do escopo: as que a
//                             linha de base responde)
//   ... --juiz x             (execucao, rodada 3: so as 15 de "como" e "onde",
//                             com ou sem --so-manual)
//   ... --juiz c             (conclusao falsa, rodada 4: as mesmas 15)
//
// Juiz A openai/gpt-oss-120b (familia do gerador, maior), metodo rubrica e
// veredito; juiz B qwen/qwen3.8-27b (outra familia), metodo afirmacoes
// conferidas uma a uma. Prompts em julgamento.mjs. Classe fora das cinco e
// refeita uma vez e depois marcada invalida.
//
// LACRADO: o terminal nunca mostra a classe, e o arquivo fica numa pasta que o
// O autor so abre depois de julgar. Um rotulo visto antes contamina o julgamento
// humano, e o kappa autor x juiz passaria a medir o quanto ele concordou com o
// que leu.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { criarLLM } from "../src/provedores/llm.js";
import { versaoDoCodigo } from "../src/banco/versao.js";
import { analisarArgumentos } from "./comum.mjs";
import { prejulgar, JUIZES, JUIZ_LINHA_DE_BASE, JUIZ_LINHA_DE_BASE_R2, JUIZ_EXECUCAO, JUIZ_CONCLUSAO, PERGUNTAS_DE_ACAO, lerJson }
  from "./julgamento.mjs";

let analisados;
try {
  analisados = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--congelado", "--juiz", "--max", "--pausa-ms", "--saida"]),
    booleanas: new Set(["--so-manual"]),
    aceitos: "--congelado <arquivo>, --juiz a|b|a4|a5|x|ambos, --max <n>, --pausa-ms <ms>, --saida <pasta>, --so-manual",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const opcao = (n) => analisados.valor(n);
if (!opcao("--congelado")) {
  console.error("falta --congelado <arquivo de respostas congeladas>");
  process.exit(1);
}
const qual = (opcao("--juiz") ?? "ambos").toLowerCase();
if (!["a", "b", "a4", "a5", "x", "c", "ambos"].includes(qual)) {
  console.error(`--juiz invalido: ${opcao("--juiz")}. Aceitos: a, b, a4, a5, x, c, ambos.`);
  process.exit(1);
}
const maximo = opcao("--max") === null ? null : Number(opcao("--max"));
const pausaMs = Number(opcao("--pausa-ms") ?? 0);
if (maximo !== null && !(Number.isInteger(maximo) && maximo > 0)) {
  console.error(`--max invalido: ${opcao("--max")}`);
  process.exit(1);
}
if (!(Number.isFinite(pausaMs) && pausaMs >= 0)) {
  console.error(`--pausa-ms invalido: ${opcao("--pausa-ms")}`);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const arquivoCongelado = path.resolve(opcao("--congelado"));
const congelado = await lerJson(arquivoCongelado, null);
if (!congelado || !Array.isArray(congelado.respostas)) {
  console.error(`${arquivoCongelado} nao existe ou nao e um arquivo de respostas congeladas.`);
  process.exit(1);
}
const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
const gabaritoPorId = new Map(gabarito.map((c) => [c.id, c]));
const pasta = opcao("--saida") ? path.resolve(opcao("--saida")) : path.join(aqui, "../dados/julgamento/lacrado");
const nome = path.basename(arquivoCongelado);

const escolhidos = qual === "ambos" ? [JUIZES.a, JUIZES.b] : qual === "a4" ? [JUIZ_LINHA_DE_BASE]
  : qual === "a5" ? [JUIZ_LINHA_DE_BASE_R2] : qual === "x" ? [JUIZ_EXECUCAO] : qual === "c" ? [JUIZ_CONCLUSAO] : [JUIZES[qual]];
let juizes;
try {
  juizes = escolhidos.map((juiz) => ({
    juiz,
    llm: criarLLM("groq", { modelo: juiz.modelo, raciocinio: juiz.raciocinio }),
    arquivo: path.join(pasta, `juiz-${juiz.nome}-${nome}`),
  }));
} catch (e) {
  console.error(`${e.message}`);
  process.exit(1);
}

console.log(`prejulgando ${nome} com ${escolhidos.map((j) => `${j.nome}=${j.modelo}`).join(", ")}` +
  (maximo !== null ? `, --max ${maximo}` : "") + (pausaMs > 0 ? `, pausa ${pausaMs} ms` : ""));
console.log(`saida lacrada em ${pasta} (o terminal nao mostra classe)`);

let estados;
try {
  estados = await prejulgar({
    respostas: qual === "x" || qual === "c"
      ? congelado.respostas.filter((r) => PERGUNTAS_DE_ACAO.includes(r.id))
      : analisados.tem("--so-manual")
        ? congelado.respostas.filter((r) => gabaritoPorId.get(r.id)?.dominio_esperado === "manual"
          && gabaritoPorId.get(r.id)?.fora_de_escopo !== "sim")
        : congelado.respostas,
    gabaritoPorId, juizes, nomeCongelado: nome,
    commit: versaoDoCodigo(), pausaMs, max: maximo,
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
let faltam = 0;
for (const [i, e] of estados.entries()) {
  const v = Object.values(e.julgamentos);
  const erros = v.filter((x) => !x.classe).length;
  const cortadas = v.filter((x) => x.classe === "invalida" && x.cortada).length;
  const invalidas = v.filter((x) => x.classe === "invalida" && !x.cortada).length;
  faltam += erros + cortadas;
  console.log(`juiz ${e.juiz}: ${v.length - erros - cortadas} com veredito (${invalidas} fora das cinco classes), ` +
    `${cortadas} cortadas por maxTokens, ${erros} com erro -> ${juizes[i].arquivo}`);
}
if (estados.parado) {
  console.error(estados.parado);
  process.exit(1);
}
if (faltam) {
  console.log("rode o mesmo comando de novo para refazer so as que ficaram com erro.");
  process.exit(1);
}
process.exit(0);
