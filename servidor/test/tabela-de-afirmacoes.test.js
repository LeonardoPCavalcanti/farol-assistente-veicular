// A tabela de afirmacoes cita linhas do registro a mao, e na noite de 31/10 a
// citacao saiu errada duas vezes seguidas (889 e 907 por 889 e 904). Este
// teste le cada linha da tabela que cita registro e tem fracao a/b no valor, e
// confere que toda fracao esta em alguma das linhas citadas.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tabela = readFileSync(new URL("../../docs/tabela-de-afirmacoes.md", import.meta.url), "utf8");
const registro = readFileSync(new URL("../dados/registro/experimentos.jsonl", import.meta.url), "utf8").split("\n");

/** Numeros de linha citados: "linha 847", "linhas 851 e 855", "linhas 874 a 885", "(835, 839)". */
function linhasCitadas(texto) {
  const out = new Set();
  const trechos = [...texto.matchAll(/linhas? ((?:\d{3,4}(?:, | e | a )?)+)/g), ...texto.matchAll(/\((\d{3,4}(?:, \d{3,4})*)\)/g)];
  for (const [, t] of trechos) {
    for (const [, de, ate] of t.matchAll(/(\d{3,4})(?: a (\d{3,4}))?/g)) {
      for (let n = Number(de); n <= Number(ate ?? de); n++) out.add(n);
    }
  }
  return [...out];
}

function conferirTabela(md, linhasDoRegistro) {
  const erros = [];
  let conferidas = 0;
  for (const l of md.split("\n").filter((x) => x.startsWith("| ") && !x.startsWith("|---"))) {
    const cel = l.split("|").map((c) => c.trim());
    const valor = cel[2] ?? "";
    const citadas = linhasCitadas(l);
    const fracoes = [...valor.matchAll(/(\d+)\/(\d+)/g)].map(([, a, b]) => [Number(a), Number(b)]);
    if (!citadas.length || !fracoes.length) continue;
    const doRegistro = citadas.map((n) => linhasDoRegistro[n - 1]).filter(Boolean).map((x) => JSON.parse(x));
    conferidas++;
    for (const [a, b] of fracoes) {
      if (!doRegistro.some((r) => r.acertos === a && r.total === b)) erros.push(`${a}/${b} nao esta nas linhas ${citadas.join(", ")}: ${cel[1].slice(0, 60)}`);
    }
  }
  return { conferidas, erros };
}

test("le as quatro formas de citar linha", () => {
  assert.deepEqual(linhasCitadas("idem, linha 847 | x"), [847]);
  assert.deepEqual(linhasCitadas("linhas 851 e 855"), [851, 855]);
  assert.deepEqual(linhasCitadas("linhas 874 a 877"), [874, 875, 876, 877]);
  assert.deepEqual(linhasCitadas("Recusa (835, 839)"), [835, 839]);
});

test("acusa fracao que nao esta na linha citada", () => {
  const reg = [JSON.stringify({ acertos: 3, total: 4 }), JSON.stringify({ acertos: 8, total: 12 })];
  // linhas 1 e 2 do registro de mentira, citadas com tres digitos como na tabela
  const falso = new Array(888).fill(null).concat(reg);
  assert.deepEqual(conferirTabela("| a | 3/4 e 8/12 | dev | x | linhas 889 e 890 | firme |", falso).erros, []);
  assert.equal(conferirTabela("| a | 3/4 e 8/12 | dev | x | linhas 889 e 891 | firme |", falso).erros.length, 1);
  // mesmo total, acertos errado
  assert.equal(conferirTabela("| a | 2/4 | dev | x | linha 889 | firme |", falso).erros.length, 1);
});

test("toda fracao da tabela de afirmacoes esta nas linhas que ela cita", () => {
  const { conferidas, erros } = conferirTabela(tabela, registro);
  assert.ok(conferidas >= 20, `so ${conferidas} linhas conferidas: o leitor da tabela quebrou`);
  assert.deepEqual(erros, []);
});
