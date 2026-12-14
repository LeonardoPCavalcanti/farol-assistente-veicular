// Correcao de palavra mal ouvida (src/busca/correcaoAsr.js). Teste de voz de
// 29/10: "pneu" saiu do reconhecedor como "pleu", "eu" e "tunel". So o que nao
// e palavra do portugues se corrige; as frases sao de teste, nao do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarCorretorAsr } from "../src/busca/correcaoAsr.js";
import { carregarDados, montarCorretorAsr, montarRoteador } from "../src/montagem.js";
import { criarDialogo } from "../src/conversa/dialogo.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";

const pequeno = () => criarCorretorAsr(new Set(["pneu", "pneus", "freio", "bateria", "capa", "capo", "possa", "home"]), new Set(["posso", "eu", "tunel", "luz", "hoje"]));

test("palavra que nao existe a uma edicao de um termo do sistema e corrigida", () => {
  const r = pequeno().corrigir("acendeu a luz do pleu");
  assert.equal(r.texto, "acendeu a luz do pneu");
  assert.deepEqual(r.trocas, [{ de: "pleu", para: "pneu" }]);
});

test("palavra do portugues fica como esta, mesmo perto de um termo", () => {
  const c = pequeno();
  for (const f of ["eu vi a luz", "passei no tunel", "posso andar", "hoje cedo"]) assert.deepEqual(c.corrigir(f), { texto: f, trocas: [] });
});

test("empate entre dois termos a mesma distancia nao corrige", () => {
  // "capi" fica a uma edicao de "capa" e de "capo".
  assert.equal(pequeno().corrigir("abre a capi").trocas.length, 0);
});

test("palavra curta, com digito ou longe de tudo nao corrige", () => {
  const c = pequeno();
  for (const f of ["o pnu", "pleu2", "xyzwq"]) assert.equal(c.corrigir(f).trocas.length, 0, f);
});

test("o resto da frase sai como entrou, com acento e caixa", () => {
  assert.equal(pequeno().corrigir("Acendeu a luz do PLEU, é grave?").texto, "Acendeu a luz do pneu, é grave?");
});

test("com os dados reais: pleu vira pneu, e eu e tunel ficam", async () => {
  const c = await montarCorretorAsr(await carregarDados());
  assert.equal(c.corrigir("acendeu uma luz amarela de pleu").texto, "acendeu uma luz amarela de pneu");
  for (const f of ["acendeu uma luz amarela de eu", "acendeu uma luz amarela de tunel", "posso trocar o oleo hoje"]) {
    assert.equal(c.corrigir(f).trocas.length, 0, f);
  }
});

// O dialogo do servidor, com os dois dominios e os dados reais.

const dados = await carregarDados();
const corretor = await montarCorretorAsr(dados);
const dialogo = (c) => criarDialogo({ roteador: montarRoteador(dados, null, null), memoria: criarMemoriaDeSessao(), corretor: c });

test("no dialogo, 'luz amarela de pleu' chega ao dominio como pneu e acha a luz do pneu", async () => {
  const sem = await dialogo(null).responder("s", "acendeu uma luz amarela de pleu");
  assert.notEqual(sem.resultado.resposta.simbolo?.id, 20);
  const com = await dialogo(corretor).responder("s", "acendeu uma luz amarela de pleu");
  assert.equal(com.resultado.resposta.simbolo?.id, 20);
  assert.equal(com.pergunta_combinada, "acendeu uma luz amarela de pneu");
});

test("sem troca, pergunta_combinada continua nula", async () => {
  const r = await dialogo(corretor).responder("s", "acendeu uma luz amarela de pneu");
  assert.equal(r.pergunta_combinada, null);
});
