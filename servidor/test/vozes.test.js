import test from "node:test";
import assert from "node:assert/strict";
import { CATALOGO, resolverVoz } from "../src/provedores/vozes.js";

test("nome curto resolve para o provedor e a voz, sem ligar para caixa nem espaco", () => {
  assert.deepEqual(resolverVoz(" Alex "), { nome: "alex", provedor: "voicebox", voz: "pm_alex", genero: "masculina", motor: "Kokoro" });
  assert.equal(resolverVoz("cadu").modelo, "ferramentas/voz/pt_BR-cadu-medium.onnx");
  assert.equal(resolverVoz("cadu").provedor, "piper");
});

test("sem nome vale a configuracao por provedor", () => {
  assert.equal(resolverVoz(undefined), null);
  assert.equal(resolverVoz("  "), null);
});

test("voz desconhecida lanca com a lista das que existem", () => {
  assert.throws(() => resolverVoz("maria"), /voz desconhecida: "maria"\. Vozes: dora, alex, santa, faber, cadu, jeff, f1, f2, f3, f4, f5, m1, m2, m3, m4, m5\./);
});

test("o catalogo tem as dezesseis vozes locais, e toda voz do piper aponta para um modelo pt_BR", () => {
  assert.equal(Object.keys(CATALOGO).length, 16);
  for (const v of Object.values(CATALOGO)) {
    if (v.provedor === "piper") assert.match(v.modelo, /^ferramentas\/voz\/pt_BR-[a-z]+-(low|medium)\.onnx$/);
    else if (v.provedor === "supertonic") assert.match(v.voz, /^[FM][1-5]$/);
    else assert.match(v.voz, /^p[fm]_[a-z]+$/);
  }
});

test("voz do supertonic resolve para o estilo em maiuscula", () => {
  assert.deepEqual(resolverVoz("F3"), { nome: "f3", provedor: "supertonic", voz: "F3", genero: "feminina", motor: "Supertonic" });
});
