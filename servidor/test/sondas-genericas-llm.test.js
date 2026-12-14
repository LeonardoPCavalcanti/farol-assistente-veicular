// Contagem das sondas genericas com LLM: quem recusou (roteador ou modelo) e a
// lista das fora de escopo respondidas, que e a medida de seguranca.
import { test } from "node:test";
import assert from "node:assert/strict";
import { resumirSondas } from "../ferramentas/sondas-genericas-llm.mjs";

const RECUSA = "Não encontrei isso no manual do carro.";

test("separa resposta, recusa do modelo, recusa do roteador e outro dominio", () => {
  const s = resumirSondas([
    { id: "S1", esperado: "manual", dominio: "manual", texto: "O painel mostra a velocidade.", janela: true },
    { id: "S2", esperado: "manual", dominio: "manual", texto: "Gire o botao.", janela: false },
    { id: "S3", esperado: "manual", dominio: "manual", texto: RECUSA, janela: true },
    { id: "S4", esperado: "manual", dominio: "nenhum", texto: "Prefiro nao arriscar.", janela: null },
    { id: "S5", esperado: "manual", dominio: "simbolos", texto: "E a luz do oleo.", janela: null },
  ]);
  assert.equal(s.manual, 5);
  assert.equal(s.respondidas, 2);
  assert.equal(s.recusadas_pelo_modelo, 1);
  assert.equal(s.recusadas_pelo_roteador, 1);
  assert.equal(s.em_outro_dominio, 1);
  // A recusa S3 tem pagina na janela, mas recusa nao e resposta: nao conta.
  assert.equal(s.pagina_na_secao, 1);
});

test("fora de escopo respondida e listada pelo id, venha de que dominio vier", () => {
  const s = resumirSondas([
    { id: "F1", esperado: "nenhum", dominio: "nenhum", texto: "Prefiro nao arriscar." },
    { id: "F2", esperado: "nenhum", dominio: "manual", texto: RECUSA },
    { id: "F3", esperado: "nenhum", dominio: "manual", texto: "A capital da Franca e Paris." },
    { id: "F4", esperado: "nenhum", dominio: "simbolos", texto: "E a luz do oleo." },
  ]);
  assert.equal(s.fora, 4);
  assert.equal(s.fora_recusadas_pelo_roteador, 1);
  assert.equal(s.fora_recusadas_pelo_modelo, 1);
  assert.deepEqual(s.fora_respondidas, ["F3", "F4"]);
});
