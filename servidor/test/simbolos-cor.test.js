// Luz descrita sem cor (29/10): "O que significa a luz da bateria?" respondia
// sobre a luz branca da bateria do celular, e "a luz do oleo" sobre a amarela
// do nivel, quando a vermelha (carga da bateria, pressao do oleo) e a que
// manda parar. Quando a descricao serve a luzes de cores diferentes, o
// dominio pergunta a cor. As frases sao de teste, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";
import { criarRoteador } from "../src/dominios/roteador.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { criarDialogo } from "../src/conversa/dialogo.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const simbolos = () => criarDominioSimbolos(
  JSON.parse(JSON.stringify(catalogo)), aparencias, orientacoes);
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");
const dialogo = () => criarDialogo({ roteador: criarRoteador([simbolos()]), memoria: criarMemoriaDeSessao() });

test("bateria sem cor pergunta a cor, e a pergunta cita as duas", async () => {
  const r = await simbolos().responder("O que significa a luz da bateria?", {});
  assert.equal(r.fonte, "pedido de descricao");
  assert.equal(r.simbolo, undefined);
  assert.match(r.texto, /vermelha/);
  assert.match(r.texto, /branca/);
  assert.equal(r.pendencia?.pediuCor, true);
});

test("oleo sem cor pergunta a cor: a vermelha e a da pressao", async () => {
  const r = await simbolos().responder("acendeu a luz do oleo", {});
  assert.equal(r.fonte, "pedido de descricao");
  assert.match(r.texto, /vermelha/);
  assert.match(r.texto, /amarela/);
});

test("a cor dita na resposta escolhe a luz", async () => {
  const d = dialogo();
  const a = await d.responder("s1", "O que significa a luz da bateria?");
  assert.equal(a.abriu_pendencia, true);
  const b = await d.responder("s1", "vermelha");
  assert.equal(b.fechou_pendencia, true);
  assert.equal(b.resultado.resposta.simbolo.id, 8);
  const d2 = dialogo();
  await d2.responder("s1", "O que significa a luz da bateria?");
  const c = await d2.responder("s1", "é branca");
  assert.equal(c.resultado.resposta.simbolo.id, 33);
});

test("sem a cor de novo, diz o que cada cor significa em vez de chutar", async () => {
  const d = dialogo();
  await d.responder("s1", "O que significa a luz da bateria?");
  const b = await d.responder("s1", "não sei");
  const texto = b.resultado.resposta.texto;
  assert.match(texto, /Se for vermelha/);
  assert.match(texto, /Se for branca/);
  assert.equal(b.abriu_pendencia, false);
});

test("com a cor dita, responde direto como antes", async () => {
  const r = await simbolos().responder("acendeu a luz vermelha da bateria", {});
  assert.equal(r.simbolo?.id, 8);
});

test("descricao que so serve a uma cor nao pergunta nada", async () => {
  for (const [frase, id] of [["acendeu a luz do cinto", 7], ["apareceu a luz do motor", 16], ["acendeu a luz de pneu", 20]]) {
    const r = await simbolos().responder(frase, {});
    assert.equal(r.simbolo?.id, id, frase);
  }
});

test("sem a cor, a opcao que manda parar diz para parar", async () => {
  const d = dialogo();
  await d.responder("s1", "acendeu a luz do oleo");
  const b = await d.responder("s1", "não sei");
  const texto = b.resultado.resposta.texto;
  const vermelha = texto.slice(texto.indexOf("Se for vermelha"));
  assert.match(vermelha, /[Pp]are em (um )?(local|lugar) seguro/);
  // A amarela nao manda parar: o aviso fica so na frase da vermelha.
  assert.doesNotMatch(texto.slice(0, texto.indexOf("Se for vermelha")), /n[aã]o prosseguir/i);
});
