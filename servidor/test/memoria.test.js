import { test } from "node:test";
import assert from "node:assert/strict";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";

const pendencia = () => ({
  dominio: "simbolos",
  pergunta: "qual luz acendeu?",
  cor: null,
  candidatos: null,
});

function nova() {
  const relogio = { t: 0 };
  const memoria = criarMemoriaDeSessao({ agora: () => relogio.t });
  return { memoria, relogio };
}

test("tomar devolve a pendencia aberta e depois null", () => {
  const { memoria } = nova();
  const p = pendencia();
  memoria.abrir("s1", p);
  assert.equal(memoria.tomar("s1").pergunta, p.pergunta);
  assert.equal(memoria.tomar("s1"), null);
});

test("pendencia vence depois de 60 segundos", () => {
  const a = nova();
  a.memoria.abrir("s1", pendencia());
  a.relogio.t = 60001;
  assert.equal(a.memoria.tomar("s1"), null);

  const b = nova();
  b.memoria.abrir("s1", pendencia());
  b.relogio.t = 60000;
  assert.notEqual(b.memoria.tomar("s1"), null);
});

test("sessoes nao se misturam", () => {
  const { memoria } = nova();
  memoria.abrir("s1", pendencia());
  assert.equal(memoria.tomar("s2"), null);
  assert.notEqual(memoria.tomar("s1"), null);
});

test("proximoSeq conta por sessao", () => {
  const { memoria } = nova();
  assert.equal(memoria.proximoSeq("s1"), 1);
  assert.equal(memoria.proximoSeq("s1"), 2);
  assert.equal(memoria.proximoSeq("s2"), 1);
  memoria.encerrar("s1");
  assert.equal(memoria.proximoSeq("s1"), 1);
});

test("encerrar apaga a pendencia aberta", () => {
  const { memoria } = nova();
  memoria.abrir("s1", pendencia());
  memoria.encerrar("s1");
  assert.equal(memoria.tomar("s1"), null);
});

test("abrir de novo substitui a pendencia", () => {
  const { memoria, relogio } = nova();
  const p1 = { ...pendencia(), pergunta: "primeira" };
  const p2 = { ...pendencia(), pergunta: "segunda" };
  memoria.abrir("s1", p1);
  relogio.t = 50000;
  memoria.abrir("s1", p2);
  relogio.t = 100000;
  const tomada = memoria.tomar("s1");
  assert.notEqual(tomada, null);
  assert.equal(tomada.pergunta, "segunda");
});

test("abrir nao altera o objeto do chamador", () => {
  const { memoria } = nova();
  const p = pendencia();
  memoria.abrir("s1", p);
  assert.equal("aberta_em" in p, false);
});

const MIN = 60 * 1000;

test("sessao ociosa por mais de 30 min e varrida e o seq recomeca", () => {
  const { memoria, relogio } = nova();
  memoria.proximoSeq("s1");
  memoria.proximoSeq("s1");
  relogio.t = 30 * MIN + 1;
  // Tocar outra sessao ja varre a ociosa.
  memoria.proximoSeq("s2");
  assert.equal(memoria.proximoSeq("s1"), 1);
});

test("sessao ociosa por exatamente 30 min continua viva", () => {
  const { memoria, relogio } = nova();
  memoria.proximoSeq("s1");
  relogio.t = 30 * MIN;
  assert.equal(memoria.proximoSeq("s1"), 2);
});

test("sessao ativa e mantida enquanto outra e varrida", () => {
  const { memoria, relogio } = nova();
  memoria.proximoSeq("ociosa");
  memoria.proximoSeq("ativa");
  for (let m = 10; m <= 40; m += 10) {
    relogio.t = m * MIN;
    memoria.proximoSeq("ativa");
  }
  assert.equal(memoria.proximoSeq("ativa"), 6);
  assert.equal(memoria.proximoSeq("ociosa"), 1);
});

test("tomar e abrir tambem contam como uso da sessao", () => {
  const { memoria, relogio } = nova();
  memoria.proximoSeq("s1");
  relogio.t = 20 * MIN;
  memoria.tomar("s1");
  relogio.t = 40 * MIN;
  memoria.abrir("s1", pendencia());
  relogio.t = 65 * MIN;
  assert.equal(memoria.proximoSeq("s1"), 2);
});

test("reconexao com o mesmo id continua o seq e a pendencia", () => {
  // A memoria nao conhece conexao: o que o servidor faz ao fechar o WS e so
  // nao chamar encerrar. Aqui a segunda conexao e so o mesmo id mais tarde.
  const { memoria, relogio } = nova();
  assert.equal(memoria.proximoSeq("app-1"), 1);
  memoria.abrir("app-1", pendencia());
  relogio.t = 5000;
  assert.equal(memoria.proximoSeq("app-1"), 2);
  assert.notEqual(memoria.tomar("app-1"), null);
});
