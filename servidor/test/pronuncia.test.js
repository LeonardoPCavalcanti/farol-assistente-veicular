// O texto da voz (texto_falado) acentua so o que nao tem outra leitura, e
// mantem a caixa. O texto da tela nao muda: ele e o que o banco grava.
import { test } from "node:test";
import assert from "node:assert/strict";
import { textoFalado, campoFalado } from "../src/conversa/pronuncia.js";
import { TEXTO_DE_ERRO } from "../src/conversa/dialogo.js";
import { ALERTA_NAO_PROSSEGUIR } from "../src/dominios/simbolos.js";
import { carregarDados } from "../src/montagem.js";
import { montarRoteador } from "../src/montagem.js";

test("as constantes faladas do servidor saem acentuadas para a voz", () => {
  assert.equal(textoFalado(TEXTO_DE_ERRO), "Não consegui responder agora. Pode repetir a pergunta?");
  assert.equal(textoFalado(ALERTA_NAO_PROSSEGUIR), "O manual marca esta luz como Não prosseguir. Pare em local seguro.");
  assert.equal(
    textoFalado("Nao encontrei isso no manual do carro. Prefiro nao arriscar um palpite."),
    "Não encontrei isso no manual do carro. Prefiro não arriscar um palpite.",
  );
});

test("mantem a caixa e so troca palavra inteira", () => {
  assert.equal(textoFalado("NAO"), "NÃO");
  assert.equal(textoFalado("Voce viu a pagina?"), "Você viu a página?");
  // "nao" dentro de outra palavra nao e "nao".
  assert.equal(textoFalado("canaoeira naomi"), "canaoeira naomi");
  // Palavra ja acentuada ao lado nao confunde a fronteira.
  assert.equal(textoFalado("ánao"), "ánao");
});

test("palavra ambigua sem acento fica como esta", () => {
  assert.equal(textoFalado("esta luz e vermelha"), "esta luz e vermelha");
});

test("campoFalado omite o campo quando a voz le igual a tela", () => {
  assert.deepEqual(campoFalado("O estepe fica no porta-malas."), {});
  assert.deepEqual(campoFalado("Nao."), { texto_falado: "Não." });
});

test("todo dominio da producao tem rotulo legivel", async () => {
  const roteador = montarRoteador(await carregarDados(), null, null);
  assert.ok(roteador.dominios.length > 0);
  for (const nome of roteador.dominios) {
    const rotulo = roteador.obter(nome).rotulo;
    assert.equal(typeof rotulo, "string", nome);
    assert.notEqual(rotulo.trim(), "", nome);
    assert.notEqual(rotulo, nome, `${nome}: o rotulo e para o motorista, nao o nome interno`);
  }
});
