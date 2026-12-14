// O que vai para o banco sai destas duas funcoes puras. Os registros aqui sao
// montados a mao no formato que o servidor entrega, nao vem do gabarito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { linhaDoTurno, linhaDaSessao } from "../src/banco/linhas.js";
import { recusa } from "../src/dominios/base.js";
import { Cronometro, Marco } from "../src/telemetria/cronometro.js";

function cronoDeTeste() {
  const c = new Cronometro("t-1");
  c.marcar(Marco.COMANDO_RECONHECIDO, 100);
  c.marcar(Marco.ROTEADOR_DECIDIU, 130);
  c.marcar(Marco.DOMINIO_RESPONDEU, 160);
  return c;
}

function registro(saida, extra = {}) {
  return {
    idSessao: "s-teste",
    origem: "console",
    seq: saida?.seq ?? null,
    pergunta: "e a do pneu",
    confianca_asr: 0.91,
    idTurnoApp: "app-7",
    saida,
    crono: cronoDeTeste(),
    erro: null,
    idBateria: null,
    observacao: null,
    ...extra,
  };
}

test("linhaDoTurno mapeia a resposta de simbolo", () => {
  const saida = {
    resultado: {
      dominio: "simbolos",
      tentados: ["simbolos"],
      resposta: {
        texto: "Luz de pressao dos pneus.",
        fonte: "manual, pagina 41",
        fonte_orientacao: "manual, pagina 290",
        urgencia: "verificar logo",
        confianca: 0.83,
        suportada: true,
        ambiguo: false,
        alerta: undefined,
        simbolo: { id: 12, cor: "amarela", imagem: "x.png", aparencia: "pneu" },
        candidatos: [
          { id: 12, escore: 4.1 },
          { id: 7, escore: 2.2 },
          { id: 30, escore: 1.0 },
        ],
      },
    },
    seq: 3,
    pergunta_combinada: "acendeu uma luz amarela e a do pneu",
    abriu_pendencia: false,
    fechou_pendencia: true,
  };
  const l = linhaDoTurno(registro(saida));
  assert.equal(l.id_sessao, "s-teste");
  assert.equal(l.seq, 3);
  assert.equal(l.dominio, "simbolos");
  assert.equal(l.simbolo_id, 12);
  assert.equal(l.urgencia, "verificar logo");
  assert.equal(l.fonte_orientacao, "manual, pagina 290");
  assert.deepEqual(l.candidatos, [12, 7, 30]);
  assert.equal(l.abriu_pendencia, false);
  assert.equal(l.fechou_pendencia, true);
  assert.equal(l.pergunta_combinada, "acendeu uma luz amarela e a do pneu");
  assert.equal(l.alerta, null);
  assert.equal(l.marcos.roteador_ms, 30);
  assert.equal(l.id_turno_app, "app-7");
  assert.equal(l.id_pergunta_gabarito, null);
  assert.equal(l.erro, null);
  assert.equal(l.commit_git, null);
  // Exatamente as colunas da tabela turno, menos id e em.
  assert.deepEqual(Object.keys(l).sort(), [
    "abriu_pendencia", "alerta", "ambiguo", "candidatos", "commit_git", "confianca", "confianca_asr",
    "dominio", "erro", "fechou_pendencia", "fonte", "fonte_orientacao", "id_pergunta_gabarito",
    "id_sessao", "id_turno_app", "interrompido", "marcos", "pergunta", "pergunta_combinada", "seq",
    "simbolo_id", "suportada", "texto", "urgencia",
  ]);
});

test("linhaDoTurno de recusa", () => {
  const saida = {
    resultado: {
      resposta: recusa("Nao encontrei isso no manual do carro."),
      dominio: null,
      tentados: ["simbolos", "manual"],
      motivo: "nenhum dominio suportou",
    },
    seq: 1,
    pergunta_combinada: null,
    abriu_pendencia: false,
    fechou_pendencia: false,
  };
  const l = linhaDoTurno(registro(saida, { idPerguntaGabarito: "G090", commit: "abc1234+mod" }));
  assert.equal(l.dominio, null);
  assert.equal(l.suportada, false);
  assert.equal(l.simbolo_id, null);
  assert.equal(l.candidatos, null);
  assert.equal(l.id_pergunta_gabarito, "G090");
  assert.equal(l.commit_git, "abc1234+mod");
});

test("linhaDoTurno de erro antes do seq guarda a mensagem e seq nulo", () => {
  const l = linhaDoTurno(registro(null, { erro: new Error("indice corrompido") }));
  assert.equal(l.seq, null);
  assert.equal(l.erro, "indice corrompido");
  assert.equal(l.texto, null);
  assert.equal(l.abriu_pendencia, false);
});

test("linhaDoTurno grava interrompido so quando o registro diz true", () => {
  assert.equal(linhaDoTurno(registro(null)).interrompido, false);
  assert.equal(linhaDoTurno(registro(null, { interrompido: true })).interrompido, true);
  // Coluna not null: qualquer outra coisa vira false, nunca null.
  assert.equal(linhaDoTurno(registro(null, { interrompido: "sim" })).interrompido, false);
});

test("linhaDaSessao nao leva chave", () => {
  const segredo = "sk-teste-nao-pode-vazar-123456";
  const antes = process.env.OPENAI_API_KEY;
  process.env.OPENAI_API_KEY = segredo;
  try {
    const config = {
      porta: 8787,
      limiarConfianca: 0.15,
      llm: { provedor: "openai", openai: { base: "x", chave: process.env.OPENAI_API_KEY, modelo: "gpt-4o-mini" } },
      embeddings: { provedor: "openai", openai: { chave: process.env.OPENAI_API_KEY, modelo: "m" } },
    };
    const linha = linhaDaSessao({ id: "s1", origem: "http", commit: "abc1234", config, llmLigado: true });
    assert.ok(!JSON.stringify(linha).includes(segredo));
    assert.deepEqual(linha.config, {
      limiar: 0.15,
      estrategia: "especificidade",
      llm: "openai/gpt-4o-mini",
      embeddings: "openai",
    });
    assert.equal(linha.commit_git, "abc1234");
    assert.equal(linha.id_bateria, null);
    const desligado = linhaDaSessao({ id: "s2", origem: "http", commit: "abc1234", config, llmLigado: false });
    assert.equal(desligado.config.llm, null);
  } finally {
    if (antes === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = antes;
  }
});
