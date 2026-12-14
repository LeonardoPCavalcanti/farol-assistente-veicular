// Prova de conceito do detector de palavra mal ouvida (src/busca/malOuvido.js)
// no gabarito DEV, com o ruido sintetico da robustez.
//   npm run mal-ouvido
//   npm run mal-ouvido -- --sementes 30     (padrao: 30)
//
// A pergunta que importa: quando o sistema recusa, ele sabe distinguir "nao
// entendi" de "nao esta no manual"? O detector so age sobre recusas, entao as
// populacoes sao recusas:
//   - alvo: pergunta dentro do escopo, roteada certo limpa, que o ruido fez
//     recusar (nivel x semente). Aqui o certo seria pedir para repetir.
//   - fora: as perguntas fora de escopo, limpas, que o sistema recusa. Aqui o
//     certo e dizer que nao esta no manual; marcar mal ouvida e alarme falso.
//   - lacuna: pergunta dentro do escopo que o sistema recusa ja limpa (falta de
//     vocabulario, nao de audicao). Reportada a parte: pedir repeticao aqui nao
//     ajuda, mas tambem nao mente.
// Fora de escopo com ruido fica de fora do alarme falso: e mal ouvida E fora
// de escopo ao mesmo tempo, e o rotulo certo e ambiguo.
//
// CIRCULAR POR CONSTRUCAO: o ruido foi gerado por regras que produzem
// distancias de edicao de 1 e 2, que e exatamente o que o detector procura.
// A taxa de deteccao aqui mede o gerador tanto quanto o detector. O alarme
// falso nas perguntas limpas fora de escopo nao tem esse problema. Validacao
// de verdade so com audio dos oculos e `confianca_asr` (ADR 12).
//
// So o dev, linha de base lexical, nenhuma chamada de LLM.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { lexicoDe, criarDetectorMalOuvido } from "../src/busca/malOuvido.js";
import { lerCsv, medirCasos } from "./medicao.mjs";
import { analisarArgumentos, recusaDoConjunto } from "./comum.mjs";
import { NIVEIS, aplicarRuido } from "./ruido.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: o detector se mede so no conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
let analisados;
try {
  analisados = analisarArgumentos(args, { comValor: new Set(["--sementes"]), aceitos: "--sementes <n>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
const nSementes = Number(analisados.valor("--sementes") ?? 30);
if (!Number.isInteger(nSementes) || nSementes < 1) {
  console.error(`--sementes precisa ser inteiro >= 1, veio ${analisados.valor("--sementes")}`);
  process.exit(1);
}

const aqui = path.dirname(fileURLToPath(import.meta.url));
const lerTexto = (n) => readFile(path.join(aqui, "../dados", n), "utf8");
const indice = JSON.parse(await lerTexto("indice.json"));
const brutos = Object.fromEntries(await Promise.all(
  ["simbolos.json", "aparencia.json", "orientacao.json", "vocabulario.json"].map(async (n) => [n, await lerTexto(n)])));
const [catalogo, aparencias, orientacoes, vocabulario] = Object.values(brutos).map((t) => JSON.parse(t));

const casos = lerCsv(await lerTexto("gabarito.csv")).filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}

// Toda palavra que algum dominio reconhece: o manual e os quatro arquivos de
// dados, inteiros.
const lexico = lexicoDe([...indice.trechos.map((t) => t.texto), ...Object.values(brutos)]);
const detector = criarDetectorMalOuvido(lexico);
const roteador = criarRoteador([
  criarDominioSimbolos(catalogo, aparencias, orientacoes),
  criarDominioManual(indice, null, vocabulario),
], "especificidade");

const fora = (c) => c.fora_de_escopo === "sim";
// Dentro do escopo e so manual e simbolos. Pergunta que espera "nenhum" ou
// conect2ai sem ser fora de escopo (telemetria, por exemplo) e recusada certo
// hoje e nao entra em nenhuma populacao.
const dentro = (c) => c.dominio_esperado === "manual" || c.dominio_esperado === "simbolos";
const limpos = await medirCasos(roteador, casos);
const limpoDe = new Map(limpos.map((r) => [r.id, r]));

const contar = (lista) => {
  const marcadas = lista.filter((x) => detector.avaliar(x.pergunta).malOuvida).length;
  return { marcadas, total: lista.length };
};
const pct = ({ marcadas, total }) => (total ? `${marcadas}/${total} (${((100 * marcadas) / total).toFixed(1)}%)` : "0/0");

const recusaFora = limpos.filter((r) => fora(r) && r.obtido === "nenhum");
const lacuna = limpos.filter((r) => dentro(r) && r.obtido === "nenhum");

console.log(`\nDETECTOR DE MAL OUVIDA no dev, ${casos.length} perguntas, ${nSementes} sementes, lexico de ${lexico.size} palavras`);
console.log("CIRCULAR: o ruido foi gerado com distancias de 1 e 2, que e o que o detector procura.\n");

const sem = Array.from({ length: nSementes }, (_, i) => i + 1);
for (const nivel of NIVEIS.slice(1)) {
  const alvo = [];
  for (const s of sem) {
    const ruidosos = casos.filter((c) => dentro(c) && limpoDe.get(c.id).roteamento)
      .map((c) => ({ ...c, pergunta: aplicarRuido(c.pergunta, nivel, s) }))
      .filter((c) => c.pergunta !== limpoDe.get(c.id).pergunta);
    for (const r of await medirCasos(roteador, ruidosos)) if (r.obtido === "nenhum") alvo.push(r);
  }
  console.log(`${nivel.padEnd(7)} alvo (dentro do escopo, o ruido fez recusar): marcadas ${pct(contar(alvo))}`);
}

const alarme = contar(recusaFora);
console.log(`\nalarme falso, fora de escopo limpa recusada: marcadas ${pct(alarme)}`);
for (const r of recusaFora) {
  const { quase } = detector.avaliar(r.pergunta);
  if (quase.length) console.log(`  ${r.id} "${r.pergunta}": ${quase.map((q) => `${q.palavra}->${q.alvo} (${q.distancia})`).join(", ")}`);
}
console.log(`lacuna, dentro do escopo recusada ja limpa: marcadas ${pct(contar(lacuna))}`);
for (const r of lacuna) {
  const { quase } = detector.avaliar(r.pergunta);
  console.log(`  ${r.id} "${r.pergunta}"${quase.length ? `: ${quase.map((q) => `${q.palavra}->${q.alvo} (${q.distancia})`).join(", ")}` : ""}`);
}
console.log("\nProva de conceito. A deteccao mede tambem o gerador de ruido; so o alarme falso e limpo de circularidade.");
