// Varre o limiar de confianca e reporta a troca entre responder e recusar.
//
// O limiar controla duas coisas opostas: subir recusa mais, o que protege a
// fatia fora de escopo e sacrifica perguntas legitimas; descer responde mais,
// com o risco inverso. Num assistente veicular o erro caro e responder errado
// sobre o carro, nao deixar de responder. A curva deixa essa escolha explicita
// em vez de enterrada numa constante.
//   node ferramentas/varrer-limiar.mjs [inicio fim passo]
//
// So o dev. A versao de 22/10 rodava nas 90 perguntas, antes da particao, e o
// limiar 0.15 saiu dela com a reserva dentro (mesmo commit da particao,
// 9525f9e). dados/curva-limiar.txt e essa rodada e fica como registro da
// pre-particao; para reproduzi-la, rode esta ferramenta no checkout de
// 9525f9e. Daqui em diante a varredura e so do dev, e a que pondera o 7 da
// massa junto e ferramentas/curva-operacao.mjs.
import { readFile } from "node:fs/promises";
import { recusaDoConjunto } from "./comum.mjs";
import { lerCsv } from "./medicao.mjs";

const { recusa, resto: args } = recusaDoConjunto(process.argv.slice(2), {
  reserva: "recusado: a varredura do limiar mede so o conjunto dev; a reserva fica intocada, e tudo a contem.",
});
if (recusa) {
  console.error(recusa);
  process.exit(1);
}
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";

const u = (p) => new URL(p, import.meta.url);
const J = async (p) => JSON.parse(await readFile(u(p), "utf8"));
const [indice, catalogo, aparencias, vocabulario] = await Promise.all(
  ["../dados/indice.json", "../dados/simbolos.json", "../dados/aparencia.json", "../dados/vocabulario.json"].map(J)
);

// O leitor do avaliar: o parser proprio daqui deixava o fim de linha do
// Windows grudado no ultimo campo.
const casos = lerCsv(await readFile(u("../dados/gabarito.csv"), "utf8")).filter((c) => c.conjunto === "dev");
if (casos.length === 0) {
  console.error('conjunto "dev" vazio. Rode npm run gabarito.');
  process.exit(1);
}

const sim = criarDominioSimbolos(catalogo, aparencias);
const man = criarDominioManual(indice, null, vocabulario);

// Roda os dominios uma vez so e guarda as confiancas; o limiar e aplicado depois.
const bruto = [];
for (const c of casos) {
  const rs = await sim.responder(c.pergunta, {});
  const rm = await man.responder(c.pergunta, {});
  bruto.push({ c, rs, rm });
}

// O dominio de simbolos fica em 100% na varredura inteira: a confianca dele e
// bem calibrada, porque mede casamento de atributos num catalogo de 35 itens.
// O dominio do manual nao e: a confianca vem de cobertura sobre 791 trechos e
// colapsa conforme o limiar sobe. Um limiar unico obriga os dois a pagar pelo
// pior dos dois. Por isso o limiar e POR DOMINIO, e esta varredura move so o
// do manual.
const L_SIM = 0.25;
console.log(`dev, ${casos.length} perguntas | simbolos fixo em ${L_SIM}\n`);
console.log("lim.man  roteamento  manual  simbolos  recusa   util*");
for (let L = Number(args[0] ?? 0.10); L <= Number(args[1] ?? 0.70) + 1e-6; L += Number(args[2] ?? 0.05)) {
  let rot = 0, man_ok = 0, man_n = 0, sim_ok = 0, sim_n = 0, rec_ok = 0, rec_n = 0;
  for (const { c, rs, rm } of bruto) {
    let dominio = "nenhum";
    if (rs.suportada && rs.confianca >= L_SIM) dominio = "simbolos";
    else if (rm.suportada && rm.confianca >= L) dominio = "manual";
    const esperado = c.dominio_esperado === "conect2ai" ? "nenhum" : c.dominio_esperado;
    if (dominio === esperado) rot++;
    if (c.dominio_esperado === "manual") { man_n++; if (dominio === "manual") man_ok++; }
    if (c.dominio_esperado === "simbolos") { sim_n++; if (dominio === "simbolos") sim_ok++; }
    if (c.fora_de_escopo === "sim") { rec_n++; if (dominio === "nenhum") rec_ok++; }
  }
  const pct = (a, b) => String(Math.round((100 * a) / b)).padStart(3) + "%";
  // util: media harmonica entre responder o que deve e recusar o que deve,
  // que penaliza quem ganha de um lado destruindo o outro
  const r1 = (man_ok + sim_ok) / (man_n + sim_n), r2 = rec_ok / rec_n;
  const f = r1 + r2 > 0 ? (2 * r1 * r2) / (r1 + r2) : 0;
  console.log(` ${L.toFixed(2)}   ${pct(rot, bruto.length)}       ${pct(man_ok, man_n)}    ${pct(sim_ok, sim_n)}     ${pct(rec_ok, rec_n)}    ${(100*f).toFixed(0)}%`);
}
console.log("\n* media harmonica entre atender o que deve e recusar o que deve");
