// Medida do segundo dominio minimo (docs/rodadas/planos/2026-10-31-segundo-dominio.md).
//
// Quatro das cinco previsoes do plano, no gabarito DEV, sem LLM (o roteamento
// nao depende dele):
//   P1  linhas alteradas no aplicativo entre o commit do plano e o do dominio
//   P2  linhas alteradas no servidor, por arquivo
//   P3  roteamento das perguntas de telemetria do dev
//   P4  quantas das outras mudam de dominio com o dominio novo
// A P5, o turno pelo WebSocket, e o teste test/conect2ai-ponta.test.js.
//
//   node ferramentas/medida-segundo-dominio.mjs [--plano fc42e1e] [--dominio 652f724]

import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { carregarDados, montarRoteador } from "../src/montagem.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { lerCsv, medirCasos } from "./medicao.mjs";
import { analisarArgumentos, registrar } from "./comum.mjs";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.join(aqui, "../..");
const args = analisarArgumentos(process.argv.slice(2), {
  comValor: new Set(["--plano", "--dominio"]),
  aceitos: "--plano, --dominio",
});
const plano = args.valor("--plano") ?? "fc42e1e";
const dominio = args.valor("--dominio") ?? "652f724";

/** Linhas acrescentadas e removidas por arquivo, de `git diff --numstat`. */
export function contarDiff(numstat) {
  return numstat.trim().split("\n").filter(Boolean).map((l) => {
    const [mais, menos, arquivo] = l.split("\t");
    return { arquivo, mais: Number(mais) || 0, menos: Number(menos) || 0 };
  });
}
const diff = (de, caminho) => contarDiff(execFileSync("git",
  ["diff", "--numstat", de, dominio, "--", caminho], { cwd: raiz, encoding: "utf8" }));

// O aplicativo se mede no intervalo inteiro, do plano ao dominio pronto; o
// servidor, so no commit do dominio, porque o intervalo tambem tem o registro
// da rodada 4 da secao, que nao e custo de estender.
const app = diff(plano, "aplicativo");
const srv = diff(`${dominio}^`, "servidor");

const casos = lerCsv(await readFile(path.join(aqui, "../dados/gabarito.csv"), "utf8"))
  .filter((c) => c.conjunto === "dev");
const dados = await carregarDados();
const com = montarRoteador(dados, null, null);
const sem = criarRoteador(com.dominios.filter((n) => n !== "conect2ai").map((n) => com.obter(n)));

const rCom = await medirCasos(com, casos);
const rSem = await medirCasos(sem, casos);
const tel = rCom.filter((r) => r.dominio_esperado === "conect2ai");
const outras = rCom.map((r, i) => [r, rSem[i]]).filter(([r]) => r.dominio_esperado !== "conect2ai");
const mudaram = outras.filter(([a, b]) => a.obtido !== b.obtido);

const somaApp = app.reduce((s, f) => s + f.mais + f.menos, 0);
console.log(`SEGUNDO DOMINIO, ${plano}..${dominio}, dev (${casos.length} perguntas)\n`);
console.log(`P1 aplicativo: ${somaApp} linhas em ${app.length} arquivos -> ${somaApp === 0 ? "confirmada" : "falhou"}`);
console.log("P2 servidor:");
for (const f of srv) console.log(`   +${f.mais} -${f.menos}  ${f.arquivo}`);
const montagem = srv.find((f) => f.arquivo.endsWith("src/montagem.js"));
const linhasMontagem = montagem ? montagem.mais + montagem.menos : 0;
console.log(`   fiacao em montagem.js: ${linhasMontagem} linhas -> ${linhasMontagem <= 3 ? "confirmada" : "falhou"}`);
const certas = tel.filter((r) => r.roteamento);
console.log(`P3 telemetria roteada certo: ${certas.length}/${tel.length}`);
for (const r of tel) console.log(`   ${r.id} ${r.roteamento ? "certo" : "errado"} (${r.obtido})`);
console.log(`P4 outras que mudaram de dominio: ${mudaram.length}/${outras.length} -> ${mudaram.length <= 1 ? "confirmada" : "falhou"}`);
for (const [a, b] of mudaram) console.log(`   ${a.id}: ${b.obtido} -> ${a.obtido}`);

const fracao = (metrica, acertos, total) => ({ metrica, acertos, total, valor: total ? acertos / total : null });
await registrar("medida-segundo-dominio", {
  conjunto: "dev",
  config: { plano, dominio, llm: "nenhum", busca: "lexical" },
  medidas: [
    { metrica: "linhas_aplicativo", acertos: null, total: app.length, valor: somaApp },
    { metrica: "linhas_montagem", acertos: null, total: null, valor: linhasMontagem },
    { metrica: "linhas_servidor", acertos: null, total: srv.length, valor: srv.reduce((s, f) => s + f.mais + f.menos, 0) },
    fracao("telemetria_roteada", certas.length, tel.length),
    fracao("outras_que_mudaram", mudaram.length, outras.length),
  ],
});
