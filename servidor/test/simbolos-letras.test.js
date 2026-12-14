// Letra e sigla curta identificam a luz. O tokenizador da busca descarta
// palavra de ate 2 letras, e com isso o "p" do freio de estacionamento e o
// "tc" do controle de tracao sumiam da descricao e do catalogo. As frases sao
// as do teste de voz de 29/10 no Poco, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos } from "../src/dominios/simbolos.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url)));
const d = criarDominioSimbolos(
  await ler("simbolos.json"),
  await ler("aparencia.json"),
  await ler("orientacao.json")
);

test("a pendencia juntada com 'parece com um p' acha o freio de estacionamento", async () => {
  // E a frase que o dialogo monta: pergunta original mais a resposta.
  const r = await d.responder("apareceu uma luz vermelha do meu painel Parece com um p", {});
  assert.equal(r.simbolo?.id, 2);
});

test("'no meu carro' nao puxa a tampa traseira quando a letra foi dita", async () => {
  const r = await d.responder("acendeu uma luz vermelha no meu carro que parece com um p", {});
  assert.equal(r.simbolo?.id, 2);
  assert.equal(r.ambiguo, false);
});

test("sigla de duas letras conta", async () => {
  const r = await d.responder("acendeu uma luz amarela escrito tc", {});
  assert.equal(r.simbolo?.id, 21);
});

test("artigo de uma letra nao vira letra do desenho", async () => {
  const r = await d.responder("acendeu uma luz amarela com o desenho de um pneu e a exclamacao", {});
  assert.equal(r.simbolo?.id, 20);
});

test("'no meu carro' e contexto, nao desenho: pede a descricao", async () => {
  const r = await d.responder("acendeu uma luz vermelha no meu carro", {});
  assert.equal(r.fonte, "pedido de descricao");
  assert.equal(r.pendencia?.candidatos, null);
});

test("resposta fora dos candidatos volta ao catalogo inteiro em vez de recusar", async () => {
  const pendencia = { dominio: "simbolos", pergunta: "acendeu uma luz vermelha de carro", cor: "vermelho", candidatos: [9, 10] };
  const r = await d.responder("acendeu uma luz vermelha de carro Ela se parece com um P", { extras: { pendencia } });
  assert.equal(r.simbolo?.id, 2);
});

test("resposta que escolhe entre os candidatos continua restrita a eles", async () => {
  const pendencia = { dominio: "simbolos", pergunta: "acendeu uma luz vermelha de carro", cor: "vermelho", candidatos: [9, 10] };
  const r = await d.responder("acendeu uma luz vermelha de carro a da tampa traseira", { extras: { pendencia } });
  assert.equal(r.simbolo?.id, 9);
});

test("o reconhecedor escreve a letra por extenso: 'um pe' e a letra P", async () => {
  const r = await d.responder("acendeu uma luz vermelha no meu carro Ela se parece com um pé", {});
  assert.equal(r.simbolo?.id, 2);
});

test("'de' e 'e' continuam palavras, nao letras por extenso", async () => {
  const r = await d.responder("acendeu uma luz amarela com o desenho de um pneu e a exclamacao", {});
  assert.equal(r.simbolo?.id, 20);
});
