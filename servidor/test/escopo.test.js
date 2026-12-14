import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizarParaEscopo, maiorSemelhanca, classificar, pisoPorPercentil, criarPorteiro, exemplosPorClasse,
} from "../src/busca/escopo.js";
import { criarDominioManual } from "../src/dominios/manual.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { configComIndice } from "../ferramentas/comum.mjs";
import { config } from "../src/config.js";
import { carregarPorteiro } from "../src/montagem.js";

const v = (...x) => {
  const n = Math.hypot(...x) || 1;
  return Float32Array.from(x.map((y) => y / n));
};
const EXEMPLOS = { dentro: [v(1, 0, 0), v(0.9, 0.1, 0)], longe: [v(0, 1, 0), v(0, 0.9, 0.1)] };

test("a normalizacao tira acento, caixa e pontuacao", () => {
  assert.equal(normalizarParaEscopo("Como desligo o ASR?"), "como desligo o asr");
  assert.equal(normalizarParaEscopo("  Qual a pressão,  do pneu?! "), "qual a pressao do pneu");
});

test("a maior semelhanca e o maior produto interno", () => {
  assert.ok(Math.abs(maiorSemelhanca(v(1, 0, 0), EXEMPLOS.dentro) - 1) < 1e-6);
  assert.ok(Math.abs(maiorSemelhanca(v(1, 0, 0), EXEMPLOS.longe)) < 1e-6);
  assert.equal(maiorSemelhanca(v(1, 0, 0), []), -Infinity);
});

test("o vizinho mais proximo decide: perto de exemplo de dentro passa, perto de exemplo de fora e vetado", () => {
  const dentro = classificar(v(0.95, 0.05, 0), EXEMPLOS);
  assert.equal(dentro.dentro, true);
  assert.equal(dentro.motivo, null);
  const fora = classificar(v(0.05, 0.95, 0), EXEMPLOS);
  assert.equal(fora.dentro, false);
  assert.equal(fora.motivo, "vizinho de fora");
  assert.ok(fora.semLonge > fora.semDentro);
});

test("no empate a pergunta passa: o porteiro so veta com evidencia", () => {
  const r = classificar(v(1, 1, 0), { dentro: [v(1, 0, 0)], longe: [v(0, 1, 0)] });
  assert.equal(r.dentro, true);
});

test("o piso veta a pergunta que nao se parece com nenhum exemplo de dentro", () => {
  const longeDeTudo = v(0.3, 0, 1);
  assert.equal(classificar(longeDeTudo, EXEMPLOS).dentro, true);
  const comPiso = classificar(longeDeTudo, EXEMPLOS, 0.5);
  assert.equal(comPiso.dentro, false);
  assert.equal(comPiso.motivo, "abaixo do piso");
});

test("o piso sai dos exemplos: percentil da semelhanca com o outro exemplo de dentro mais proximo", () => {
  const dentro = [v(1, 0, 0), v(1, 0, 0), v(0, 1, 0), v(0, 1, 0), v(0, 0, 1)];
  // Quatro exemplos tem um gemeo (semelhanca 1) e um nao tem nenhum (0).
  assert.ok(Math.abs(pisoPorPercentil(dentro, 0) - 0) < 1e-6);
  assert.ok(Math.abs(pisoPorPercentil(dentro, 50) - 1) < 1e-6);
});

test("o porteiro embute a pergunta normalizada, como consulta", async () => {
  const pedidos = [];
  const provedor = { async embutir(textos, papel) { pedidos.push({ textos, papel }); return [v(0, 1, 0)]; } };
  const porteiro = criarPorteiro(EXEMPLOS, provedor);
  const r = await porteiro.avaliar("Que horas são?");
  assert.deepEqual(pedidos, [{ textos: ["que horas sao"], papel: "query" }]);
  assert.equal(r.dentro, false);
});

test("o arquivo de vetores vira exemplos de dentro e de longe; a classe perto fica de fora", () => {
  const ex = exemplosPorClasse({ exemplos: [
    { id: "E1", classe: "dentro", vetor: [1, 0] }, { id: "E2", classe: "longe", vetor: [0, 1] },
    { id: "E3", classe: "perto", vetor: [1, 1] },
  ] });
  assert.equal(ex.dentro.length, 1);
  assert.equal(ex.longe.length, 1);
  assert.ok(ex.dentro[0] instanceof Float32Array);
});

const INDICE = { total_trechos: 1, trechos: [{ id: "p1-1", pagina: 1, texto: "O tempo de viagem em horas e minutos aparece no painel." }] };

test("pergunta vetada pelo porteiro sai do manual marcada, sem chamar o modelo de linguagem", async () => {
  let chamadas = 0;
  const llm = { responder() { chamadas++; return (async function* () { yield "x"; })(); } };
  const porteiro = { async avaliar() { return { dentro: false, motivo: "vizinho de fora" }; } };
  const manual = criarDominioManual(INDICE, llm, null, null, { porteiro });
  const r = await manual.responder("que horas sao");
  assert.equal(r.vetado, "escopo");
  assert.equal(r.suportada, true);
  assert.equal(chamadas, 0);
  assert.equal(r.fluxo, undefined);
  assert.deepEqual(manual.porteiro, { feitas: 1, vetos: 1, quedas: 0 });
});

test("pergunta aceita pelo porteiro segue como antes", async () => {
  const porteiro = { async avaliar() { return { dentro: true, motivo: null }; } };
  const manual = criarDominioManual(INDICE, null, null, null, { porteiro });
  const r = await manual.responder("tempo de viagem em horas");
  assert.equal(r.vetado, undefined);
  assert.deepEqual(manual.porteiro, { feitas: 1, vetos: 0, quedas: 0 });
});

test("se o servico de embeddings cai o porteiro nao veta, e a queda e contada", async () => {
  const porteiro = { async avaliar() { throw new Error("fora do ar"); } };
  const avisos = [];
  const original = console.warn;
  console.warn = (m) => avisos.push(m);
  try {
    const manual = criarDominioManual(INDICE, null, null, null, { porteiro });
    const r = await manual.responder("tempo de viagem em horas");
    assert.equal(r.vetado, undefined);
    assert.deepEqual(manual.porteiro, { feitas: 0, vetos: 0, quedas: 1 });
    assert.equal(avisos.length, 1);
  } finally {
    console.warn = original;
  }
});

test("o roteador recusa a resposta vetada mesmo com confianca acima do limiar, e diz por que", async () => {
  const vetada = { nome: "manual", async responder() { return { suportada: true, confianca: 0.9, texto: "t", vetado: "escopo" }; } };
  const r = await criarRoteador([vetada], "especificidade").rotear("que horas sao");
  assert.equal(r.dominio, null);
  assert.equal(r.motivo, "fora de escopo pelo porteiro");
  const livre = { nome: "manual", async responder() { return { suportada: true, confianca: 0.9, texto: "t" }; } };
  assert.equal((await criarRoteador([livre], "especificidade").rotear("x")).dominio, "manual");
});

test("a resposta vetada nao impede o dominio seguinte de responder", async () => {
  const vetada = { nome: "manual", async responder() { return { suportada: true, confianca: 0.9, texto: "t", vetado: "escopo" }; } };
  const outro = { nome: "conect2ai", async responder() { return { suportada: true, confianca: 0.9, texto: "u" }; } };
  const r = await criarRoteador([vetada, outro], "especificidade").rotear("x");
  assert.equal(r.dominio, "conect2ai");
});

test("a linha do registro so ganha o porteiro quando ele esta ligado", () => {
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual" }), { llm: false });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", PORTEIRO: "nenhum" }), { llm: false });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", PORTEIRO: "embeddings" }), { llm: false, porteiro: "embeddings" });
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", PORTEIRO: "embeddings", PORTEIRO_PISO: "5", INDICE: "indice-v2.json" }),
    { llm: false, indice: "indice-v2.json", porteiro: "embeddings", porteiro_piso: 5 });
});

const ARQUIVO = { exemplos: [
  { id: "E1", classe: "dentro", vetor: [1, 0, 0] }, { id: "E2", classe: "dentro", vetor: [1, 0, 0] },
  { id: "E3", classe: "longe", vetor: [0, 1, 0] }, { id: "E4", classe: "perto", vetor: [0, 0, 1] },
] };
const calado = { log() {}, warn() {} };

test("desligado, o porteiro nao existe e nenhum arquivo e lido", async () => {
  const antes = { ...config.porteiro };
  config.porteiro.modo = "nenhum";
  try {
    const p = await carregarPorteiro(calado, { carregar() { throw new Error("nao devia ler"); } });
    assert.equal(p, null);
  } finally { Object.assign(config.porteiro, antes); }
});

test("ligado, o porteiro le os exemplos, calcula o piso pedido e usa o provedor local", async () => {
  const antes = { ...config.porteiro };
  Object.assign(config.porteiro, { modo: "embeddings", piso: 5 });
  try {
    let lido = null;
    const p = await carregarPorteiro(calado, {
      async carregar(caminho) { lido = caminho; return ARQUIVO; },
      criarProvedor(cfg) { assert.equal(cfg, config.embeddings.local); return { async embutir() { return [v(0, 1, 0)]; } }; },
    });
    assert.equal(lido, "../dados/escopo/vetores-escopo.json");
    assert.ok(Math.abs(p.piso - 1) < 1e-6);
    assert.equal((await p.avaliar("que horas sao")).dentro, false);
  } finally { Object.assign(config.porteiro, antes); }
});

test("ligado e sem o arquivo de vetores, o erro aparece em vez de o sistema rodar sem porteiro", async () => {
  const antes = { ...config.porteiro };
  config.porteiro.modo = "embeddings";
  try {
    await assert.rejects(carregarPorteiro(calado, { async carregar() { throw new Error("ENOENT"); } }), /ENOENT/);
  } finally { Object.assign(config.porteiro, antes); }
});

const { deixarUmDeFora, escolherVariante } = await import("../ferramentas/porteiro-sozinho.mjs");

test("deixar um de fora classifica cada exemplo pelos outros", () => {
  const ex = { dentro: [v(1, 0, 0), v(0.9, 0.1, 0), v(0, 0, 1)], longe: [v(0, 1, 0), v(0, 0.9, 0.1)] };
  // O terceiro exemplo de dentro so tem vizinho entre os de fora: erra. Os de fora acertam.
  assert.deepEqual(deixarUmDeFora(ex), { dentro: [2, 3], longe: [2, 2] });
});

test("a variante escolhida e a que menos veta manual; no empate a que mais veta fora; depois a primeira", () => {
  const a = { nome: "sem-piso", manualVetadas: 1, foraVetadas: 5 };
  const b = { nome: "piso-p5", manualVetadas: 1, foraVetadas: 7 };
  const c = { nome: "piso-p10", manualVetadas: 3, foraVetadas: 9 };
  assert.equal(escolherVariante([a, b, c]).nome, "piso-p5");
  assert.equal(escolherVariante([a, { ...b, foraVetadas: 5 }, c]).nome, "sem-piso");
  assert.equal(escolherVariante([a, b, { ...c, manualVetadas: 0 }]).nome, "piso-p10");
});

const { contarPorGrupo } = await import("../ferramentas/sondas-escopo.mjs");

test("a contagem por grupo separa manual, outro dominio e recusa", () => {
  const c = contarPorGrupo([
    { grupo: "perto", dominio: "manual" }, { grupo: "perto", dominio: "nenhum" }, { grupo: "perto", dominio: "simbolos" },
    { grupo: "longe-novo", dominio: "nenhum" },
  ]);
  assert.deepEqual(c.perto, { total: 3, manual: 1, outro: 1, recusadas: 1 });
  assert.deepEqual(c["longe-novo"], { total: 1, manual: 0, outro: 0, recusadas: 1 });
  assert.deepEqual(c["dentro-espelho"], { total: 0, manual: 0, outro: 0, recusadas: 0 });
});

test("o porteiro desiste da consulta que nao volta, para o dominio seguir sem veto", async () => {
  const provedor = { embutir() { return new Promise(() => {}); } };
  const porteiro = criarPorteiro(EXEMPLOS, provedor, { limiteMs: 20 });
  await assert.rejects(porteiro.avaliar("que horas sao"), /tempo esgotado/);
});

test("pergunta vetada nao leva alerta de parada, mesmo que o trecho achado seja de nao prosseguir", async () => {
  const indice = { total_trechos: 1, trechos: [{ id: "p1-1", pagina: 1, texto: "Não prosseguir! Parar o veículo imediatamente e desligar o motor." }] };
  const livre = criarDominioManual(indice, null, null, null, {});
  assert.ok((await livre.responder("devo prosseguir com o veiculo")).alerta);
  const porteiro = { async avaliar() { return { dentro: false } } };
  const vetado = criarDominioManual(indice, null, null, null, { porteiro });
  const r = await vetado.responder("devo prosseguir com o veiculo");
  assert.equal(r.vetado, "escopo");
  assert.equal(r.alerta, undefined);
});

test("o registro so anota o porteiro com o valor que de fato o liga", () => {
  assert.deepEqual(configComIndice({ llm: false }, { CAPTURA_SIMBOLOS: "atual", PORTEIRO: "embedings" }), { llm: false });
});
