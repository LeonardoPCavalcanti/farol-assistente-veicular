// Congela as respostas do dev para o julgamento das cinco classes.
//   node --env-file=.env ferramentas/congelar-respostas.mjs              (LLM do .env)
//   ... --pausa-ms 20000      (pausa entre perguntas: 8.000 tokens/min na Groq gratuita)
//   ... --max 2               (amostra, para conferir antes da rodada inteira)
//   ... --arquivo <caminho>   (retoma: pula o id ja gravado, refaz o que ficou com erro)
//   ... --saida <pasta>       (padrao: dados/julgamento)
//   ... --sem-llm             (aceita congelar sem LLM; sem ela, sem LLM e recusado)
//
// Responde como o console responde (src/montagem.js monta o mesmo roteador) e
// grava cada pergunta com o texto final, a fonte, o alerta, o simbolo, os
// trechos que o LLM leu, provedor, modelo, raciocinio, commit e hora. E esse
// arquivo que o autor julga no console (RESPOSTAS_CONGELADAS) e que os juizes
// de prejulgar.mjs leem: o mesmo texto para todos, ou o kappa nao mede nada.
//
// So o dev. A reserva so com --marco, que quem passa e o autor; "tudo" nunca.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { carregarDados, carregarVetorial, ligarLLM, montarRoteador } from "../src/montagem.js";
import { versaoDoCodigo } from "../src/banco/versao.js";
import { analisarArgumentos, carimboNatal, recusaDoConjunto } from "./comum.mjs";
import { congelar, gravarJson } from "./julgamento.mjs";
import { AMOSTRAGEM_RESPOSTA } from "../src/provedores/llm.js";
import { config } from "../src/config.js";
import { createHash } from "node:crypto";
import { SISTEMA, VARIANTE_PROMPT } from "../src/dominios/contexto-manual.js";

const { recusa, conjunto, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o congelador congela so o conjunto dev; a reserva fica intocada (so com --marco, e quem passa e o Leo).",
  tudo: "recusado: o congelador nao aceita tudo, que contem a reserva.",
  aceitaMarco: true,
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, {
    comValor: new Set(["--max", "--pausa-ms", "--arquivo", "--saida"]),
    booleanas: new Set(["--marco", "--sem-llm"]),
    aceitos: "--max <n>, --pausa-ms <ms>, --arquivo <caminho>, --saida <pasta>, --sem-llm, --marco (so com reserva, decisao do Leo)",
  });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const opcao = (n) => analisados.valor(n);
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
const gabarito = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"));
let casos = gabarito.filter((c) => c.conjunto === conjunto);
if (maximo !== null) casos = casos.slice(0, maximo);
if (casos.length === 0) {
  console.error(`conjunto "${conjunto}" vazio. Rode npm run gabarito.`);
  process.exit(1);
}

const dados = await carregarDados();
const vetorial = await carregarVetorial();
const llm = ligarLLM();
// O ponto do arquivo e congelar o texto do LLM. Sem LLM por engano (o .env
// nao foi lido), a rodada da noite gravaria 62 "esta na pagina X" e ninguem
// perceberia ate o julgamento.
if (!llm && !analisados.tem("--sem-llm")) {
  console.error("recusado: sem LLM ligado. Rode com node --env-file=.env (LLM_PROVEDOR=groq) ou passe --sem-llm.");
  process.exit(1);
}
// O dominio manual cai para a lexical com so um aviso quando o servidor de
// embeddings nao responde. Numa rodada que existe para comparar lexical com
// hibrido, isso gravaria "hibrido" no arquivo com respostas lexicais.
if (vetorial) {
  try {
    await vetorial.provedor.embutir(["teste"], "query");
  } catch (e) {
    console.error(`recusado: EMB_PROVEDOR=${config.embeddings.provedor} mas o servidor de embeddings nao respondeu (${e.message}).`);
    process.exit(1);
  }
}
const roteador = montarRoteador(dados, llm, vetorial);
// Vetores fora de sincronia: o dominio desliga o vetorial so com um aviso, e o
// rotulo abaixo diria "hibrido" (auditoria de 05/11).
if (vetorial && !roteador.obter("manual")?.hibrido) {
  console.error("recusado: os vetores nao entraram no dominio (fora de sincronia com o indice); a rodada seria lexical.");
  process.exit(1);
}
const textos = new Map(dados.indice.trechos.map((t) => [t.id, t.texto]));
const meta = {
  provedor: llm?.nome ?? "nenhum", modelo: llm?.modelo ?? null, raciocinio: llm?.raciocinio ?? null,
  // Com temperatura acima de zero cada resposta e um sorteio: o arquivo diz isso.
  temperatura: llm ? AMOSTRAGEM_RESPOSTA.temperatura : null, max_tokens: llm ? AMOSTRAGEM_RESPOSTA.maxTokens : null,
  // Limiar e busca mudam quais perguntas chegam ao LLM e com quais trechos.
  limiar: config.limiarConfianca,
  busca: (vetorial ? `hibrido (${vetorial.dados.modelo})` : "lexical") + (config.buscaVizinhos ? " +vizinhos" : ""),
  // Qual prompt do sistema respondeu (a rodada 2 da linha de base troca a regra 4).
  prompt: `${VARIANTE_PROMPT} ${createHash("sha256").update(SISTEMA).digest("hex").slice(0, 12)}`,
  commit: versaoDoCodigo(),
};

const pasta = opcao("--saida") ? path.resolve(opcao("--saida")) : path.join(aqui, "../dados/julgamento");
const arquivo = opcao("--arquivo")
  ? path.resolve(opcao("--arquivo"))
  : path.join(pasta, `respostas-${conjunto}-${carimboNatal()}.json`);
console.log(`congelando ${casos.length} perguntas do ${conjunto} em ${arquivo}`);
console.log(`LLM: ${meta.provedor} ${meta.modelo ?? ""} raciocinio ${meta.raciocinio ?? "nenhum"} | commit ${meta.commit}` +
  (pausaMs > 0 ? ` | pausa ${pausaMs} ms` : ""));

let r;
try {
  r = await congelar({ casos, roteador, trechoPorId: (id) => textos.get(id) ?? null, arquivo, meta, conjunto, pausaMs });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
// O teste do comeco nao ve queda no meio da rodada. A contagem do dominio
// (manual.js) vai para o arquivo, e qualquer queda reprova a rodada, como na
// curva de operacao: respostas lexicais rotuladas de hibridas nao saem daqui.
// A contagem e so desta execucao: numa retomada, as respostas antigas nao
// entram nela.
if (vetorial) {
  const contagem = roteador.obter("manual").buscaVetorial;
  r.estado.busca_vetorial = contagem;
  await gravarJson(arquivo, r.estado);
  if (contagem.quedas > 0) {
    console.error(`recusado: ${contagem.quedas} de ${contagem.feitas + contagem.quedas} buscas vetoriais cairam para a lexical; ` +
      `o arquivo grava a contagem em busca_vetorial e nao vale como rodada hibrida.`);
    process.exit(1);
  }
}
const comErro = r.estado.respostas.filter((x) => x.erro);
console.log(`\nnovas ${r.novas}, ja gravadas ${r.puladas}, com erro ${comErro.length}`);
for (const x of comErro) console.log(`  ${x.id}: ${x.erro.slice(0, 200)}`);
console.log(`arquivo: ${arquivo}`);
if (r.parado) {
  console.error(r.parado);
  process.exit(1);
}
if (comErro.length) {
  console.log(`para refazer so as que falharam: node --env-file=.env ferramentas/congelar-respostas.mjs --arquivo "${arquivo}"`);
  process.exit(1);
}
process.exit(0);
