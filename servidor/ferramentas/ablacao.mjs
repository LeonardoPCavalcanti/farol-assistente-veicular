// Ablacao: quanto cada fator do escore contribui, medido no gabarito DEV.
//   npm run ablacao
//   npm run ablacao -- --saida <pasta>     (padrao: dados/ablacao)
//
// Roda a configuracao completa, depois cada chave desligada sozinha e por fim
// todas desligadas, e mede o mesmo que o avaliar (com a mesma conta, de
// ferramentas/medicao.mjs). Cada chave desligada volta ao comportamento que o
// comentario do fator descreve como o anterior a ele; ver criarDominioSimbolos
// e criarDominioManual.
//
// So o dev. A ablacao e ferramenta de afinar: rodar na reserva seria olhar a
// reserva para decidir, e "tudo" contem a reserva.
//
// Sempre a linha de base lexical, sem LLM e sem embeddings, ainda que
// EMB_PROVEDOR esteja no ambiente: a fusao por rank descalibra a confianca
// heuristica (ver manual.js), e a ablacao mediria a fusao em vez dos fatores.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { config } from "../src/config.js";
import { lerCsv, medirCasos, agregar } from "./medicao.mjs";
import { analisarArgumentos, csvCelula, carimboNatal, recusaDoConjunto, registrar } from "./comum.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a ablacao mede so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, { comValor: new Set(["--saida"]), aceitos: "--saida <pasta>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const ler = async (n) => JSON.parse(await readFile(path.join(aqui, "../dados", n), "utf8"));
const indice = await ler("indice.json");
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");
const vocabulario = await ler("vocabulario.json");

const TODOS = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
const casos = TODOS.filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}

// O vocabulario nao e chave de construtor. Desligado, ele vira um vocabulario
// VAZIO, nao null: com null o manual troca a formula da confianca inteira pela
// contagem simples (sem idf, sem massa, sem credito de sinonimo), e a linha
// mediria quatro fatores juntos. Medido na revisao de 26/10: null dava recusa
// 1/14, o mesmo numero de vazio + sem idf + sem massa, e o vocabulario sozinho
// (vazio) dava 12/14. Vazio tira so a expansao e o sinonimo.
const VAZIO = { expansoes: {} };
const DESLIGADAS = {
  aparencia: false, corMultiplicativa: false, coringa: false, idf: false, coberturaIdf: false, massa: false,
};
// Notas que viajam com a linha, no CSV e no terminal, para a tabela nao ser
// citada sem a ressalva.
const NOTA_COR = "desligada, simbolo da cor citada sem nenhum termo casado entra no ranking com 4";
const NOTA_IDF_SO = "constante de massa 7 foi escolhida na escala do IDF; esta linha nao isola o IDF";
const NOTA_IDF_MASSA = "idf aqui e o da cobertura do manual (coberturaIdf); o idf dos simbolos fica ligado";
const CONFIGURACOES = [
  { nome: "completa", vocabulario: true, chaves: {} },
  { nome: "sem vocabulario", vocabulario: false, chaves: {} },
  { nome: "sem aparencia", vocabulario: true, chaves: { aparencia: false } },
  { nome: "sem corMultiplicativa", vocabulario: true, chaves: { corMultiplicativa: false }, nota: NOTA_COR },
  { nome: "sem coringa", vocabulario: true, chaves: { coringa: false } },
  { nome: "sem idf", vocabulario: true, chaves: { idf: false } },
  { nome: "sem coberturaIdf", vocabulario: true, chaves: { coberturaIdf: false }, nota: NOTA_IDF_SO },
  { nome: "sem massa", vocabulario: true, chaves: { massa: false } },
  { nome: "sem idf e sem massa", vocabulario: true, chaves: { coberturaIdf: false, massa: false }, nota: NOTA_IDF_MASSA },
  { nome: "todas desligadas", vocabulario: false, chaves: DESLIGADAS },
];

// Mesma ordem e mesmos nomes do avaliar, para a tabela se ler ao lado dele,
// mais as duas de pagina com denominador fixo.
const METRICAS = [
  ["roteamento", "rot"],
  ["simbolos", "rot simb"],
  ["manual", "rot man"],
  ["recusa", "recusa"],
  ["simbolo", "ident"],
  ["paginaExata", "pag"],
  ["paginaPerto", "pag+-2"],
  ["paginaExataFixa", "pag fixo"],
  ["paginaPertoFixa", "pag+-2 fixo"],
  ["estabilidade", "estab"],
];

const medidas = [];
for (const cfg of CONFIGURACOES) {
  const roteador = criarRoteador([
    criarDominioSimbolos(catalogo, aparencias, orientacoes, cfg.chaves),
    criarDominioManual(indice, null, cfg.vocabulario ? vocabulario : VAZIO, null, cfg.chaves),
  ], "especificidade");
  const ag = agregar(await medirCasos(roteador, casos));
  medidas.push({ cfg, ag });
}

const completa = medidas[0].ag;
const pct = (m) => (m && m.total ? Math.round((100 * m.acertos) / m.total) : "");
// Diferenca em pontos percentuais, nao em acertos: a pagina condicional so e
// pontuada quando a pergunta foi roteada, entao o total muda de uma
// configuracao para outra. A conta sai das fracoes, nao das porcentagens ja
// arredondadas, que podiam errar por 1 pp.
const delta = (m, base) => (m && base && m.total && base.total
  ? Math.round(100 * (m.acertos / m.total - base.acertos / base.total)) : "");
const celula = (m, base) => {
  if (!m) return "-";
  const d = base ? delta(m, base) : 0;
  return `${m.acertos}/${m.total}${d ? ` ${d > 0 ? "+" : ""}${d}` : ""}`;
};

// O limiar e o do config (LIMIAR_CONFIANCA no ambiente o troca), o mesmo em
// todas as linhas. As chaves do manual mudam a escala da confianca, entao cada
// linha mede "fator tirado sem reajustar o limiar". Escolher o melhor limiar
// por linha no dev seria afinar, e nao se faz aqui.
const limiar = config.limiarConfianca;
const comCanonica = completa.paginaExataFixa?.total ?? 0;
console.log(`\nABLACAO no dev, ${casos.length} perguntas, linha de base lexical sem LLM | roteador: especificidade | limiar de confianca ${limiar}, fixo em todas as linhas`);
console.log("depois da fracao: pontos percentuais a mais ou a menos que a configuracao completa");
console.log("pag e pag+-2: so as perguntas roteadas com fonte canonica (o denominador muda com o roteamento)");
console.log(`pag fixo e pag+-2 fixo: as ${comCanonica} perguntas com fonte canonica; nao roteada ou roteada errado conta como erro\n`);
const larg = 13;
console.log("configuracao".padEnd(24) + METRICAS.map(([, r]) => r.padEnd(larg)).join(""));
for (const { cfg, ag } of medidas) {
  const base = cfg.nome === "completa" ? null : completa;
  const marca = cfg.nota ? " *" : "";
  console.log((cfg.nome + marca).padEnd(24) + METRICAS.map(([k]) => celula(ag[k], base?.[k]).padEnd(larg)).join(""));
}
for (const { cfg } of medidas.filter((m) => m.cfg.nota)) console.log(`  * ${cfg.nome}: ${cfg.nota}`);

const cab = ["configuracao", "vocabulario", ...Object.keys(DESLIGADAS), "limiar",
  ...METRICAS.flatMap(([k]) => [`${k}_acertos`, `${k}_total`, `${k}_pct`, `${k}_delta_pp`]), "nota"];
const linhas = medidas.map(({ cfg, ag }) => [
  cfg.nome, cfg.vocabulario, ...Object.keys(DESLIGADAS).map((k) => cfg.chaves[k] !== false), limiar,
  ...METRICAS.flatMap(([k]) => [ag[k]?.acertos, ag[k]?.total, pct(ag[k]), delta(ag[k], completa[k])]),
  cfg.nota ?? "",
]);

const pasta = analisados.valor("--saida") ?? path.join(aqui, "../dados/ablacao");
await mkdir(pasta, { recursive: true });
// Natal (UTC-3), como as bancadas: o nome do arquivo nao pode virar o dia
// seguinte as 21h so porque o relogio estava em UTC.
const arquivo = path.join(pasta, `ablacao-${carimboNatal()}.csv`);
await writeFile(arquivo, [cab, ...linhas].map((l) => l.map(csvCelula).join(",")).join("\n") + "\n", "utf8");
console.log(`\ngravado em ${path.relative(process.cwd(), arquivo) || arquivo}`);
for (const { cfg, ag } of medidas) {
  await registrar("ablacao", {
    conjunto: "dev",
    config: { configuracao: cfg.nome, vocabulario: cfg.vocabulario, chaves: cfg.chaves, limiar, busca: "lexical", llm: "nenhum" },
    medidas: METRICAS.filter(([k]) => ag[k]?.total).map(([k]) => ({ metrica: k, acertos: ag[k].acertos, total: ag[k].total,
      valor: ag[k].acertos / ag[k].total })),
  });
}
