// Recuperacao por secao (plano 2026-10-29-recuperacao-por-secao, regras fixadas
// antes do codigo). As frases sao de teste, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { referencias, marcarSecoes } from "../ingestao/secoes.js";
import { comSecoes, ehProcedimento, criarDominioManual } from "../src/dominios/manual.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const MARCA = (n) => `Observe no início desse capítulo na página ${n}.`;

test("a marca vale so para inicio antes da pagina e a ate 15 paginas", () => {
  assert.deepEqual(referencias(MARCA(219), 223), [219]);
  assert.deepEqual(referencias(MARCA(230), 223), [], "inicio depois da pagina");
  assert.deepEqual(referencias(MARCA(1), 114), [], "numero capturado longe demais");
  assert.deepEqual(referencias("sem marca nenhuma", 10), []);
});

test("a secao vai do inicio a ultima pagina que o cita, e pagina fora fica sem secao", () => {
  const t = marcarSecoes([
    { pagina: 10, texto: "Titulo" },
    { pagina: 11, texto: MARCA(10) },
    { pagina: 12, texto: "continua sem marca" },
    { pagina: 13, texto: MARCA(10) },
    { pagina: 14, texto: "outra coisa" },
  ]);
  assert.deepEqual(t.map((x) => x.secao), [10, 10, 10, 10, null]);
});

test("pagina em duas secoes fica com a de inicio maior", () => {
  const t = marcarSecoes([
    { pagina: 10, texto: "" }, { pagina: 12, texto: MARCA(10) }, { pagina: 11, texto: MARCA(11) },
  ]);
  assert.deepEqual(t.map((x) => x.secao), [10, 10, 11]);
});

test("pergunta de procedimento comeca por como, menos como funciona e como e", () => {
  assert.equal(ehProcedimento("Como troco a roda?"), true);
  assert.equal(ehProcedimento("como faço para abrir o capô"), true);
  assert.equal(ehProcedimento("Como funciona o piloto automático?"), false);
  assert.equal(ehProcedimento("como é o estepe"), false);
  assert.equal(ehProcedimento("onde fica o macaco"), false);
});

const trechos = [
  { id: "a1", pagina: 1, secao: 1, texto: "x".repeat(10) },
  { id: "a2", pagina: 2, secao: 1, texto: "x".repeat(10) },
  { id: "b1", pagina: 5, secao: null, texto: "x".repeat(10) },
  { id: "c1", pagina: 8, secao: 8, texto: "x".repeat(10) },
  { id: "c2", pagina: 9, secao: 8, texto: "x".repeat(10) },
];

test("cada achado vira a secao dele em ordem de documento, na ordem de rank e sem repetir", () => {
  const achados = [trechos[4], trechos[1], trechos[2], trechos[0]];
  assert.deepEqual(comSecoes(achados, trechos).map((t) => t.id), ["c1", "c2", "a1", "a2", "b1"]);
});

test("o orcamento corta na fronteira de trecho", () => {
  assert.deepEqual(comSecoes([trechos[4], trechos[1]], trechos, 35).map((t) => t.id), ["c1", "c2", "a1"]);
});

// Dominio com os dados reais e um LLM que so guarda as mensagens.
const llmQueGuarda = () => {
  const visto = [];
  return { visto, nome: "falso", modelo: "falso", async *responder(m) { visto.push(m); yield "Resposta."; } };
};
const textoDoUsuario = (llm) => llm.visto[0].find((m) => m.role === "user").content;
const paginasNoPrompt = (s) => [...s.matchAll(/\[pagina (\d+)\]/g)].map((m) => +m[1]);

async function responder(pergunta, ablacao) {
  const [indice, vocab] = await Promise.all([ler("indice.json"), ler("vocabulario.json")]);
  const llm = llmQueGuarda();
  const r = await criarDominioManual(indice, llm, vocab, null, ablacao).responder(pergunta, {});
  for await (const _ of r.fluxo) { /* drena */ }
  return { r, prompt: textoDoUsuario(llm), indice };
}

test("com secao ligada, a pergunta de procedimento leva a secao do primeiro achado inteira ao LLM", async () => {
  const { r, prompt, indice } = await responder("como faço para trocar a roda do carro", { secao: true });
  const primeiro = indice.trechos.find((t) => t.id === r.trechos[0].id);
  assert.notEqual(primeiro.secao, null, "o primeiro achado desta frase tem secao");
  const daSecao = [...new Set(indice.trechos.filter((t) => t.secao === primeiro.secao).map((t) => t.pagina))];
  const noPrompt = paginasNoPrompt(prompt);
  for (const p of daSecao) assert.ok(noPrompt.includes(p), `pagina ${p} da secao no prompt`);
  assert.ok(noPrompt.length > 4);
});

test("com secao ligada, pergunta que nao e de procedimento continua com os quatro achados, e a confianca nao muda", async () => {
  const sem = await responder("onde fica o macaco do carro", {});
  const com = await responder("onde fica o macaco do carro", { secao: true });
  assert.equal(com.prompt, sem.prompt);
  const p1 = await responder("como faço para trocar a roda do carro", {});
  const p2 = await responder("como faço para trocar a roda do carro", { secao: true });
  assert.equal(p2.r.confianca, p1.r.confianca);
  assert.equal(p2.r.fonte, p1.r.fonte);
  assert.equal(paginasNoPrompt(p1.prompt).length, 4);
});

test("o indice gravado tem a secao da troca de roda, 219 a 223", async () => {
  const indice = await ler("indice.json");
  const paginas = [...new Set(indice.trechos.filter((t) => t.secao === 219).map((t) => t.pagina))];
  assert.deepEqual(paginas, [219, 220, 221, 222, 223]);
});
