import { test } from "node:test";
import assert from "node:assert/strict";
import { mediana, percentil, resumir, regressaoLinear } from "../src/telemetria/estatistica.js";

test("mediana de quantidade impar e o valor do meio, sem depender da ordem", () => {
  assert.equal(mediana([9, 1, 5]), 5);
});

test("mediana de quantidade par e a media dos dois do meio", () => {
  assert.equal(mediana([4, 1, 3, 2]), 2.5);
});

test("mediana ignora null e undefined", () => {
  assert.equal(mediana([null, 10, undefined, 20, 30]), 20);
});

test("sem valores validos a mediana e o percentil sao null", () => {
  assert.equal(mediana([]), null);
  assert.equal(mediana([null, null]), null);
  assert.equal(percentil([], 90), null);
});

test("p90 de 10 valores interpola entre o nono e o decimo", () => {
  const v = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
  // posicao 0.9 * 9 = 8.1: 90 + 0.1 * (100 - 90)
  assert.ok(Math.abs(percentil(v, 90) - 91) < 1e-9);
});

test("percentil nos extremos devolve o minimo e o maximo", () => {
  assert.equal(percentil([7, 3, 5], 0), 3);
  assert.equal(percentil([7, 3, 5], 100), 7);
});

test("percentil de um valor so e esse valor", () => {
  assert.equal(percentil([42], 90), 42);
});

test("percentil nao altera o vetor de entrada", () => {
  const v = [3, 1, 2];
  percentil(v, 50);
  assert.deepEqual(v, [3, 1, 2]);
});

test("resumir agrupa por chave, conta so os validos e traz mediana e p90", () => {
  const linhas = [
    { dominio: "manual", ttft_ms: 100 },
    { dominio: "manual", ttft_ms: 300 },
    { dominio: "manual", ttft_ms: null },
    { dominio: "simbolos", ttft_ms: 50 },
  ];
  const r = resumir(linhas, "ttft_ms", (l) => l.dominio);
  assert.equal(r.manual.n, 2);
  assert.equal(r.manual.mediana, 200);
  assert.ok(Math.abs(r.manual.p90 - 280) < 1e-9);
  assert.deepEqual(r.simbolos, { n: 1, mediana: 50, p90: 50 });
});

test("resumir sem porChave devolve tudo sob a chave geral", () => {
  const r = resumir([{ x: 1 }, { x: 3 }], "x");
  assert.deepEqual(r.geral, { n: 2, mediana: 2, p90: 2.8 });
});

test("resumir mantem o grupo com n 0 quando o campo e sempre null", () => {
  const r = resumir([{ d: "a", x: null }], "x", (l) => l.d);
  assert.deepEqual(r.a, { n: 0, mediana: null, p90: null });
});

test("regressao linear: reta exata devolve inclinacao, intercepto e R2 1", () => {
  const pontos = [100, 200, 300, 400, 500].map((x) => ({ x, y: 50 + 30 * x }));
  const r = regressaoLinear(pontos);
  assert.equal(r.n, 5);
  assert.ok(Math.abs(r.inclinacao - 30) < 1e-9);
  assert.ok(Math.abs(r.intercepto - 50) < 1e-6);
  assert.ok(Math.abs(r.r2 - 1) < 1e-12);
  assert.ok(r.erroInclinacao < 1e-6);
});

test("regressao linear: com ruido o intervalo de 95% cobre a reta verdadeira", () => {
  const ruido = [3, -2, 1, -4, 2, 0, -1, 4, -3, 1];
  const pontos = ruido.map((e, i) => ({ x: (i + 1) * 50, y: 100 + 20 * (i + 1) * 50 + e * 100 }));
  const r = regressaoLinear(pontos);
  assert.ok(Math.abs(r.inclinacao - 20) <= 1.96 * r.erroInclinacao);
  assert.ok(Math.abs(r.intercepto - 100) <= 1.96 * r.erroIntercepto);
  assert.ok(r.r2 > 0.9 && r.r2 < 1);
});

test("regressao linear: menos de 3 pontos ou x constante diz que nao ajusta", () => {
  const a = regressaoLinear([{ x: 1, y: 2 }, { x: 2, y: 4 }]);
  assert.equal(a.n, 2);
  assert.match(a.motivo, /menos de 3/);
  assert.equal(a.inclinacao, undefined);
  const b = regressaoLinear([{ x: 5, y: 1 }, { x: 5, y: 2 }, { x: 5, y: 3 }]);
  assert.match(b.motivo, /mesmo numero de tokens/);
});

test("regressao linear: erro-padrao robusto HC1 contra valores calculados a mao", () => {
  const pontos = [[0, 1], [1, 3], [2, 2], [3, 5], [4, 9]].map(([x, y]) => ({ x, y }));
  const r = regressaoLinear(pontos);
  const perto = (a, b) => assert.ok(Math.abs(a - b) < 1e-4, `${a} longe de ${b}`);
  perto(r.intercepto, 0.4);
  perto(r.inclinacao, 1.8);
  perto(r.erroIntercepto, 1.23288);
  perto(r.erroInclinacao, 0.50332);
  perto(r.erroInterceptoRobusto, 0.88544);
  perto(r.erroInclinacaoRobusto, 0.41952);
  perto(r.ic95InterceptoRobusto, 1.96 * 0.88544);
  perto(r.ic95InclinacaoRobusto, 1.96 * 0.41952);
});
