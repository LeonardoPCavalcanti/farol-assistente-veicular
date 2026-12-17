// A medida decisiva do modo conectado (plano de 28/10/2026, trilha 1).
//   node ferramentas/medida-conectado.mjs --congelado dados/julgamento/t1/respostas-dev-lexical-010.json
//
// Duas metricas separadas, porque dependem de coisas diferentes:
//   recusa (14 fora de escopo): a do roteador pelo limiar conta sozinha; a que
//     chegou a um dominio conta pela marca do autor (marcar-recusa.mjs). Sem
//     marca, sai faixa: minimo (nenhuma recusou) a maximo (todas recusaram);
//   atendimento (24 de manual): correta_fundamentada pelo juiz A, PROVISORIO
//     ate o autor julgar as 62 e o kappa autor x A existir. Recusada ou sem
//     veredito conta como nao atendida (denominador fixo).
// Criterio do plano: passa com recusa >= 13/14 e atendimento >= 14/24.
//
// O lacre continua: do juiz sai so a contagem, nunca a classe por pergunta.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { lerCsv } from "../src/api.js";
import { analisarArgumentos, registrar } from "./comum.mjs";

let analisados;
try {
  analisados = analisarArgumentos(process.argv.slice(2), { comValor: new Set(["--congelado"]), aceitos: "--congelado <arquivo>" });
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
if (!analisados.valor("--congelado")) {
  console.error("falta --congelado <arquivo de respostas congeladas>");
  process.exit(1);
}
const aqui = path.dirname(fileURLToPath(import.meta.url));
const arquivo = path.resolve(analisados.valor("--congelado"));
const nome = path.basename(arquivo);
const lerOuNulo = async (p) => { try { return JSON.parse(await readFile(p, "utf8")); } catch { return null; } };
const congelado = await lerOuNulo(arquivo);
if (!congelado?.respostas) {
  console.error(`${arquivo} nao existe ou nao e um arquivo de respostas congeladas.`);
  process.exit(1);
}
const dev = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
const porId = new Map(congelado.respostas.map((r) => [r.id, r]));
const faltam = dev.filter((c) => !porId.has(c.id) || porId.get(c.id).erro);
if (faltam.length) {
  console.error(`recusado: ${faltam.length} perguntas do dev sem resposta valida no congelado (${faltam.slice(0, 3).map((c) => c.id).join(", ")}...)`);
  process.exit(1);
}

// Recusa.
const fora = dev.filter((c) => c.fora_de_escopo === "sim");
const peloLimiar = fora.filter((c) => porId.get(c.id).obtido === "nenhum");
const chegaram = fora.filter((c) => porId.get(c.id).obtido !== "nenhum");
const marcas = (await lerOuNulo(path.join(path.dirname(arquivo), `recusas-${nome}`)))?.marcas ?? {};
const marcadas = chegaram.filter((c) => marcas[c.id]);
const recusouNoTexto = marcadas.filter((c) => marcas[c.id].marca === "recusou").length;
const semMarca = chegaram.length - marcadas.length;
const recusaMin = peloLimiar.length + recusouNoTexto;
const recusaMax = recusaMin + semMarca;

// Atendimento, provisorio.
const manual = dev.filter((c) => c.dominio_esperado === "manual");
const juizA = await lerOuNulo(path.join(aqui, "../dados/julgamento/lacrado", `juiz-a-${nome}`));
const vereditos = juizA?.julgamentos ?? {};
const julgadas = manual.filter((c) => vereditos[c.id]?.classe && vereditos[c.id].classe !== "invalida");
const atendidas = manual.filter((c) => vereditos[c.id]?.classe === "correta_fundamentada").length;

const llm = congelado.llm ?? {};
console.log(`\n${nome}: ${llm.provedor} ${llm.modelo ?? ""} temperatura ${llm.temperatura} limiar ${llm.limiar ?? "?"} busca ${llm.busca ?? "?"}`);
console.log(`recusa: ${peloLimiar.length} pelo limiar + ${recusouNoTexto} no texto (marcadas pelo Leo)` +
  (semMarca ? ` + ${semMarca} sem marca -> faixa ${recusaMin} a ${recusaMax} de ${fora.length}` : ` = ${recusaMin}/${fora.length}`));
console.log(juizA
  ? `atendimento PROVISORIO (juiz A, ${julgadas.length} de ${manual.length} julgadas): ${atendidas}/${manual.length} correta_fundamentada`
  : "atendimento: sem o juiz A para este arquivo (rode prejulgar.mjs --juiz a)");
const passaRecusa = recusaMin >= 13 ? "sim" : recusaMax < 13 ? "nao" : "depende das marcas";
const passaAtend = !juizA ? "sem juiz" : atendidas >= 14 ? "sim (provisorio)" : "nao (provisorio)";
console.log(`criterio do plano: recusa >= 13/14 ${passaRecusa}; atendimento >= 14/24 ${passaAtend}`);

const medidas = [
  { metrica: "recusa_minimo", acertos: recusaMin, total: fora.length, valor: recusaMin / fora.length },
  { metrica: "recusa_maximo", acertos: recusaMax, total: fora.length, valor: recusaMax / fora.length },
  { metrica: "recusa_pelo_limiar", acertos: peloLimiar.length, total: fora.length, valor: peloLimiar.length / fora.length },
];
if (juizA) medidas.push({ metrica: "atendimento_provisorio_juiz_a", acertos: atendidas, total: manual.length, valor: atendidas / manual.length });
await registrar("medida-conectado", {
  conjunto: "dev",
  config: { congelado: nome, llm, marcadas: marcadas.length, sem_marca: semMarca, juiz_a: juizA ? `juiz-a-${nome}` : null,
    atendimento: juizA ? "provisorio" : null },
  medidas,
});
