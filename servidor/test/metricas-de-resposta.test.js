// Metricas sem juiz da Emenda 3 (31/10). As respostas e trechos daqui sao de
// teste; os casos de G041 e do "2019" repetem o que a primeira rodada contra o
// braco N mostrou: o primeiro e invencao, o segundo e o carro do prompt.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  especificosDe, inventados, primeiraPessoa, citaPaginaCanonica, medir,
} from "../ferramentas/metricas-de-resposta.mjs";

const trecho = { id: "p1-1", texto: "Calibre com 2.3 bar. ATENÇÃO\nO ABS ajuda na frenagem." };

test("especificos: numero com virgula decimal e sigla, sem repetir", () => {
  assert.deepEqual(especificosDe("Use 2,3 bar e 2.3 bar; o ABS e o ESC."), ["2,3", "ABS", "ESC"]);
  // maiusculas dentro de palavra de caixa mista nao sao sigla
  assert.deepEqual(especificosDe("um eXEMPLO e um OKa"), []);
});

test("inventado: o que nao esta no trecho, como palavra inteira", () => {
  assert.deepEqual(inventados("Calibre com 2,3 bar; o ABS ajuda.", [trecho]), []);
  assert.deepEqual(inventados("Gire a chave para ON e use 2,5 bar.", [trecho]), ["2,5", "ON"]);
  // "AT" so existe dentro de "ATENCAO": nao conta como estar no trecho
  assert.deepEqual(inventados("O controle (AT) nao liga.", [trecho]), ["AT"]);
});

test("o carro do prompt de sistema nao e invencao", () => {
  assert.deepEqual(inventados("O Polo 2019 usa gasolina.", [trecho]), []);
  assert.deepEqual(inventados("O Polo 2019 usa gasolina.", [trecho], ""), ["2019"]);
});

test("primeira pessoa fora da frase de recusa", () => {
  assert.equal(primeiraPessoa("Não encontrei isso no manual do carro."), false);
  assert.equal(primeiraPessoa("Eu tenho freio ABS."), true);
  assert.equal(primeiraPessoa("O meu motor e 1.0."), true);
  assert.equal(primeiraPessoa("A meudeza nao e palavra."), false);
});

test("pagina canonica citada no texto", () => {
  assert.equal(citaPaginaCanonica("Veja a página 163.", "manual, pagina 163"), true);
  assert.equal(citaPaginaCanonica("Veja a página 160.", "manual, pagina 163"), false);
  assert.equal(citaPaginaCanonica("Sem pagina.", ""), null);
});

test("medir: so respostas geradas do manual, e a divisao pelo treino", () => {
  const respostas = [
    { id: "A", obtido: "manual", trechos: [trecho], texto: "Gire para ON.", fonte: "manual, pagina 1" },
    { id: "B", obtido: "manual", trechos: [{ id: "p9-9", texto: "nada" }], texto: "Abra a tampa devagar agora.", fonte: "x" },
    { id: "C", obtido: "manual", trechos: [trecho], texto: "Não encontrei isso no manual do carro.", fonte: "recusa" },
    { id: "D", obtido: "simbolos", trechos: [], texto: "Luz do ABS.", fonte: "manual" },
  ];
  const m = medir(respostas, { doTreino: new Set(["p1-1"]) });
  assert.equal(m.todas.n, 2);
  assert.equal(m.todas.com_inventado, 1);
  assert.deepEqual(m.todas.inventados, [{ id: "A", inv: ["ON"] }]);
  assert.equal(m.dentro_do_treino.n, 1);
  assert.equal(m.fora_do_treino.n, 1);
  assert.equal(m.todas.palavras_mediana, 4);
});
