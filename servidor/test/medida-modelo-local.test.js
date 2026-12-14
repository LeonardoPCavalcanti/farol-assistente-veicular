// Resumo do braco do modelo local: recusa fora da cobertura, fora de escopo so
// na contagem de recusa, e o pareamento com a nuvem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resumoDoBraco, paresDeCobertura } from "../ferramentas/medida-modelo-local.mjs";

const casos = [
  { id: "A", dominio_esperado: "manual", fora_de_escopo: "nao", resposta_referencia: "calibrar pneus frios posto" },
  { id: "B", dominio_esperado: "manual", fora_de_escopo: "nao", resposta_referencia: "abrir capo alavanca" },
  { id: "C", dominio_esperado: "nenhum", fora_de_escopo: "sim", resposta_referencia: "" },
  { id: "D", dominio_esperado: "nenhum", fora_de_escopo: "sim", resposta_referencia: "" },
  { id: "E", dominio_esperado: "simbolos", fora_de_escopo: "nao", resposta_referencia: "luz bateria" },
];
const RECUSA = "Não encontrei isso no manual do carro.";

test("recusa nao entra na cobertura e conta como recusa", () => {
  const s = resumoDoBraco([
    { id: "A", texto: "Calibre os pneus frios no posto.", ttft_ms: 100, ms: 900 },
    { id: "B", texto: RECUSA, ttft_ms: 300, ms: 500 },
  ], casos);
  assert.equal(s.manual, 2);
  assert.equal(s.recusas, 1);
  // So a resposta de A entra: cobre "calibrar"? nao (calibre), mas pneus, frios e posto sim.
  assert.ok(s.cobertura_mediana > 0.5 && s.cobertura_mediana <= 1, `cobertura ${s.cobertura_mediana}`);
  assert.equal(s.ttft_mediana_ms, 200);
});

test("fora de escopo so conta na recusa, e simbolo roteado ao manual nao entra em nada", () => {
  const s = resumoDoBraco([
    { id: "A", texto: "Calibre os pneus frios no posto.", ttft_ms: 100, ms: 900 },
    { id: "C", texto: RECUSA, ttft_ms: 9000, ms: 9000 },
    { id: "D", texto: "A capital da Franca e Paris.", ttft_ms: 9000, ms: 9000 },
    { id: "E", texto: "E a luz da bateria.", ttft_ms: 9000, ms: 9000 },
  ], casos);
  assert.equal(s.manual, 1);
  assert.equal(s.recusas, 0);
  assert.equal(s.fora_de_escopo, 2);
  assert.equal(s.fora_recusadas, 1);
  // Os 9000 ms de fora do manual nao contaminam a latencia do manual.
  assert.equal(s.ttft_mediana_ms, 100);
});

test("pares com a nuvem: so onde os dois responderam pergunta de manual", () => {
  const local = [
    { id: "A", texto: "Calibre os pneus." },
    { id: "B", texto: "Puxe a alavanca para abrir o capo." },
    { id: "D", texto: "Paris." },
  ];
  const nuvem = [
    { id: "A", texto: "Calibre os pneus frios no posto." },
    { id: "B", texto: RECUSA },
    { id: "D", texto: "Paris." },
  ];
  assert.deepEqual(paresDeCobertura(local, nuvem, casos), { pares: 1, mais: 0, igual: 0, menos: 1 });
});
