// Folha de conferencia das orientacoes: a fala mostrada e a real, a marcacao
// perde a validade quando o texto muda, e a loja nao perde marcacoes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  montarFolha, resumo, validarMarcacao, criarLojaDeConferencia, digitalDe,
} from "../src/conferencia.js";
import { falaDaLuz } from "../src/dominios/simbolos.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const dados = {
  catalogo: await ler("simbolos.json"),
  aparencias: await ler("aparencia.json"),
  orientacoes: await ler("orientacao.json"),
  indice: await ler("indice.json"),
};

test("a folha tem as 35 luzes, as de parar primeiro", () => {
  const itens = montarFolha(dados);
  assert.equal(itens.length, 35);
  const parar = itens.filter((i) => i.urgencia === "parar").length;
  assert.ok(parar > 0);
  assert.ok(itens.slice(0, parar).every((i) => i.urgencia === "parar"));
});

test("a fala da folha e a do dominio, e cada pagina citada traz o texto do manual", () => {
  for (const i of montarFolha(dados)) {
    const s = dados.catalogo.simbolos.find((x) => x.id === i.id);
    assert.equal(i.fala, falaDaLuz(s, dados.orientacoes.simbolos[String(i.id)]));
    assert.equal(i.trechos.length, i.paginas.length);
    for (const t of i.trechos) assert.ok(t.texto.length > 0, `pagina ${t.pagina} da luz ${i.id} sem texto`);
  }
});

test("luz marcada como nao prosseguir mostra o alerta", () => {
  const i = montarFolha(dados).find((x) => dados.catalogo.simbolos.find((s) => s.id === x.id).nao_prosseguir);
  assert.ok(i, "o catalogo tem ao menos uma luz de nao prosseguir");
  assert.match(i.alerta, /Nao prosseguir/);
});

test("marcacao vale so para o texto conferido", () => {
  const [primeiro] = montarFolha(dados);
  const conferencias = { [primeiro.id]: { estado: "ok", digital: primeiro.digital } };
  assert.equal(montarFolha(dados, conferencias)[0].conferencia.valida, true);

  const mudado = structuredClone(dados);
  mudado.orientacoes.simbolos[String(primeiro.id)].o_que_fazer += " Texto novo.";
  const depois = montarFolha(mudado, conferencias).find((i) => i.id === primeiro.id);
  assert.equal(depois.conferencia.valida, false);
  assert.deepEqual(resumo(montarFolha(mudado, conferencias)), {
    total: 35, ok: 0, corrigir: 0, desatualizada: 1, pendente: 34,
  });
});

test("a digital muda com fala, urgencia, paginas ou alerta", () => {
  const base = { fala: "a", urgencia: "parar", paginas: [1], alerta: null };
  const d = digitalDe(base);
  assert.notEqual(digitalDe({ ...base, fala: "b" }), d);
  assert.notEqual(digitalDe({ ...base, urgencia: "oficina" }), d);
  assert.notEqual(digitalDe({ ...base, paginas: [2] }), d);
  assert.notEqual(digitalDe({ ...base, alerta: "pare" }), d);
});

test("validarMarcacao recusa o que nao serve", () => {
  const itens = montarFolha(dados);
  const i = itens[0];
  const boa = { id: i.id, estado: "ok", avaliador: "Leo", digital: i.digital };
  assert.ok(validarMarcacao(boa, itens).marcacao);
  assert.match(validarMarcacao({ ...boa, id: 999 }, itens).erro, /desconhecido/);
  assert.match(validarMarcacao({ ...boa, estado: "talvez" }, itens).erro, /estado/);
  assert.match(validarMarcacao({ ...boa, avaliador: "  " }, itens).erro, /avaliador/);
  assert.match(validarMarcacao({ ...boa, avaliador: "x".repeat(61) }, itens).erro, /avaliador/);
  assert.match(validarMarcacao({ ...boa, estado: "corrigir" }, itens).erro, /nota/);
  assert.ok(validarMarcacao({ ...boa, estado: "corrigir", nota: "falta dizer X" }, itens).marcacao);
  assert.match(validarMarcacao({ ...boa, nota: "x".repeat(2001) }, itens).erro, /nota/);
  assert.match(validarMarcacao({ ...boa, digital: "velha" }, itens).erro, /recarregue/);
});

test("loja grava, rele do disco e nao perde marcacao em gravacoes simultaneas", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "conferencia-"));
  try {
    const caminho = path.join(dir, "c.json");
    const loja = criarLojaDeConferencia(caminho);
    assert.deepEqual(await loja.listar(), {});
    await Promise.all([1, 2, 3].map((id) =>
      loja.gravar({ id, estado: "ok", nota: "", avaliador: "Leo", digital: "d" + id })));
    const relida = await criarLojaDeConferencia(caminho).listar();
    assert.deepEqual(Object.keys(relida).sort(), ["1", "2", "3"]);
    assert.equal(relida["2"].digital, "d2");
    assert.ok(relida["2"].em);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("erro de leitura que nao e ENOENT rejeita em vez de virar vazio", async () => {
  const fs = {
    readFile: async () => { const e = new Error("ocupado"); e.code = "EBUSY"; throw e; },
  };
  const loja = criarLojaDeConferencia("x.json", fs);
  await assert.rejects(loja.listar(), /ocupado/);
  await assert.rejects(loja.gravar({ id: 1, estado: "ok", nota: "", avaliador: "Leo", digital: "d" }), /ocupado/);
});
