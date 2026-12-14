// Chaves de ablacao dos dominios. A ferramenta que as liga e desliga tem o
// teste proprio, em ablacao-ferramenta.test.js.
//
// Duas garantias. Com o padrao (nenhuma chave, ou todas ligadas) a resposta e
// a de antes das chaves existirem, prova por valores fixados com o codigo
// anterior. Cada chave desligada muda o escore no sentido que o comentario do
// codigo descreve, num catalogo pequeno montado aqui, sem os dados medidos.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarExpansor } from "../src/busca/vocabulario.js";
import { IndiceLexical } from "../src/busca/lexical.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url)));
const reais = {
  catalogo: await ler("simbolos.json"),
  aparencias: await ler("aparencia.json"),
  orientacoes: await ler("orientacao.json"),
  indice: await ler("indice.json"),
  vocabulario: await ler("vocabulario.json"),
};

const TUDO_LIGADO_SIMBOLOS = { aparencia: true, corMultiplicativa: true, coringa: true, idf: true };

// Valores tirados do codigo anterior as chaves, em 26/10, sem nenhuma chave.
const OURO_SIMBOLOS = [
  ["acendeu uma luz amarela parece um pneu", 20, [[20, 73.66], [21, 21.66], [25, 15.32]]],
  ["acendeu uma luz vermelha de bateria", 8, [[8, 21.66], [33, 3.66], [30, 2.28]]],
  ["luz amarela com exclamacao no painel", 25, [[25, 27.05], [20, 18.77], [15, 15.12]]],
];
const OURO_MANUAL = [
  ["onde fica o macaco do carro", "manual, pagina 163 e 222 (sem LLM)", 0.10419886534214859],
  ["qual a calibragem dos pneus", "manual, pagina 211 e 206 (sem LLM)", 0.5781545168322654],
  ["quem ganhou a copa de 2022", "manual, pagina 62 (sem LLM)", 0.08342577778142524],
];

for (const [nome, ablacao] of [["sem chaves", undefined], ["objeto vazio", {}], ["tudo ligado", TUDO_LIGADO_SIMBOLOS]]) {
  test(`simbolos, padrao (${nome}): mesma resposta de antes das chaves`, async () => {
    const d = criarDominioSimbolos(reais.catalogo, reais.aparencias, reais.orientacoes, ablacao);
    for (const [pergunta, id, candidatos] of OURO_SIMBOLOS) {
      const r = await d.responder(pergunta, {});
      assert.equal(r.simbolo.id, id, pergunta);
      assert.deepEqual(r.candidatos.map((c) => [c.id, c.escore]), candidatos, pergunta);
    }
  });
}

for (const [nome, ablacao] of [["sem chaves", undefined], ["objeto vazio", {}], ["tudo ligado", { coberturaIdf: true }]]) {
  test(`manual, padrao (${nome}): mesma confianca de antes das chaves`, async () => {
    const d = criarDominioManual(reais.indice, null, reais.vocabulario, null, ablacao);
    for (const [pergunta, fonte, confianca] of OURO_MANUAL) {
      const r = await d.responder(pergunta, {});
      assert.equal(r.fonte, fonte, pergunta);
      assert.equal(r.confianca, confianca, pergunta);
    }
  });
}

// Catalogo de brinquedo: so os campos que o dominio le.
const sim = (id, cor, significado) =>
  ({ id, cor, significado, paginas_manual: [10], pagina_tabela: 5, imagem: "", nao_prosseguir: false });
const catalogo = {
  simbolos: [
    sim(1, "vermelho", "Bateria descarregada"),
    sim(2, "branco", "Bateria do controle remoto fraca"),
    sim(3, "amarelo", "Pressao dos pneus muito baixa"),
    sim(4, "amarelo", "Luz de advertencia central. Observar as informa\u00e7\u00f5es adicionais no display do instrumento combinado"),
    sim(5, "verde", "Freio de estacionamento acionado"),
  ],
};
const aparencias = { simbolos: { 3: { aparencia: "ferradura com exclamacao", termos: ["pneu murcho"] } } };
const dominio = (ablacao) => criarDominioSimbolos(catalogo, aparencias, null, ablacao);
const escoreDe = (lista, id) => lista.find((r) => r.s.id === id)?.escore;
const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test("aparencia desligada: a descricao casa so contra o significado", () => {
  assert.ok(escoreDe(dominio().ranquear("ferradura"), 3) > 0);
  assert.deepEqual(dominio({ aparencia: false }).ranquear("ferradura"), []);
  // O significado continua casando: "pressao" so existe nele.
  assert.ok(escoreDe(dominio({ aparencia: false }).ranquear("pressao"), 3) > 0);
});

test("corMultiplicativa desligada: a cor soma ou subtrai 4 pontos fixos", () => {
  const base = escoreDe(dominio().ranquear("bateria"), 1);
  perto(escoreDe(dominio().ranquear("bateria vermelha"), 1), base * 1.6);
  const off = dominio({ corMultiplicativa: false }).ranquear("bateria vermelha");
  perto(escoreDe(off, 1), base + 4);
  const branca = escoreDe(dominio({ corMultiplicativa: false }).ranquear("bateria"), 2);
  // A branca perde 4 pontos e, com escore abaixo de 4, sai do ranking.
  assert.ok(branca < 4);
  assert.equal(escoreDe(off, 2), undefined);
});

test("coringa desligado: sem a penalidade de 0,45", () => {
  const on = escoreDe(dominio().ranquear("informacoes adicionais display"), 4);
  const off = escoreDe(dominio({ coringa: false }).ranquear("informacoes adicionais display"), 4);
  perto(off, on / 0.45);
});

test("idf desligado: cada termo vale o proprio peso, sem idf", () => {
  // freio e estacionamento so aparecem no significado do 5, peso 1 cada.
  perto(escoreDe(dominio({ idf: false }).ranquear("freio estacionamento"), 5), 2);
  assert.ok(escoreDe(dominio().ranquear("freio estacionamento"), 5) > 2);
});

test("coberturaIdf desligada: cobertura com peso 1 por termo", async () => {
  // "carro" e comum e nao esta no trecho do macaco: com idf ele quase nao
  // pesa; com peso 1 ele vale o mesmo que "macaco" e dilui a cobertura.
  const trechos = [
    { id: "t0", pagina: 1, texto: "macaco porta malas" },
    { id: "t1", pagina: 2, texto: "carro motor" },
    { id: "t2", pagina: 3, texto: "carro farol" },
    { id: "t3", pagina: 4, texto: "carro freio" },
    { id: "t4", pagina: 5, texto: "carro banco" },
  ];
  const indice = { trechos, total_trechos: trechos.length };
  const vocab = { expansoes: {} };
  const q = "macaco carro";
  const on = await criarDominioManual(indice, null, vocab).responder(q, {});
  const off = await criarDominioManual(indice, null, vocab, null, { coberturaIdf: false }).responder(q, {});
  assert.match(on.fonte, /^manual, pagina 1 /);
  assert.ok(off.confianca < on.confianca);
  const ex = criarExpansor(vocab);
  const lex = new IndiceLexical(trechos);
  const razao = ex.cobertura(q, trechos[0].texto) / ex.cobertura(q, trechos[0].texto, (t) => lex.idf(t));
  perto(off.confianca, on.confianca * razao);
});

test("massa desligada: a cobertura e so a proporcao, sem cobertos/(cobertos+7)", async () => {
  const trechos = [
    { id: "t0", pagina: 1, texto: "macaco porta malas" },
    { id: "t1", pagina: 2, texto: "carro motor" },
    { id: "t2", pagina: 3, texto: "carro farol" },
  ];
  const indice = { trechos, total_trechos: trechos.length };
  const vocab = { expansoes: {} };
  const q = "macaco carro";
  const on = await criarDominioManual(indice, null, vocab).responder(q, {});
  const off = await criarDominioManual(indice, null, vocab, null, { massa: false }).responder(q, {});
  // So "macaco" esta coberto no trecho 0: cobertos e o peso dele, e a massa
  // que sai da conta e esse peso sobre ele mais 7.
  const cobertos = Math.max(0.05, new IndiceLexical(trechos).idf("macaco"));
  perto(off.confianca, on.confianca / (cobertos / (cobertos + 7)));
  assert.ok(off.confianca > on.confianca);
});

test("massa desligada direto no expansor: a cobertura e a proporcao", () => {
  const ex = criarExpansor({ expansoes: {} });
  // Um de dois termos coberto, peso 1: proporcao 0,5.
  perto(ex.cobertura("macaco carro", "macaco porta malas", () => 1, { massa: false }), 0.5);
  perto(ex.cobertura("macaco carro", "macaco porta malas", () => 1), 0.5 * (1 / 8));
});

test("constanteMassa troca o 7 do fator de massa", () => {
  const ex = criarExpansor({ expansoes: {} });
  // Um de dois termos coberto, peso 1: proporcao 0,5 e massa 1/(1+k).
  perto(ex.cobertura("macaco carro", "macaco porta malas", () => 1, { constanteMassa: 3 }), 0.5 * (1 / 4));
  perto(ex.cobertura("macaco carro", "macaco porta malas", () => 1, { constanteMassa: 7 }),
    ex.cobertura("macaco carro", "macaco porta malas", () => 1));
});
