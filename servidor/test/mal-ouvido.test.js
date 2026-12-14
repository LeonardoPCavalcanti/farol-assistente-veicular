// Regras do detector de palavra mal ouvida (src/busca/malOuvido.js).
import { test } from "node:test";
import assert from "node:assert/strict";
import { distancia, lexicoDe, criarDetectorMalOuvido } from "../src/busca/malOuvido.js";

test("distancia de edicao conta troca, insercao e remocao, e para no teto", () => {
  assert.equal(distancia("pneu", "pneu"), 0);
  assert.equal(distancia("peneu", "pneu"), 1);
  assert.equal(distancia("calibrage", "calibragem"), 1);
  assert.equal(distancia("oleo", "olho"), 1);
  assert.equal(distancia("pressao", "precao"), 2);
  assert.ok(distancia("copa", "pneumatico", 2) > 2);
});

const lexico = lexicoDe(["Calibragem da pressão do pneu", "Óleo do motor", "luz de advertência"]);
const detector = criarDetectorMalOuvido(lexico);

test("palavra a uma edicao de termo conhecido marca mal ouvida", () => {
  const r = detector.avaliar("como faz a calibrage do peneu");
  assert.equal(r.malOuvida, true);
  assert.deepEqual(r.quase.map((q) => [q.palavra, q.alvo]), [["calibrage", "calibragem"], ["peneu", "pneu"]]);
});

test("palavra conhecida, longe de tudo, curta ou numero nao marca", () => {
  assert.equal(detector.avaliar("pressao do pneu").malOuvida, false);
  assert.equal(detector.avaliar("quem ganhou a copa de 2022").malOuvida, false);
  assert.equal(detector.avaliar("lus").malOuvida, false);
});

test("palavra de 7 letras ou mais tolera duas edicoes, de ate 6 so uma", () => {
  assert.equal(detector.avaliar("calibraje").malOuvida, true); // 1 de calibragem
  assert.equal(detector.avaliar("caliprajem").malOuvida, true); // 2 de calibragem
  assert.equal(detector.avaliar("motorr").malOuvida, true); // 1 de motor
  assert.equal(detector.avaliar("mootorr").malOuvida, true); // 7 letras, 2 de motor
  assert.equal(detector.avaliar("mutoz").malOuvida, false); // 5 letras, 2 de motor
});
