// Curva de operacao do manual: constante de massa contra limiar, no DEV.
//   npm run curva
//   npm run curva -- --saida <pasta>       (padrao: dados/curva)
//   EMB_PROVEDOR=local npm run curva -- --hibrido   (busca hibrida, com o servidor de embeddings no ar)
//
// A ablacao mostrou que o fator de massa, cobertos/(cobertos+7), e quem segura
// a recusa: sem ele o manual responde 24/24 e recusa 6/14. O limiar do
// roteador (0.15, config.js) faz o mesmo trabalho pelo outro lado: subir
// qualquer um dos dois recusa mais. Sao duas constantes escolhidas a mao
// para um unico papel, e cada uma foi escolhida com a outra parada. Esta
// ferramenta varre as duas juntas e mostra o ponto atual (7, 0.15) dentro da
// curva, em vez de cada constante defendida sozinha.
//
// O custo e assimetrico: responder pergunta fora de escopo sobre o carro e o
// erro caro, recusar pergunta legitima e o barato (config.js). A tabela de
// custo pondera o primeiro por w e o segundo por 1, para tres valores de w, e
// lista os pontos de menor custo. Esses pontos NAO sao recomendacao: escolher
// o par pelo dev e afinar no dev; o ponto escolhido so vale depois de medido
// na reserva, em marco.
//
// Por padrao, linha de base lexical, sem LLM e sem embeddings. Com --hibrido o
// manual recupera pela fusao por rank e a confianca le o BM25 do trecho
// vencedor (confiancaHeuristica em manual.js); ate 26/10 ela lia o escore da
// fusao e o hibrido nao tinha curva que valesse. Sem o servidor de embeddings
// a ferramenta para em vez de cair para a lexical: coluna lexical rotulada de
// hibrida seria pior que nenhuma. So o dev. Nenhuma chamada de LLM.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { config } from "../src/config.js";
import { carregarVetorial, carregarPorteiro } from "../src/montagem.js";
import { lerCsv, medirCasos, agregar } from "./medicao.mjs";
import { analisarArgumentos, csvCelula, carimboNatal, recusaDoConjunto, quedasDoVetorial, registrar } from "./comum.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a curva mede so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, {
    comValor: new Set(["--saida"]), booleanas: new Set(["--hibrido"]), aceitos: "--saida <pasta>, --hibrido",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (n) => JSON.parse(await readFile(path.join(aqui, "../dados", n), "utf8"));
const indice = await ler(config.indiceArquivo);
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");
const vocabulario = await ler("vocabulario.json");

const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}
const nFora = casos.filter((c) => c.fora_de_escopo === "sim").length;

let vetorial = null;
if (analisados.tem("--hibrido")) {
  vetorial = await carregarVetorial({ log() {}, warn() {} });
  try {
    if (!vetorial) throw new Error("EMB_PROVEDOR nao definido ou sem dados/vetores.json");
    await vetorial.provedor.embutir(["teste"], "query");
  } catch (e) {
    console.error(`--hibrido sem embeddings: ${e.message}. Rode com EMB_PROVEDOR=local e o servidor de embeddings no ar.`);
    process.exit(1);
  }
  // A mesma pergunta e embutida uma vez so: a grade tem 150 pontos e o texto
  // nao muda entre eles.
  const original = vetorial.provedor.embutir.bind(vetorial.provedor);
  const cache = new Map();
  vetorial.provedor.embutir = async (textos, tipo) => {
    const chave = JSON.stringify([tipo, textos]);
    if (!cache.has(chave)) cache.set(chave, await original(textos, tipo));
    return cache.get(chave);
  };
}
// Porteiro de escopo (PORTEIRO=embeddings): entra no dominio do manual como no
// servidor. A resposta dele nao depende da constante nem do limiar, entao cada
// pergunta e avaliada uma vez so.
const porteiro = await carregarPorteiro({ log() {}, warn() {} });
if (porteiro) {
  const avaliar = porteiro.avaliar.bind(porteiro);
  const feitas = new Map();
  porteiro.avaliar = async (pergunta) => {
    if (!feitas.has(pergunta)) feitas.set(pergunta, await avaliar(pergunta));
    return feitas.get(pergunta);
  };
}
const metodo = vetorial ? `hibrido (${vetorial.dados.modelo})` : "linha de base lexical";

// null = sem o fator de massa (a linha "sem massa" da ablacao), o limite de
// constante tendendo a zero na escala da proporcao.
const CONSTANTES = [1, 2, 3, 5, 7, 10, 15, 20, 30, null];
const LIMIARES = Array.from({ length: 15 }, (_, i) => Math.round((0.05 + i * 0.025) * 1000) / 1000);
const PESOS = [1, 3, 5, 10];
// O ponto atual e o do config: a constante de massa padrao e o limiar em uso.
const ATUAL = { constante: 7, limiar: config.limiarConfianca };

// O roteador le config.limiarConfianca a cada pergunta; mudar o objeto aqui
// muda o limiar so desta execucao. O valor original volta no fim.
const limiarOriginal = config.limiarConfianca;
const pontos = [];
const manuais = [];
for (const constante of CONSTANTES) {
  const chaves = { ...(constante === null ? { massa: false } : { constanteMassa: constante }), porteiro };
  const manual = criarDominioManual(indice, null, vocabulario, vetorial, chaves);
  manuais.push(manual);
  const roteador = criarRoteador([
    criarDominioSimbolos(catalogo, aparencias, orientacoes),
    manual,
  ], "especificidade");
  for (const limiar of LIMIARES) {
    config.limiarConfianca = limiar;
    const ag = agregar(await medirCasos(roteador, casos));
    // Erro caro: fora de escopo respondida. Erro barato: pergunta legitima
    // roteada errado (recusada ou mandada ao dominio errado).
    const foraRespondida = nFora - ag.recusa.acertos;
    const legitimaErrada = (ag.roteamento.total - ag.roteamento.acertos) - foraRespondida;
    pontos.push({ constante, limiar, ag, foraRespondida, legitimaErrada });
  }
}
config.limiarConfianca = limiarOriginal;

// Conferir o vetorial so no comeco nao basta: se o servidor de embeddings cair
// no meio da grade, a queda e silenciosa e a coluna viraria lexical rotulada
// de hibrida (o defeito da bancada de latencia de 31/10).
const quedas = quedasDoVetorial(manuais);
if (vetorial && quedas > 0) {
  console.error(`--hibrido: ${quedas} buscas vetoriais cairam para a lexical durante a grade. Curva descartada.`);
  process.exit(1);
}

const nomeK = (k) => (k === null ? "sem" : String(k));
const ehAtual = (p) => p.constante === ATUAL.constante && p.limiar === ATUAL.limiar;
const atualDe = () => pontos.find(ehAtual);
console.log(`\nCURVA DE OPERACAO no dev, ${casos.length} perguntas, ${metodo}, sem LLM`);
console.log(`celula: manual roteado/${pontos[0].ag.manual.total}  recusa/${nFora}; [ ] marca o ponto atual (constante ${ATUAL.constante}, limiar ${ATUAL.limiar})\n`);
const larg = 9;
console.log("const".padEnd(6) + LIMIARES.map((l) => String(l).padEnd(larg)).join(""));
for (const k of CONSTANTES) {
  const linha = pontos.filter((p) => p.constante === k).map((p) => {
    const c = `${p.ag.manual.acertos}/${p.ag.recusa.acertos}`;
    return (ehAtual(p) ? `[${c}]` : c).padEnd(larg);
  });
  console.log(nomeK(k).padEnd(6) + linha.join(""));
}

// Fronteira: para cada numero de recusas certas, o maximo de manual roteado e
// os pares que o atingem. Se pares de constantes diferentes caem no mesmo
// ponto da fronteira, as duas constantes estao fazendo o mesmo trabalho.
console.log("\nfronteira (recusa certa: maximo de manual roteado, em quais pares constante/limiar)");
for (let r = 0; r <= nFora; r++) {
  const comR = pontos.filter((p) => p.ag.recusa.acertos === r);
  if (comR.length === 0) continue;
  const max = Math.max(...comR.map((p) => p.ag.manual.acertos));
  // So entra quem nao e dominado por ponto com mais recusa e manual igual ou maior.
  if (pontos.some((p) => p.ag.recusa.acertos > r && p.ag.manual.acertos >= max)) continue;
  const pares = comR.filter((p) => p.ag.manual.acertos === max).map((p) => `${nomeK(p.constante)}/${p.limiar}${ehAtual(p) ? "*" : ""}`);
  console.log(`  recusa ${r}/${nFora}: manual ${max}/${pontos[0].ag.manual.total} em ${pares.join(" ")}`);
}
const dominam = pontos.filter((p) => !ehAtual(p) && p.ag.recusa.acertos >= atualDe().ag.recusa.acertos
  && p.ag.manual.acertos >= atualDe().ag.manual.acertos
  && (p.ag.recusa.acertos > atualDe().ag.recusa.acertos || p.ag.manual.acertos > atualDe().ag.manual.acertos));
console.log(`pontos que dominam o atual (recusa e manual iguais ou maiores, um deles maior): ${dominam.length ? dominam.map((p) => `${nomeK(p.constante)}/${p.limiar} (${p.ag.manual.acertos}/${p.ag.recusa.acertos})`).join(" ") : "nenhum"}`);

console.log(`\ncusto = w x (fora de escopo respondida, de ${nFora}) + (legitima roteada errado, de ${casos.length - nFora})`);
const atual = atualDe();
for (const w of PESOS) {
  const custo = (p) => w * p.foraRespondida + p.legitimaErrada;
  const minimo = Math.min(...pontos.map(custo));
  const melhores = pontos.filter((p) => custo(p) === minimo);
  console.log(`w=${w}: atual custa ${custo(atual)} (${atual.foraRespondida} fora respondidas, ${atual.legitimaErrada} legitimas erradas); minimo ${minimo} em ${melhores.length} ponto(s): `
    + melhores.slice(0, 6).map((p) => `(${nomeK(p.constante)}, ${p.limiar}: ${p.foraRespondida} fora, ${p.legitimaErrada} legit)`).join(" ")
    + (melhores.length > 6 ? " ..." : ""));
}
console.log("\nPontos de menor custo NAO sao recomendacao: escolher pelo dev e afinar no dev. So valem medidos na reserva, em marco.");

const cab = ["constante", "limiar", "roteamento_acertos", "manual_acertos", "manual_total", "simbolos_acertos",
  "recusa_acertos", "recusa_total", "pagina_fixa_acertos", "pagina_fixa_total", "fora_respondida", "legitima_errada", "atual"];
const linhas = pontos.map((p) => [nomeK(p.constante), p.limiar, p.ag.roteamento.acertos, p.ag.manual.acertos, p.ag.manual.total,
  p.ag.simbolos.acertos, p.ag.recusa.acertos, p.ag.recusa.total, p.ag.paginaExataFixa.acertos, p.ag.paginaExataFixa.total,
  p.foraRespondida, p.legitimaErrada, ehAtual(p)]);
const pasta = analisados.valor("--saida") ?? path.join(aqui, "../dados/curva");
await mkdir(pasta, { recursive: true });
const arquivo = path.join(pasta, `curva-${vetorial ? "hibrido-" : ""}${carimboNatal()}.csv`);
await writeFile(arquivo, [cab, ...linhas].map((l) => l.map(csvCelula).join(",")).join("\n") + "\n", "utf8");
console.log(`\ngravado em ${path.relative(process.cwd(), arquivo) || arquivo}`);

// Registro: a linha da constante 7 (a da regra de 26/10) e o custo com w = 10
// de cada limiar, para a tabela de afirmacoes citar linha e nao CSV.
const linha7 = pontos.filter((p) => p.constante === 7);
const medidas = [];
for (const p of linha7) {
  const k = `k7/limiar_${p.limiar}`;
  medidas.push({ metrica: `${k}/manual`, acertos: p.ag.manual.acertos, total: p.ag.manual.total, valor: p.ag.manual.acertos / p.ag.manual.total });
  medidas.push({ metrica: `${k}/recusa`, acertos: p.ag.recusa.acertos, total: p.ag.recusa.total, valor: p.ag.recusa.acertos / p.ag.recusa.total });
  medidas.push({ metrica: `${k}/custo_w10`, valor: 10 * p.foraRespondida + p.legitimaErrada });
}
await registrar("curva", { conjunto: "dev", config: { metodo, quedas_do_vetorial: vetorial ? quedas : null, limiares: LIMIARES }, medidas });
