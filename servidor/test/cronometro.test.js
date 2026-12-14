import { test } from "node:test";
import assert from "node:assert/strict";
import { Cronometro, Marco } from "../src/telemetria/cronometro.js";

// Uma fala de 1 s, 300 ms de reconhecimento e 400 ms de servidor ate o audio.
function turnoFalado() {
  return new Cronometro("t-1")
    .marcar(Marco.INICIO_DE_FALA, 0)
    .marcar(Marco.FIM_DE_FALA, 1000)
    .marcar(Marco.COMANDO_RECONHECIDO, 1300)
    .marcar(Marco.PRIMEIRO_AUDIO_ENVIADO, 1700);
}

test("ttfa_percebido conta do FIM da fala, nao do inicio", () => {
  const r = turnoFalado().resumo();
  assert.equal(r.ttfa_percebido_ms, 700);
  assert.equal(r.ttfa_artigo_ms, 400);
  // A diferenca entre os dois e o reconhecimento que a origem do artigo exclui.
  assert.equal(r.reconhecimento_ms, 300);
  assert.equal(r.asr_ms, 1300);
});

test("sem fim de fala nao ha ttfa_percebido, mesmo com inicio de fala", () => {
  const c = new Cronometro("t-2")
    .marcar(Marco.INICIO_DE_FALA, 0)
    .marcar(Marco.COMANDO_RECONHECIDO, 1300)
    .marcar(Marco.PRIMEIRO_AUDIO_ENVIADO, 1700);
  const r = c.resumo();
  assert.equal(r.ttfa_percebido_ms, null);
  assert.equal(r.reconhecimento_ms, null);
  assert.equal(r.asr_ms, 1300);
});
