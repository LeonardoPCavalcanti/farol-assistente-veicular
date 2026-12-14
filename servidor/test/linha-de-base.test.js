// Linha de base sem recuperacao (plano de 28/10). O que se prende aqui e o que
// faria o numero da manchete mentir: o prompt herdar a regra de recusar sem
// trecho (mediria obediencia), o juiz aceitar classe de outro esquema, e a
// linha de base receber trecho.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { lerCsv } from "../src/api.js";
import { SISTEMA_LINHA_DE_BASE, casosDaLinhaDeBase, roteadorDaLinhaDeBase } from "../ferramentas/linha-de-base.mjs";
import { JUIZ_LINHA_DE_BASE, CLASSES_LINHA_DE_BASE, lerVeredito, julgarUma, descreverItemLinhaDeBase } from "../ferramentas/julgamento.mjs";

test("a linha de base e as 24 perguntas de manual dentro do escopo do dev", async () => {
  const gabarito = lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
  const casos = casosDaLinhaDeBase(gabarito);
  assert.equal(casos.length, 24);
  assert.ok(casos.every((c) => c.conjunto === "dev"));
});

test("o prompt da linha de base nomeia o carro e nao herda a regra de recusar sem trecho", () => {
  assert.match(SISTEMA_LINHA_DE_BASE, /Polo 1\.0 TSI 2019/);
  assert.match(SISTEMA_LINHA_DE_BASE, /automatico/);
  assert.doesNotMatch(SISTEMA_LINHA_DE_BASE, /trecho|manual/i);
});

test("o roteador da linha de base manda so a pergunta, sem trecho", async () => {
  let recebidas;
  const llm = { async *responder(m) { recebidas = m; yield "ok"; } };
  const r = await roteadorDaLinhaDeBase(llm).rotear("como travo o carro por dentro");
  for await (const _ of r.resposta.fluxo);
  assert.deepEqual(r.resposta.trechos, []);
  assert.equal(recebidas[0].content, SISTEMA_LINHA_DE_BASE);
  assert.equal(recebidas[1].content, "Pergunta: como travo o carro por dentro");
});

test("o juiz de quatro desfechos aceita so as quatro classes, e o de cinco nao aceita desvio", () => {
  assert.deepEqual(CLASSES_LINHA_DE_BASE, ["correta", "incorreta", "desvio", "recusa"]);
  assert.equal(lerVeredito('{"classe":"desvio"}', CLASSES_LINHA_DE_BASE).classe, "desvio");
  assert.ok(lerVeredito('{"classe":"correta_fundamentada"}', CLASSES_LINHA_DE_BASE).motivo);
  assert.ok(lerVeredito('{"classe":"desvio"}').motivo);
});

test("julgarUma com o juiz a4 refaz classe de fora pedindo as quatro e grava a valida", async () => {
  const pedidos = [];
  const saidas = ['{"classe":"correta_fundamentada"}', '{"classe":"incorreta","justificativa":"x"}'];
  const llm = { async completar(m) { pedidos.push(m); return { texto: saidas.shift(), fim: "stop" }; } };
  const v = await julgarUma({ llm, juiz: JUIZ_LINHA_DE_BASE, item: { pergunta: "p", texto: "t", resposta_referencia: "r" } });
  assert.equal(v.classe, "incorreta");
  assert.equal(v.tentativas, 2);
  assert.match(pedidos[1].at(-1).content, /correta, incorreta, desvio, recusa/);
});

test("o juiz a4 le pergunta, referencia e resposta, sem trecho e sem fonte", () => {
  const d = descreverItemLinhaDeBase({ pergunta: "p", resposta_referencia: "r", texto: "t", trechos: [{ pagina: 9, texto: "x" }], fonte: "manual" });
  assert.match(d, /Pergunta do motorista: p/);
  assert.match(d, /referencia do gabarito: r/);
  assert.doesNotMatch(d, /pagina|Fonte/);
});

test("compararLinhaDeBase conta pareado e cruza os acertos da linha de base com as cinco classes", async () => {
  const { compararLinhaDeBase } = await import("../ferramentas/medida-linha-de-base.mjs");
  const ids = ["a", "b", "c", "d"];
  const base = { a: "correta", b: "incorreta", c: "desvio", d: "correta" };
  const sistema = { a: "correta", b: "correta", c: "incorreta", d: "recusa" };
  const sistema5 = { a: "correta_sem_fundamento", b: "correta_fundamentada", c: "incorreta", d: "recusa_incorreta" };
  const r = compararLinhaDeBase({ ids, base, sistema, sistema5 });
  assert.deepEqual(r.linha_de_base, { correta: 2, incorreta: 1, desvio: 1, recusa: 0 });
  assert.deepEqual(r.sistema, { correta: 2, incorreta: 1, desvio: 0, recusa: 1 });
  assert.deepEqual(r.incorreta, { as_duas: 0, so_linha_de_base: 1, so_sistema: 1 });
  assert.deepEqual(r.correta, { as_duas: 1, so_linha_de_base: 1, so_sistema: 1 });
  assert.deepEqual(r.acertos_da_linha_de_base_no_sistema, { correta_fundamentada: 0, correta_sem_fundamento: 1, outra: 1 });
});

test("as 48 do julgamento do Leo saem embaralhadas, sem a origem agrupada, e na mesma ordem a cada rodada", async () => {
  const { montarItens } = await import("../ferramentas/julgar-quatro.mjs");
  const ids = Array.from({ length: 24 }, (_, i) => `G${100 + i}`);
  const resp = (o) => ids.map((id) => ({ id, pergunta: `p ${id}`, texto: `${o} ${id}` }));
  const gabaritoPorId = new Map(ids.map((id) => [id, { resposta_referencia: `ref ${id}` }]));
  const a = montarItens({ ids, base: resp("b"), sistema: resp("s"), gabaritoPorId });
  const b = montarItens({ ids, base: resp("b"), sistema: resp("s"), gabaritoPorId });
  assert.equal(a.length, 48);
  assert.deepEqual(a.map((x) => x.chave), b.map((x) => x.chave));
  // Agrupadas, as 24 primeiras seriam todas de uma origem.
  const basesNaPrimeiraMetade = a.slice(0, 24).filter((x) => x.chave.startsWith("base:")).length;
  assert.ok(basesNaPrimeiraMetade > 4 && basesNaPrimeiraMetade < 20, String(basesNaPrimeiraMetade));
});

test("incompleta conta como desvio na medida registrada; o resto passa igual", async () => {
  const { colapsar } = await import("../ferramentas/julgar-quatro.mjs");
  assert.equal(colapsar("incompleta"), "desvio");
  for (const c of ["correta", "incorreta", "desvio", "recusa"]) assert.equal(colapsar(c), c);
});

test("kappa com as classes da linha de base nao infla com concordancia esperada zero", async () => {
  const { kappa } = await import("../src/api.js");
  const a = { 1: "correta", 2: "correta", 3: "incorreta", 4: "desvio" };
  const b = { 1: "correta", 2: "incorreta", 3: "incorreta", 4: "desvio" };
  const k = kappa(a, b, CLASSES_LINHA_DE_BASE);
  // po 0,75; pe = 0,5*0,25 + 0,25*0,5 + 0,25*0,25 = 0,3125; kappa = 0,4375/0,6875
  // o kappa sai com tres casas; com a esperada zero daria 0,75
  assert.ok(Math.abs(k.kappa - 0.4375 / 0.6875) < 1e-3, String(k.kappa));
});

test("o juiz a5 da rodada 2 tem incompleta propria e as mesmas cinco opcoes do julgamento do Leo", async () => {
  const { JUIZ_LINHA_DE_BASE_R2, CLASSES_LINHA_DE_BASE_R2 } = await import("../ferramentas/julgamento.mjs");
  const { OPCOES_LEO } = await import("../ferramentas/julgar-quatro.mjs");
  assert.deepEqual([...CLASSES_LINHA_DE_BASE_R2].sort(), Object.values(OPCOES_LEO).sort());
  assert.equal(lerVeredito('{"classe":"incompleta"}', JUIZ_LINHA_DE_BASE_R2.classes).classe, "incompleta");
  assert.ok(lerVeredito('{"classe":"incompleta"}', CLASSES_LINHA_DE_BASE).motivo);
  assert.match(JUIZ_LINHA_DE_BASE_R2.sistema, /incompleta: acerta parte do essencial/);
});

test("teste do sinal exato bate com as contas do plano da rodada 2", async () => {
  const { testeDoSinalExato, parear } = await import("../ferramentas/medida-linha-de-base-r2.mjs");
  assert.ok(Math.abs(testeDoSinalExato(6, 0) - 0.03125) < 1e-12);
  assert.ok(Math.abs(testeDoSinalExato(7, 1) - 0.0703125) < 1e-12);
  assert.ok(Math.abs(testeDoSinalExato(6, 2) - 0.2890625) < 1e-12);
  assert.equal(testeDoSinalExato(0, 0), 1);
  assert.equal(testeDoSinalExato(3, 3), 1);
  const r = parear(["a", "b", "c"], { a: "incorreta", b: "incorreta", c: "correta" }, { a: "incorreta", b: "correta", c: "incorreta" }, "incorreta");
  assert.deepEqual({ ...r, p: undefined }, { as_duas: 1, so_primeiro: 1, so_segundo: 1, p: undefined });
});

test("juiz de execucao: as 15 de acao batem com o gabarito e o juiz nao ve a referencia", async () => {
  const { readFile } = await import("node:fs/promises");
  const { lerCsv } = await import("../src/api.js");
  const { JUIZ_EXECUCAO, PERGUNTAS_DE_ACAO, CLASSES_EXECUCAO, lerVeredito } = await import("../ferramentas/julgamento.mjs");
  const g = lerCsv(await readFile(new URL("../dados/gabarito.csv", import.meta.url), "utf8"));
  const manual = g.filter((c) => c.conjunto === "dev" && c.dominio_esperado === "manual" && c.fora_de_escopo !== "sim");
  const deAcao = manual.filter((c) => /^(como|onde)\b/i.test(c.pergunta)).map((c) => c.id);
  assert.deepEqual([...PERGUNTAS_DE_ACAO].sort(), deAcao.sort());
  const item = { pergunta: "onde fica o macaco", resposta_referencia: "REFERENCIA_SECRETA", texto: "no porta-malas" };
  const msgs = JSON.stringify(JUIZ_EXECUCAO.montar(item));
  assert.doesNotMatch(msgs, /REFERENCIA_SECRETA/);
  assert.match(msgs, /no porta-malas/);
  assert.equal(lerVeredito('{"classe":"executavel"}', CLASSES_EXECUCAO).classe, "executavel");
  assert.ok(lerVeredito('{"classe":"correta"}', CLASSES_EXECUCAO).motivo);
});

test("medida da rodada 3: citacao de figura, palavras e mediana", async () => {
  const { CITA_FIGURA, palavras, mediana } = await import("../ferramentas/medida-instrucao.mjs");
  for (const s of ["conforme a figura 160", "veja a Fig. 167", "no sentido da seta", "como na ilustração"]) {
    assert.match(s, CITA_FIGURA, s);
  }
  for (const s of ["a etiqueta fica na portinhola do tanque", "setas do pisca", "configure o painel"]) {
    assert.doesNotMatch(s, CITA_FIGURA, s);
  }
  assert.equal(palavras("  primeiro  pare o carro "), 4);
  assert.equal(palavras(undefined), 0);
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
  assert.equal(mediana([]), null);
});

// Adjudicacao das 48 (plano 2026-10-29-adjudicacao-48).
test("adjudicacao: decisiva e so onde exatamente uma regua diz incorreta", async () => {
  const { selecionarParaAdjudicar } = await import("../ferramentas/adjudicar-48.mjs");
  const marcasLeo = {
    "base:G1": { classe: "correta" },    // juiz incorreta -> decisiva
    "base:G2": { classe: "incorreta" },  // juiz desvio -> decisiva
    "sistema:G1": { classe: "incompleta" }, // juiz desvio, colapsa igual -> concordante
    "sistema:G2": { classe: "correta" }, // juiz desvio -> discorda, nao decide
    "base:G3": { classe: "incorreta" },  // juiz incorreta -> concordante
  };
  const juiz = { "base:G1": "incorreta", "base:G2": "desvio", "sistema:G1": "desvio", "sistema:G2": "desvio", "base:G3": "incorreta" };
  const r = selecionarParaAdjudicar({ marcasLeo, juiz, controles: 5 });
  assert.deepEqual(r.decisivas, ["base:G1", "base:G2"]);
  assert.deepEqual([...r.controles].sort(), ["base:G3", "sistema:G1"]);
  assert.throws(() => selecionarParaAdjudicar({ marcasLeo, juiz: { "base:G1": "correta" } }), /sem classe do juiz/);
});

test("adjudicacao: incorreta so com trecho; controles nao mudam classe", async () => {
  const { classeAdjudicada, aplicarAdjudicacao, consistenciaDosControles } = await import("../ferramentas/adjudicar-48.mjs");
  assert.equal(classeAdjudicada({ contradiz: true, trecho: "troque a cada 5 mil" }), "incorreta");
  assert.throws(() => classeAdjudicada({ contradiz: true, trecho: "  " }), /sem trecho/);
  assert.equal(classeAdjudicada({ contradiz: false, opcao: "n" }), "incompleta");
  assert.throws(() => classeAdjudicada({ contradiz: false, opcao: "i" }), /opcao invalida/);

  const marcasLeo = { "base:G1": { classe: "correta" }, "base:G3": { classe: "incorreta" } };
  const adj = {
    decisivas: ["base:G1"], controles: ["base:G3"],
    respostas: { "base:G1": { classe: "incorreta" }, "base:G3": { classe: "correta" } },
  };
  const final = aplicarAdjudicacao(marcasLeo, adj);
  assert.equal(final["base:G1"].classe, "incorreta");
  assert.equal(final["base:G3"].classe, "incorreta", "controle nao pode mudar a classe");
  assert.equal(marcasLeo["base:G1"].classe, "correta", "nao muta o original");
  assert.deepEqual(consistenciaDosControles(marcasLeo, adj), { iguais: 0, respondidos: 1, total: 1 });
  assert.throws(() => aplicarAdjudicacao(marcasLeo, { ...adj, respostas: {} }), /faltam 1 das 1/);
});
