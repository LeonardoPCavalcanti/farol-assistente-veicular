import { test } from "node:test";
import assert from "node:assert/strict";
import { paraCsv, linhaDaExportacao, COLUNAS_TURNOS } from "../src/banco/csv.js";

test("campo com virgula aspas e quebra de linha", () => {
  assert.equal(
    paraCsv([{ a: 'Pare, "agora"\nja', b: null }], ["a", "b"]),
    'a,b\n"Pare, ""agora""\nja",',
  );
});

test("colunas fora de ordem saem na ordem pedida", () => {
  assert.equal(paraCsv([{ b: 2, a: 1 }], ["a", "b"]), "a,b\n1,2");
});

test("exportacao usa o commit do turno e cai no da sessao quando ele falta", () => {
  const base = { id_sessao: "s1", seq: 3, commit_sessao: "aaa1111" };
  assert.equal(linhaDaExportacao({ ...base, commit_git: "bbb2222" }).commit_git, "bbb2222");
  assert.equal(linhaDaExportacao({ ...base, commit_git: null }).commit_git, "aaa1111");
});

test("exportacao: id_turno do app ou sessao:id, ttfa percebido, config em JSON", () => {
  const r = {
    id_sessao: "s1", id: 17, seq: 3, id_turno_app: null, fonte: "p. 112",
    marcos: { ttfa_percebido_ms: 420, ttfa_artigo_ms: 300 },
    config: { limiar: 0.15, estrategia: "especificidade" },
  };
  const l = linhaDaExportacao(r);
  assert.equal(l.id_turno, "s1:17");
  // seq repetido (reinicio do servidor) nao pode repetir a chave
  assert.notEqual(linhaDaExportacao({ ...r, id: 18 }).id_turno, l.id_turno);
  assert.equal(linhaDaExportacao({ ...r, id_turno_app: "t-9" }).id_turno, "t-9");
  assert.equal(l.ttfa_ms, 420);
  assert.equal(l.fonte_manual, "p. 112");
  const csv = paraCsv([l], COLUNAS_TURNOS).split("\n")[1];
  assert.ok(csv.includes('"{""limiar"":0.15,""estrategia"":""especificidade""}"'), csv);
  // 17 colunas do plano de validacao + 11 do banco.
  assert.equal(COLUNAS_TURNOS.length, 28);
  // So o app mede os tempos de audio: as colunas existem e saem vazias.
  assert.equal(paraCsv([linhaDaExportacao({ id_sessao: "x" })], ["t_fim_fala_ms", "wer"]), "t_fim_fala_ms,wer\n,");
});

test("exportacao leva a coluna interrompido do turno", () => {
  assert.equal(linhaDaExportacao({ id_sessao: "s1", id: 1, interrompido: true }).interrompido, true);
  assert.equal(paraCsv([linhaDaExportacao({ id_sessao: "s1", id: 1, interrompido: false })], ["interrompido"]), "interrompido\nfalse");
});

test("id_turno_app vazio conta como ausente", () => {
  assert.equal(linhaDaExportacao({ id_sessao: "s1", id: 5, seq: 4, id_turno_app: "" }).id_turno, "s1:5");
});

test("retorno de carro sozinho dentro do valor vai entre aspas", () => {
  assert.equal(paraCsv([{ a: "um\rdois" }], ["a"]), 'a\n"um\rdois"');
});

test("aspas sozinhas, sem virgula, vao entre aspas e dobradas", () => {
  assert.equal(paraCsv([{ a: 'luz "ABS"' }], ["a"]), 'a\n"luz ""ABS"""');
});

test("booleano sai como true e false", () => {
  assert.equal(paraCsv([{ a: true, b: false }], ["a", "b"]), "a,b\ntrue,false");
});

test("data sai em ISO 8601 UTC", () => {
  assert.equal(paraCsv([{ em: new Date(Date.UTC(2026, 9, 22, 13, 5, 0)) }], ["em"]), "em\n2026-10-22T13:05:00.000Z");
});
