// Concordancia entre os juizes, e deles com o autor.
//   node ferramentas/concordancia.mjs --congelado dados/julgamento/respostas-dev-<carimbo>.json
//   ... --avaliador leo        (quando o arquivo humano tem mais de um avaliador)
//   ... --lacrado <pasta>      (padrao: dados/julgamento/lacrado)
//   ... --amostra 20 --semente 7   (sorteia as perguntas que o autor julga; nao le os juizes)
//
// Sem o julgamento humano do congelado (julgamentos-<nome>.json, ao lado dele,
// gravado pelo console com RESPOSTAS_CONGELADAS), imprime so kappa, concordancia
// e contagens de A x B, nunca um rotulo nem um id por pergunta. Com ele, autor x A,
// autor x B, a direcao da discordancia de cada juiz (acima ou abaixo do autor, com
// teste do sinal) e a lista das discordancias, so das perguntas que o autor ja
// julgou. A direcao de A x B nao sai antes do julgamento: mesmo agregada, diria
// ao autor para que lado os juizes pendem.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { caminhoDosJulgamentos } from "../src/banco/julgamentos.js";
import { analisarArgumentos } from "./comum.mjs";
import { relatorio, sortear, lerJson } from "./julgamento.mjs";

let analisados;
try {
  analisados = analisarArgumentos(process.argv.slice(2), {
    comValor: new Set(["--congelado", "--avaliador", "--lacrado", "--amostra", "--semente"]),
    aceitos: "--congelado <arquivo>, --avaliador <nome>, --lacrado <pasta>, --amostra <n> --semente <s>",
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
const arquivoCongelado = path.resolve(opcao("--congelado"));
const congelado = await lerJson(arquivoCongelado, null);
if (!congelado || !Array.isArray(congelado.respostas)) {
  console.error(`${arquivoCongelado} nao existe ou nao e um arquivo de respostas congeladas.`);
  process.exit(1);
}
const nome = path.basename(arquivoCongelado);

// Amostra antes de abrir qualquer arquivo de juiz: o sorteio olha so os ids.
if (opcao("--amostra") !== null || opcao("--semente") !== null) {
  if (opcao("--amostra") === null || opcao("--semente") === null) {
    console.error("--amostra e --semente vao juntas, para o sorteio poder ser refeito.");
    process.exit(1);
  }
  const ids = congelado.respostas.filter((r) => !r.erro).map((r) => r.id);
  let escolhidos;
  try {
    escolhidos = sortear(ids, Number(opcao("--amostra")), opcao("--semente"));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log(`amostra de ${escolhidos.length} de ${ids.length} perguntas de ${nome}, semente ${opcao("--semente")}:`);
  console.log(escolhidos.join(" "));
  process.exit(0);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const lacrado = opcao("--lacrado") ? path.resolve(opcao("--lacrado")) : path.join(aqui, "../dados/julgamento/lacrado");
const juizA = await lerJson(path.join(lacrado, `juiz-a-${nome}`), null);
const juizB = await lerJson(path.join(lacrado, `juiz-b-${nome}`), null);
const humano = await lerJson(caminhoDosJulgamentos(arquivoCongelado), null);
if (!juizA || !juizB) {
  console.error(`faltam os juizes em ${lacrado}: ${!juizA ? "A " : ""}${!juizB ? "B" : ""}. Rode prejulgar.mjs antes.`);
  process.exit(1);
}
try {
  for (const l of relatorio({ respostas: congelado.respostas, juizA, juizB, humano, avaliador: opcao("--avaliador") })) {
    console.log(l);
  }
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
