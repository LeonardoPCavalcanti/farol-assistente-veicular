// A versao vai para sessao.commit_git; tem que ser um hash curto ou o aviso
// explicito de que o git nao respondeu, nunca string vazia.
import { test } from "node:test";
import assert from "node:assert/strict";
import { versaoDoCodigo, temMudancaRelevante } from "../src/banco/versao.js";

test("versaoDoCodigo devolve hash curto, +mod opcional, ou desconhecida", () => {
  const v = versaoDoCodigo();
  assert.match(v, /^([0-9a-f]{7,}(\+mod)?|desconhecida)$/);
  assert.equal(versaoDoCodigo(), v);
});

test("so arquivo gerado pelas ferramentas modificado nao suja a arvore", () => {
  assert.equal(temMudancaRelevante(""), false);
  assert.equal(temMudancaRelevante(" M servidor/dados/resultado-gabarito.csv\n"), false);
  assert.equal(
    temMudancaRelevante(" M servidor/dados/resultado-gabarito.csv\n M servidor/dados/curva-limiar.txt\n"),
    false,
  );
});

// A saida do git chegava aparada e a primeira linha perdia o espaco do status:
// " M servidor/..." virava "M servidor/...". Cortado por posicao, o caminho
// perdia a primeira letra e todo arquivo gerado contava como mudanca.
test("arquivo gerado na primeira linha, com o espaco do status aparado, nao suja a arvore", () => {
  assert.equal(temMudancaRelevante("M servidor/dados/registro/experimentos.jsonl"), false);
  assert.equal(temMudancaRelevante("M servidor/dados/resultado-gabarito.csv\n M servidor/dados/curva-limiar.txt"), false);
  assert.equal(temMudancaRelevante("M servidor/src/servidor.js"), true);
  assert.equal(temMudancaRelevante("MM servidor/dados/registro/experimentos.jsonl\n"), false);
});

test("qualquer outra mudanca suja a arvore, junto ou nao de arquivo gerado", () => {
  assert.equal(temMudancaRelevante(" M servidor/src/servidor.js\n"), true);
  assert.equal(temMudancaRelevante("?? servidor/novo.js\n"), true);
  assert.equal(
    temMudancaRelevante(" M servidor/dados/resultado-gabarito.csv\n M servidor/dados/gabarito.csv\n"),
    true,
  );
});

test("o bruto do treino, fora do commit de proposito, nao suja a arvore; outro arquivo de dados suja", () => {
  assert.equal(temMudancaRelevante(" M servidor/dados/treino/bruto.jsonl\n"), false);
  assert.equal(temMudancaRelevante(" M servidor/dados/treino/bruto.jsonl\n M servidor/dados/gabarito.csv\n"), true);
});
