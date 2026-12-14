import { test } from "node:test";
import assert from "node:assert/strict";
import {
  idValido, idDeSessao, origemWs, origemHttp, confiancaAsr, textoCurto, entregarTurno, perguntaValida, TETO_PERGUNTA,
  marcosDoAplicativo, duracaoDeFala,
} from "../src/conversa/entrada.js";

test("id de sessao valido e mantido", () => {
  const uuid = "3f1c2b9e-8d4a-4c1e-9b7a-2e5f6a7b8c9d";
  assert.deepEqual(idDeSessao(uuid, () => "novo"), { id: uuid, gerado: false });
});

test("id de sessao ausente, longo ou com caractere estranho vira um novo", () => {
  const gerar = () => "novo";
  for (const bruto of [undefined, null, "", 42, {}, "a".repeat(101), "com espaco", "a/b", "x\"y"]) {
    assert.deepEqual(idDeSessao(bruto, gerar), { id: "novo", gerado: true }, String(bruto));
  }
  assert.equal(idValido("a".repeat(100)), true);
});

test("id gerado por padrao e um UUID", () => {
  const { id, gerado } = idDeSessao(undefined);
  assert.equal(gerado, true);
  assert.match(id, /^[0-9a-f-]{36}$/);
});

test("origem do websocket so aceita aplicativo, oculos e monitor", () => {
  assert.equal(origemWs("oculos"), "oculos");
  assert.equal(origemWs("monitor"), "monitor");
  assert.equal(origemWs("aplicativo"), "aplicativo");
  assert.equal(origemWs(undefined), "aplicativo");
  assert.equal(origemWs("console"), "aplicativo");
  assert.equal(origemWs("gabarito"), "aplicativo");
});

test("origem do http so aceita console e http", () => {
  assert.equal(origemHttp("console"), "console");
  assert.equal(origemHttp(null), "http");
  assert.equal(origemHttp("oculos"), "http");
  assert.equal(origemHttp("CONSOLE"), "http");
});

test("confianca do asr so entre 0 e 1", () => {
  assert.equal(confiancaAsr(0.87), 0.87);
  assert.equal(confiancaAsr(0), 0);
  assert.equal(confiancaAsr(1.2), null);
  assert.equal(confiancaAsr("0.9"), null);
  assert.equal(confiancaAsr(NaN), null);
  assert.equal(confiancaAsr(undefined), null);
});

test("texto curto apara, corta no teto e devolve null quando vazio", () => {
  assert.equal(textoCurto("  B1  ", 100), "B1");
  assert.equal(textoCurto("x".repeat(600), 500).length, 500);
  assert.equal(textoCurto("   ", 100), null);
  assert.equal(textoCurto(7, 100), null);
});

test("entregarTurno nao deixa erro sincrono escapar", () => {
  const logs = [];
  assert.doesNotThrow(() =>
    entregarTurno(() => { throw new Error("banco caiu"); }, {}, (m) => logs.push(m)));
  assert.equal(logs.length, 1);
  assert.match(logs[0], /banco caiu/);
});

test("entregarTurno registra rejeicao assincrona so no log", async () => {
  const logs = [];
  entregarTurno(async () => { throw new Error("timeout"); }, {}, (m) => logs.push(m));
  await new Promise((ok) => setImmediate(ok));
  assert.equal(logs.length, 1);
  assert.match(logs[0], /timeout/);
});

test("entregarTurno passa o registro para a funcao", () => {
  let visto = null;
  entregarTurno((r) => { visto = r; }, { idSessao: "s1" });
  assert.deepEqual(visto, { idSessao: "s1" });
});

test("perguntaValida so aceita string nao vazia dentro do teto", () => {
  assert.equal(perguntaValida("acendeu uma luz"), "acendeu uma luz");
  for (const bruto of [undefined, null, "", "   ", 42, {}, ["a"], "a".repeat(TETO_PERGUNTA + 1)]) {
    assert.equal(perguntaValida(bruto), null, String(bruto));
  }
  assert.equal(perguntaValida("a".repeat(TETO_PERGUNTA)), "a".repeat(TETO_PERGUNTA));
});

test("marcos da telemetria: objeto de ate 20 numeros finitos", () => {
  assert.deepEqual(marcosDoAplicativo({ primeira_amostra: 812.5, fim_de_fala: 0 }), { primeira_amostra: 812.5, fim_de_fala: 0 });
  const vinte = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`m${i}`, i]));
  assert.deepEqual(marcosDoAplicativo(vinte), vinte);
  const vinteEUm = { ...vinte, m20: 20 };
  for (const bruto of [
    undefined, null, 42, "x", [], [1, 2], {}, vinteEUm,
    { a: "1" }, { a: NaN }, { a: Infinity }, { a: null }, { a: { b: 1 } },
    { ["a".repeat(61)]: 1 }, { "com espaco": 1 },
  ]) {
    assert.equal(marcosDoAplicativo(bruto), null, JSON.stringify(bruto) ?? String(bruto));
  }
});

test("duracao de fala: so numero finito e nao negativo", () => {
  assert.equal(duracaoDeFala(0), 0);
  assert.equal(duracaoDeFala(1200.5), 1200.5);
  for (const bruto of [undefined, null, "1200", -1, NaN, Infinity, {}, [5]]) {
    assert.equal(duracaoDeFala(bruto), null, String(bruto));
  }
});
