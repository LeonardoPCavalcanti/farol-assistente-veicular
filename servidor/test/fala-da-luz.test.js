// A folha de conferencia mostra a fala que sai de falaDaLuz; estes testes
// garantem que e a mesma frase que o dominio entrega ao motorista.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { criarDominioSimbolos, falaDaLuz, ALERTA_NAO_PROSSEGUIR } from "../src/dominios/simbolos.js";

const ler = async (n) => JSON.parse(await readFile(new URL(`../dados/${n}`, import.meta.url), "utf8"));
const catalogo = await ler("simbolos.json");
const aparencias = await ler("aparencia.json");
const orientacoes = await ler("orientacao.json");

test("sem orientacao a fala e o significado limpo do manual", () => {
  const s = { cor: "amarelo", significado: "Pressao baixa \uE001 \u2192 ver pagina." };
  assert.equal(falaDaLuz(s, null), "Pressao baixa ver pagina.");
});

test("com orientacao a fala segue o molde 'A luz <cor> que acendeu pode indicar que'", () => {
  const s = { cor: "vermelho", significado: "x" };
  assert.equal(
    falaDaLuz(s, { pode_ser: "algo", o_que_fazer: "Pare." }),
    "A luz vermelha que acendeu pode indicar que algo. Pare.",
  );
});

test("a fala identificada pelo dominio e a de falaDaLuz", async () => {
  const d = criarDominioSimbolos(catalogo, aparencias, orientacoes);
  const s = catalogo.simbolos.find((x) => x.id === 20);
  const r = await d.responder("acendeu uma luz amarela parece um pneu", {});
  assert.equal(r.simbolo.id, 20);
  assert.equal(r.texto, falaDaLuz(s, orientacoes.simbolos["20"]));
  assert.equal(r.alerta, s.nao_prosseguir ? ALERTA_NAO_PROSSEGUIR : undefined);
});
