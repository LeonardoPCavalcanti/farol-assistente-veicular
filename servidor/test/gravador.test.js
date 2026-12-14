// O gravador nunca pode derrubar a resposta. O teste de ida e volta so roda
// com DATABASE_URL_TESTE, que deve apontar para um banco separado
// (assistente_teste), porque ele cria e apaga linhas.
import { test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { criarGravador } from "../src/banco/gravador.js";
import { aplicarMigracoes } from "../src/banco/migrar.js";

test("sem url o gravador fica inativo", async () => {
  const g = criarGravador({ url: "" });
  assert.equal(g.ativo, false);
  await g.gravarTurno({});
  await g.abrirSessao({});
  await g.encerrarSessao("x");
  await g.anexarTelemetria("s", "t", { a: 1 });
  assert.equal(await g.temColuna("turno", "interrompido"), null);
  await g.fechar();
});

test("banco fora do ar nao derruba nada", async () => {
  const erros = [];
  const contextos = [];
  const g = criarGravador({
    url: "postgres://x:y@127.0.0.1:1/z",
    aoErrar: (e, c) => { erros.push(e); contextos.push(c); },
  });
  assert.equal(g.ativo, true);
  const inicio = Date.now();
  await g.gravarTurno({ id_sessao: "s", pergunta: "p" });
  assert.equal(erros.length, 1);
  // O log precisa dizer o que se perdeu, nao so "ECONNREFUSED".
  assert.deepEqual(contextos, [{ operacao: "gravar turno", sessao: "s" }]);
  assert.ok(Date.now() - inicio < 5000, "o erro precisa chegar rapido, nao empilhar");
  await g.fechar();
});

const URL_TESTE = process.env.DATABASE_URL_TESTE;

test("grava e le de volta", { skip: !URL_TESTE }, async () => {
  await aplicarMigracoes(URL_TESTE);
  const erros = [];
  const g = criarGravador({ url: URL_TESTE, aoErrar: (e) => erros.push(e) });
  // Id unico por rodada: o teste roda de novo sem colidir com a anterior.
  const id = `teste-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const cliente = new pg.Client({ connectionString: URL_TESTE });
  await cliente.connect();
  try {
    await g.abrirSessao({
      id, origem: "console", commit_git: "abc1234",
      config: { limiar: 0.15, estrategia: "especificidade", llm: null, embeddings: "nenhum" },
      id_bateria: null, observacao: "teste",
    });
    const base = {
      id_sessao: id, id_turno_app: null, pergunta: "luz do pneu", confianca_asr: null,
      pergunta_combinada: null, dominio: "simbolos", texto: "t", fonte: "f",
      fonte_orientacao: null, confianca: 0.8, suportada: true, ambiguo: false,
      urgencia: null, alerta: null, simbolo_id: 12, candidatos: [12, 7],
      abriu_pendencia: false, fechou_pendencia: false, marcos: { roteador_ms: 3 },
      id_pergunta_gabarito: null, erro: null, commit_git: "def5678",
    };
    await g.gravarTurno({ ...base, seq: 1 });
    // seq nulo: turno que falhou antes de o dialogo atribuir um.
    await g.gravarTurno({ ...base, seq: null, erro: "falhou" });
    assert.deepEqual(erros, []);

    const { rows } = await cliente.query("select count(*)::int as n from turno where id_sessao = $1", [id]);
    assert.equal(rows[0].n, 2);

    // int[] e jsonb voltam como foram: array JS, nao texto nem array aninhado.
    const lidos = (await cliente.query(
      "select seq, candidatos, marcos, abriu_pendencia, commit_git from turno where id_sessao = $1 order by em, id", [id],
    )).rows;
    assert.deepEqual(lidos.map((t) => t.seq), [1, null]);
    assert.deepEqual(lidos[0].candidatos, [12, 7]);
    assert.deepEqual(lidos[0].marcos, { roteador_ms: 3 });
    assert.equal(lidos[0].abriu_pendencia, false);
    // O commit do turno e o do processo que respondeu, nao o da abertura.
    assert.deepEqual(lidos.map((t) => t.commit_git), ["def5678", "def5678"]);

    // Booleanos ausentes viram false, em vez de NULL numa coluna not null.
    const { abriu_pendencia, fechou_pendencia, ...semBooleanos } = base;
    await g.gravarTurno({ ...semBooleanos, seq: 2 });
    assert.deepEqual(erros, []);

    // Encerrar e depois reabrir com o mesmo id volta encerrada_em para null e
    // mantem o que foi gravado na primeira abertura.
    await g.encerrarSessao(id);
    let s = (await cliente.query("select * from sessao where id = $1", [id])).rows[0];
    assert.ok(s.encerrada_em instanceof Date);
    await g.abrirSessao({ id, origem: "http", commit_git: "outro", config: {}, id_bateria: null, observacao: null });
    s = (await cliente.query("select * from sessao where id = $1", [id])).rows[0];
    assert.equal(s.encerrada_em, null);
    assert.equal(s.origem, "console");
    assert.equal(s.commit_git, "abc1234");
    assert.equal(s.config.limiar, 0.15);
    assert.deepEqual(erros, []);
  } finally {
    await cliente.query("delete from turno where id_sessao = $1", [id]);
    await cliente.query("delete from sessao where id = $1", [id]);
    await cliente.end();
    await g.fechar();
  }
});

test("anexa a telemetria do aplicativo e grava interrompido", { skip: !URL_TESTE }, async () => {
  await aplicarMigracoes(URL_TESTE);
  const erros = [];
  const g = criarGravador({ url: URL_TESTE, aoErrar: (e) => erros.push(e) });
  const id = `teste-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const cliente = new pg.Client({ connectionString: URL_TESTE });
  await cliente.connect();
  try {
    await g.abrirSessao({ id, origem: "aplicativo", commit_git: "abc1234", config: {}, id_bateria: null, observacao: null });
    await g.gravarTurno({
      id_sessao: id, seq: 1, id_turno_app: "t-1", pergunta: "onde fica o estepe",
      texto: "Fica no porta-malas.", marcos: { ttft_ms: 300 }, interrompido: true, erro: null,
    });
    // Sem marcos: o jsonb nulo vira objeto com a chave do aplicativo.
    await g.gravarTurno({ id_sessao: id, seq: 2, id_turno_app: "t-2", pergunta: "e o macaco", marcos: null });
    await g.anexarTelemetria(id, "t-1", { primeira_amostra: 812, fim_de_fala: 999 });
    // Segunda mensagem do mesmo turno junta com a primeira, e a chave repetida
    // fica com o valor mais novo.
    await g.anexarTelemetria(id, "t-1", { fim_de_fala: 120 });
    await g.anexarTelemetria(id, "t-2", { primeira_amostra: 700 });
    // Turno desconhecido: nada muda e nada rejeita.
    await g.anexarTelemetria(id, "nao-existe", { a: 1 });
    assert.deepEqual(erros, []);
    const lidos = (await cliente.query(
      "select id_turno_app, marcos, interrompido from turno where id_sessao = $1 order by seq", [id],
    )).rows;
    assert.deepEqual(lidos[0].marcos, { ttft_ms: 300, aplicativo: { primeira_amostra: 812, fim_de_fala: 120 } });
    assert.equal(lidos[0].interrompido, true);
    assert.deepEqual(lidos[1].marcos, { aplicativo: { primeira_amostra: 700 } });
    // Ausente vira false, a coluna e not null.
    assert.equal(lidos[1].interrompido, false);
  } finally {
    await cliente.query("delete from turno where id_sessao = $1", [id]);
    await cliente.query("delete from sessao where id = $1", [id]);
    await cliente.end();
    await g.fechar();
  }
});

test("anexarTelemetria com o banco fora nao rejeita", async () => {
  const erros = [];
  const g = criarGravador({ url: "postgres://x:y@127.0.0.1:1/z", aoErrar: (e, c) => erros.push(c) });
  await g.anexarTelemetria("s", "t", { a: 1 });
  assert.deepEqual(erros, [{ operacao: "anexar telemetria", sessao: "s" }]);
  // Sem banco nao da para saber: null, e nao false, para nao pedir migracao a toa.
  assert.equal(await g.temColuna("turno", "interrompido"), null);
  await g.fechar();
});

test("temColuna diz se a migracao 003 esta aplicada", { skip: !URL_TESTE }, async () => {
  await aplicarMigracoes(URL_TESTE);
  const g = criarGravador({ url: URL_TESTE, aoErrar: () => {} });
  try {
    assert.equal(await g.temColuna("turno", "interrompido"), true);
    assert.equal(await g.temColuna("turno", "coluna_que_nao_existe"), false);
  } finally {
    await g.fechar();
  }
});
