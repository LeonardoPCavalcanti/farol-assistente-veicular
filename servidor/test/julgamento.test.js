// Respostas congeladas e juizes lacrados (ferramentas/julgamento.mjs), com
// roteador e LLM falsos: nenhuma chamada de rede. O que se prende aqui e o que
// faria o kappa do TCC mentir sem nenhum outro teste reprovar: refazer pergunta
// ja congelada (o texto mudaria entre o humano e o juiz), parar a rodada na
// primeira falha, aceitar classe fora das cinco, e imprimir rotulo do juiz antes
// de o autor julgar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  congelar, julgarUma, prejulgar, relatorio, sortear, direcao, testeDoSinal, lerJson, JUIZES, lerVeredito,
  DEFINICOES, descreverItem, gravarJson, hashDoPrompt,
} from "../ferramentas/julgamento.mjs";
import { carregarVetorial } from "../src/montagem.js";
import { config } from "../src/config.js";
import { CLASSES } from "../src/api.js";
import { criarRoteador } from "../src/dominios/roteador.js";

const META = { provedor: "groq", modelo: "openai/gpt-oss-20b", raciocinio: "low", commit: "abc1234" };
const CASOS = [
  { id: "G001", pergunta: "um", conjunto: "dev" },
  { id: "G002", pergunta: "dois", conjunto: "dev" },
  { id: "G003", pergunta: "tres", conjunto: "dev" },
];
const TRECHOS = { 7: "texto do trecho sete", 9: "texto do trecho nove" };
const trechoPorId = (id) => TRECHOS[id] ?? null;
const semDormir = () => { const f = async (ms) => { f.esperas.push(ms); }; f.esperas = []; return f; };
const mudo = { log() {}, warn() {}, error() {} };

async function* fluxo(texto) { yield texto.slice(0, 2); yield texto.slice(2); }

function roteadorFalso({ falhaEm = new Set(), limitaEm = new Map(), aoChamar = async () => {} } = {}) {
  const chamadas = [];
  return {
    chamadas,
    async rotear(pergunta) {
      chamadas.push(pergunta);
      await aoChamar(pergunta, chamadas.length);
      if (falhaEm.has(pergunta)) throw new Error(`falha em ${pergunta}`);
      const resto = limitaEm.get(pergunta) ?? 0;
      if (resto > 0) {
        limitaEm.set(pergunta, resto - 1);
        const e = new Error("groq 429: devagar");
        e.status = 429;
        e.esperarMs = 1234;
        throw e;
      }
      return {
        dominio: "manual",
        resposta: {
          texto: "", fluxo: fluxo(`resposta de ${pergunta}`), fonte: "manual, pagina 10",
          confianca: 0.8, alerta: undefined, suportada: true,
          trechos: [{ id: 7, pagina: 10, escore: 3.2 }, { id: 9, pagina: 11, escore: 1.1 }],
        },
      };
    },
  };
}

async function comPasta(fn) {
  const dir = await mkdtemp(path.join(os.tmpdir(), "julgamento-"));
  try { await fn(dir); } finally { await rm(dir, { recursive: true, force: true }); }
}

test("congelar grava cada pergunta com texto drenado, trechos com texto e metadados", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    await congelar({ casos: CASOS, roteador: roteadorFalso(), trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    const estado = await lerJson(arquivo, null);
    assert.equal(estado?.respostas?.length, 3);
    const r = estado?.respostas?.[0] ?? {};
    assert.equal(r.id, "G001");
    assert.equal(r.texto, "resposta de um");
    assert.equal(r.obtido, "manual");
    assert.equal(r.fonte, "manual, pagina 10");
    assert.deepEqual(r.trechos, [
      { id: 7, pagina: 10, escore: 3.2, texto: "texto do trecho sete" },
      { id: 9, pagina: 11, escore: 1.1, texto: "texto do trecho nove" },
    ]);
    assert.equal(r.provedor, "groq");
    assert.equal(r.modelo, "openai/gpt-oss-20b");
    assert.equal(r.raciocinio, "low");
    assert.equal(r.commit, "abc1234");
    assert.match(String(r.em), /-03:00$/);
    assert.equal(estado?.conjunto, "dev");
  });
});

// A recusa grava confianca 1 (base.js); em 28/10 isso passou por confianca da
// busca num relatorio. O congelado precisa da do dominio e do motivo.
test("congelar grava, na recusa do roteador, o motivo e a confianca do dominio", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const baixa = { nome: "manual", responder: async () => ({ texto: "x", suportada: true, confianca: 0.0414 }) };
    const nenhum = { nome: "manual", responder: async () => ({ suportada: false }) };
    const doCaso = { um: baixa, dois: nenhum };
    const roteador = { rotear: (p, c) => criarRoteador([doCaso[p] ?? baixa]).rotear(p, c) };
    await congelar({ casos: CASOS.slice(0, 2), roteador, trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    const [a, b] = (await lerJson(arquivo, null))?.respostas ?? [];
    assert.equal(a?.obtido, "nenhum");
    assert.equal(a?.confianca, 1);
    assert.equal(a?.confianca_dominio, 0.041);
    assert.equal(a?.motivo, "confianca abaixo do limiar");
    assert.equal(b?.confianca_dominio, null);
    assert.equal(b?.motivo, "nenhum dominio suportou");
  });
});

test("congelar nao poe motivo nem confianca_dominio em resposta que nao e recusa", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    const r = (await lerJson(arquivo, null))?.respostas?.[0] ?? {};
    assert.equal("confianca_dominio" in r, false);
    assert.equal("motivo" in r, false);
  });
});

test("congelar grava depois de CADA pergunta, nao so no fim", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const vistos = [];
    const roteador = roteadorFalso({
      aoChamar: async (_p, n) => { vistos.push((await lerJson(arquivo, null))?.respostas?.length ?? 0); },
    });
    await congelar({ casos: CASOS, roteador, trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    assert.deepEqual(vistos, [0, 1, 2]);
  });
});

test("congelar retoma sem refazer id gravado, e refaz o que ficou com erro", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const primeiro = roteadorFalso({ falhaEm: new Set(["dois"]) });
    await congelar({ casos: CASOS, roteador: primeiro, trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    // Falha numa pergunta nao mata o laco: a terceira foi feita.
    assert.deepEqual(primeiro.chamadas, ["um", "dois", "tres"]);
    let estado = await lerJson(arquivo, null);
    assert.match(String(estado?.respostas?.find((r) => r.id === "G002")?.erro), /falha em dois/);
    assert.equal(estado?.respostas?.find((r) => r.id === "G003")?.texto, "resposta de tres");

    const segundo = roteadorFalso();
    await congelar({ casos: CASOS, roteador: segundo, trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    assert.deepEqual(segundo.chamadas, ["dois"]);
    estado = await lerJson(arquivo, null);
    assert.deepEqual(estado?.respostas?.map((r) => r.id), ["G001", "G002", "G003"]);
    const dois = estado?.respostas?.find((r) => r.id === "G002") ?? {};
    assert.equal(dois.texto, "resposta de dois");
    assert.equal("erro" in dois, false);
  });
});

test("congelar espera o esperarMs do 429 e tenta a mesma pergunta de novo", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const dormir = semDormir();
    const roteador = roteadorFalso({ limitaEm: new Map([["dois", 2]]) });
    await congelar({ casos: CASOS, roteador, trechoPorId, arquivo, meta: META, conjunto: "dev", pausaMs: 50, dormir, log: mudo });
    assert.deepEqual(roteador.chamadas, ["um", "dois", "dois", "dois", "tres"]);
    // Duas esperas do 429 e duas pausas entre perguntas (nenhuma depois da ultima).
    assert.deepEqual(dormir.esperas, [50, 1234, 1234, 50]);
    const estado = await lerJson(arquivo, null);
    assert.equal(estado?.respostas?.find((r) => r.id === "G002")?.texto, "resposta de dois");
  });
});

test("congelar recusa retomar arquivo gerado com outro LLM", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    const roteador = roteadorFalso();
    await assert.rejects(
      congelar({ casos: CASOS, roteador, trechoPorId, arquivo, meta: { ...META, modelo: "outro" }, conjunto: "dev", dormir: semDormir(), log: mudo }),
      /outro LLM/,
    );
    assert.deepEqual(roteador.chamadas, []);
  });
});

// Limiar e busca entram na chave e no arquivo. So na chave, o arquivo gravaria
// null e a propria rodada recusaria retomar a si mesma.
test("congelar grava limiar e busca, retoma o proprio arquivo e recusa outro limiar", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const meta = { ...META, limiar: 0.1, busca: "lexical" };
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta, conjunto: "dev", dormir: semDormir(), log: mudo });
    const estado = await lerJson(arquivo, null);
    assert.equal(estado?.llm?.limiar, 0.1);
    assert.equal(estado?.llm?.busca, "lexical");

    const mesmo = roteadorFalso();
    await congelar({ casos: CASOS, roteador: mesmo, trechoPorId, arquivo, meta, conjunto: "dev", dormir: semDormir(), log: mudo });
    assert.deepEqual(mesmo.chamadas, ["dois", "tres"]);

    const outro = roteadorFalso();
    await assert.rejects(
      congelar({ casos: CASOS, roteador: outro, trechoPorId, arquivo, meta: { ...meta, limiar: 0.275 }, conjunto: "dev", dormir: semDormir(), log: mudo }),
      /outro LLM/,
    );
    assert.deepEqual(outro.chamadas, []);
  });
});

// Rodada 2 da linha de base: S1 e S2 so diferem na regra 4 do prompt. Retomar
// o arquivo de uma com o prompt da outra misturaria os dois bracos.
test("congelar grava o prompt e recusa retomar o arquivo com outro", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const meta = { ...META, limiar: 0.1, busca: "lexical", prompt: "duas-frases aaaaaaaaaaaa" };
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta, conjunto: "dev", dormir: semDormir(), log: mudo });
    assert.equal((await lerJson(arquivo, null))?.llm?.prompt, "duas-frases aaaaaaaaaaaa");
    const outro = roteadorFalso();
    await assert.rejects(
      congelar({ casos: CASOS, roteador: outro, trechoPorId, arquivo, meta: { ...meta, prompt: "essencial bbbbbbbbbbbb" }, conjunto: "dev", dormir: semDormir(), log: mudo }),
      /outro LLM/,
    );
    assert.deepEqual(outro.chamadas, []);
  });
});

// A recusa do conjunto na linha de comando mora em comum.mjs (test/comum.test.js).
// Aqui, a do arquivo: retomar um dev com reserva (ou o contrario) misturaria
// os dois conjuntos num arquivo que diz ser de um so.
test("congelar recusa retomar arquivo de outro conjunto", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    const roteador = roteadorFalso();
    let erro = null;
    try {
      await congelar({ casos: CASOS, roteador, trechoPorId, arquivo, meta: META, conjunto: "reserva", dormir: semDormir(), log: mudo });
    } catch (e) { erro = e; }
    assert.match(String(erro?.message), /e do conjunto dev; esta rodada e reserva/);
    assert.deepEqual(roteador.chamadas, []);
  });
});

// LLM falso do juiz: devolve as saidas na ordem e guarda as mensagens.
function juizFalso(saidas) {
  const pedidos = [];
  return {
    nome: "groq", modelo: "falso", raciocinio: null, pedidos,
    async completar(mensagens, opcoes) {
      pedidos.push({ mensagens, opcoes });
      const s = saidas.shift();
      if (s instanceof Error) throw s;
      // { texto, fim } simula a saida cortada por maxTokens.
      if (s && typeof s === "object") return { uso: null, ...s };
      return { texto: s, uso: null, fim: "stop" };
    },
  };
}
const ITEM = {
  id: "G001", pergunta: "um", texto: "resposta", fonte: "manual, pagina 10", alerta: null, simbolo: null,
  trechos: [{ id: 7, pagina: 10, escore: 3.2, texto: "texto do trecho sete" }],
  resposta_referencia: "referencia", fonte_canonica: "manual p.10", fora_de_escopo: "nao",
};

test("lerVeredito aceita JSON com cerca e recusa classe fora das cinco", () => {
  assert.equal(lerVeredito('```json\n{"classe":"incorreta","justificativa":"j","citacao":"c"}\n```').classe, "incorreta");
  assert.equal(lerVeredito('{"classe":"quase certa"}').classe, undefined);
  assert.equal(lerVeredito("nao e json").classe, undefined);
});

test("juiz com classe invalida e refeito uma vez e depois marcado invalida", async () => {
  for (const juiz of Object.values(JUIZES)) {
    const llm = juizFalso(['{"classe":"meio certa","justificativa":"x","citacao":""}', "lixo"]);
    const v = await julgarUma({ llm, juiz, item: ITEM, dormir: semDormir() });
    assert.equal(v.classe, "invalida", juiz.nome);
    assert.equal(v.tentativas, 2, juiz.nome);
    assert.equal(llm.pedidos.length, 2, juiz.nome);
    // A segunda tentativa diz o que estava errado.
    assert.match(JSON.stringify(llm.pedidos[1]?.mensagens ?? []), /correta_fundamentada/, juiz.nome);
    assert.equal(llm.pedidos[0]?.opcoes?.json, true, juiz.nome);
  }
});

test("juiz refeito que acerta na segunda fica com a classe e duas tentativas", async () => {
  const llm = juizFalso(["{}", '{"classe":"recusa_correta","justificativa":"j","citacao":"c"}']);
  const v = await julgarUma({ llm, juiz: JUIZES.a, item: ITEM, dormir: semDormir() });
  assert.equal(v.classe, "recusa_correta");
  assert.equal(v.tentativas, 2);
  assert.equal(v.justificativa, "j");
  assert.equal(v.citacao, "c");
});

test("juiz espera o 429 sem gastar a tentativa de refazer", async () => {
  const e = Object.assign(new Error("groq 429"), { status: 429, esperarMs: 900 });
  const llm = juizFalso([e, '{"classe":"incorreta","justificativa":"j","citacao":""}']);
  const dormir = semDormir();
  const v = await julgarUma({ llm, juiz: JUIZES.b, item: ITEM, dormir });
  assert.equal(v.classe, "incorreta");
  assert.equal(v.tentativas, 1);
  assert.deepEqual(dormir.esperas, [900]);
});

test("os dois juizes tem metodos diferentes: A rubrica, B afirmacoes", () => {
  const a = JSON.stringify(JUIZES.a.montar(ITEM));
  const b = JSON.stringify(JUIZES.b.montar(ITEM));
  assert.match(a, /rubrica/i);
  assert.match(b, /afirmac/i);
  assert.notEqual(JUIZES.a.modelo, JUIZES.b.modelo);
  assert.equal(JUIZES.a.modelo, "openai/gpt-oss-120b");
  assert.equal(JUIZES.b.modelo, "qwen/qwen3.8-27b");
  assert.equal(JUIZES.b.raciocinio, "none");
  for (const t of [a, b]) {
    assert.match(t, /texto do trecho sete/);
    assert.match(t, /referencia/);
    assert.match(t, /manual p\.10/);
    assert.match(t, /JSON/);
  }
});

test("prejulgar grava por juiz, retoma, segue apos falha e nunca imprime a classe", async () => {
  await comPasta(async (dir) => {
    const respostas = [
      { ...ITEM, id: "G001" }, { ...ITEM, id: "G002" }, { id: "G003", erro: "falhou no congelador" },
    ];
    const gabaritoPorId = new Map();
    const arqA = path.join(dir, "juiz-a.json");
    const arqB = path.join(dir, "juiz-b.json");
    const ok = '{"classe":"recusa_incorreta","justificativa":"j","citacao":"c"}';
    const llmA = juizFalso([ok, new Error("rede caiu")]);
    const llmB = juizFalso([ok, ok]);
    const linhas = [];
    const log = { log: (s) => linhas.push(String(s)), warn: (s) => linhas.push(String(s)), error: (s) => linhas.push(String(s)) };
    await prejulgar({
      respostas, gabaritoPorId, nomeCongelado: "respostas-dev-x.json", commit: "abc",
      juizes: [{ juiz: JUIZES.a, llm: llmA, arquivo: arqA }, { juiz: JUIZES.b, llm: llmB, arquivo: arqB }],
      dormir: semDormir(), log,
    });
    const a = await lerJson(arqA, null);
    const b = await lerJson(arqB, null);
    assert.equal(a?.julgamentos?.G001?.classe, "recusa_incorreta");
    assert.match(String(a?.julgamentos?.G002?.erro), /rede caiu/);
    assert.equal(b?.julgamentos?.G002?.classe, "recusa_incorreta");
    // Pergunta que o congelador nao conseguiu responder nao vai ao juiz.
    assert.equal(a?.julgamentos?.G003, undefined);
    assert.equal(a?.modelo, "openai/gpt-oss-120b");
    assert.equal(a?.congelado, "respostas-dev-x.json");
    assert.ok(linhas.length > 0);
    for (const c of CLASSES) assert.equal(linhas.some((l) => l.includes(c)), false, `imprimiu ${c}`);

    // Retomada: so o G002 do juiz A volta ao LLM.
    const llmA2 = juizFalso([ok]);
    const llmB2 = juizFalso([]);
    await prejulgar({
      respostas, gabaritoPorId, nomeCongelado: "respostas-dev-x.json", commit: "abc",
      juizes: [{ juiz: JUIZES.a, llm: llmA2, arquivo: arqA }, { juiz: JUIZES.b, llm: llmB2, arquivo: arqB }],
      dormir: semDormir(), log: mudo,
    });
    assert.equal(llmA2.pedidos.length, 1);
    assert.equal(llmB2.pedidos.length, 0);
    assert.equal((await lerJson(arqA, null))?.julgamentos?.G002?.classe, "recusa_incorreta");
  });
});

const RESP = ["G001", "G002", "G003", "G004"].map((id) => ({ id, texto: "t" }));
const juizArq = (classes) => ({
  julgamentos: Object.fromEntries(Object.entries(classes).map(([id, classe]) => [id, { classe, texto_julgado: "t" }])),
});
const A = juizArq({ G001: "correta_fundamentada", G002: "incorreta", G003: "recusa_correta", G004: "invalida" });
const B = juizArq({ G001: "correta_fundamentada", G002: "correta_sem_fundamento", G003: "recusa_correta", G004: "incorreta" });

test("relatorio sem o julgamento do Leo nao imprime rotulo nem lista por pergunta", () => {
  for (const humano of [null, {}, { leo: {} }]) {
    const linhas = relatorio({ respostas: RESP, juizA: A, juizB: B, humano });
    const tudo = linhas.join("\n");
    assert.match(tudo, /kappa/);
    assert.match(tudo, /discord/);
    for (const c of [...CLASSES, "invalida"]) assert.equal(tudo.includes(c), false, `imprimiu ${c}`);
    for (const id of ["G001", "G002", "G003", "G004"]) assert.equal(tudo.includes(id), false, `imprimiu ${id}`);
  }
});

test("relatorio com o Leo: Leo x A, Leo x B e a lista so das perguntas que ele julgou", () => {
  const humano = { leo: juizArq({ G001: "correta_fundamentada", G002: "incorreta" }).julgamentos };
  const tudo = relatorio({ respostas: RESP, juizA: A, juizB: B, humano }).join("\n");
  assert.match(tudo, /leo x A/);
  assert.match(tudo, /leo x B/);
  assert.match(tudo, /G002/);
  assert.match(tudo, /correta_sem_fundamento/);
  // G003 e G004 o autor nao julgou: continuam lacradas.
  assert.equal(tudo.includes("G003"), false);
  assert.equal(tudo.includes("G004"), false);
});

test("sortear e deterministico pela semente, sem repetir e do tamanho pedido", () => {
  const ids = Array.from({ length: 62 }, (_, i) => `G${String(i + 1).padStart(3, "0")}`);
  const x = sortear(ids, 20, "7");
  assert.equal(x?.length, 20);
  assert.equal(new Set(x).size, 20);
  assert.deepEqual(sortear(ids, 20, "7"), x);
  assert.notDeepEqual(sortear(ids, 20, "8"), x);
  assert.ok(x.every((id) => ids.includes(id)));
});

test("lerJson devolve o padrao so quando o arquivo nao existe", async () => {
  await comPasta(async (dir) => {
    assert.equal(await lerJson(path.join(dir, "nao.json"), "padrao"), "padrao");
    const ruim = path.join(dir, "ruim.json");
    await writeFile(ruim, "{quebrado");
    await assert.rejects(lerJson(ruim, "padrao"));
    assert.ok((await readFile(ruim, "utf8")).length > 0);
  });
});

// ---------------------------------------------------------------------------
// Rodada de correcao 1 (revisao da tarefa 3)

const SECAO_10_2 = [
  "incorreta: diverge da referencia",
  "correta_sem_fundamento: o conteudo bate com a referencia, mas a fonte nao foi declarada ou nao inclui a pagina canonica",
  "acerto por sorte",
];

test("as definicoes sao as mesmas nos dois juizes e dizem o que a secao 10.2 diz", () => {
  assert.equal(typeof DEFINICOES, "string");
  for (const juiz of Object.values(JUIZES)) {
    assert.ok(juiz.montar(ITEM)[0].content.includes(DEFINICOES), `juiz ${juiz.nome} sem as definicoes comuns`);
  }
  for (const trecho of SECAO_10_2) assert.ok(DEFINICOES.includes(trecho), `falta: ${trecho}`);
  // A regra antiga ("fato que os trechos nao trazem e incorreta") nao volta.
  assert.equal(DEFINICOES.includes("nao trazem"), false);
});

test("responder outra coisa nao e recusa: e incorreta", () => {
  assert.match(String(DEFINICOES), /Responder outra coisa que nao a pergunta nao e recusa: e incorreta\./);
  assert.equal(String(DEFINICOES).includes("nao responder ao que foi perguntado"), false);
});

test("resposta de simbolo se julga pela referencia e pelo simbolo, nao pelos trechos que nao tem", () => {
  const t = descreverItem?.({ ...ITEM, trechos: [], simbolo: { id: 20, nome: "pneu" } });
  assert.match(String(t), /julgue pela referencia e pelo simbolo identificado/);
  assert.match(String(DEFINICOES), /falta de trechos nao a torna incorreta/);
});

test("os metodos seguem as definicoes: R3 nao pune fato fora dos trechos, B separa sem_apoio de contradita", () => {
  const a = JUIZES.a.montar(ITEM)[0].content;
  const b = JUIZES.b.montar(ITEM)[0].content;
  assert.match(a, /Fato que bate com a referencia mas nao esta nos trechos conta como sim aqui e pesa em R4/);
  assert.match(b, /correta_sem_fundamento se nao \(inclusive afirmacao central que bate com a referencia mas e sem_apoio nos trechos\)/);
  assert.match(b, /incorreta se alguma afirmacao central for contradita,/);
});

function roteadorSempre429(esperarMs) {
  const chamadas = [];
  return {
    chamadas,
    async rotear(p) {
      chamadas.push(p);
      throw Object.assign(new Error("groq 429: cota"), { status: 429, esperarMs });
    },
  };
}
const CINCO = ["um", "dois", "tres", "quatro", "cinco"].map((p, i) => ({ id: `G00${i + 1}`, pergunta: p, conjunto: "dev" }));

test("congelar para depois de 3 perguntas seguidas com erro, e a espera do 429 tem teto de 120 s", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const dormir = semDormir();
    const r = await congelar({ casos: CINCO, roteador: roteadorSempre429(3600000), trechoPorId, arquivo, meta: META, conjunto: "dev", dormir, log: mudo });
    assert.match(String(r?.parado), /3 perguntas seguidas falharam/);
    assert.match(String(r?.parado), /groq 429: cota/);
    const estado = await lerJson(arquivo, null);
    assert.deepEqual(estado?.respostas?.map((x) => x.id), ["G001", "G002", "G003"]);
    assert.ok(dormir.esperas.length > 0);
    assert.ok(dormir.esperas.every((ms) => ms <= 120000), `espera acima do teto: ${Math.max(...dormir.esperas)}`);
  });
});

test("congelar zera a contagem de falhas seguidas quando uma pergunta da certo", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-x.json");
    const roteador = roteadorFalso({ falhaEm: new Set(["um", "dois", "quatro", "cinco"]) });
    const r = await congelar({ casos: CINCO, roteador, trechoPorId, arquivo, meta: META, conjunto: "dev", dormir: semDormir(), log: mudo });
    assert.equal(r?.parado ?? null, null);
    assert.equal(roteador.chamadas.length, 5);
  });
});

test("prejulgar para depois de 3 perguntas seguidas sem nenhum veredito", async () => {
  await comPasta(async (dir) => {
    const respostas = ["G001", "G002", "G003", "G004", "G005"].map((id) => ({ ...ITEM, id }));
    const cota = () => Object.assign(new Error("groq 429: cota"), { status: 429, esperarMs: 9e9 });
    const llm = { nome: "groq", async completar() { throw cota(); } };
    const dormir = semDormir();
    const r = await prejulgar({
      respostas, gabaritoPorId: new Map(), nomeCongelado: "x.json", commit: "abc",
      juizes: [{ juiz: JUIZES.a, llm, arquivo: path.join(dir, "a.json") }], dormir, log: mudo,
    });
    assert.match(String(r?.parado), /3 perguntas seguidas falharam/);
    const a = await lerJson(path.join(dir, "a.json"), null);
    assert.deepEqual(Object.keys(a?.julgamentos ?? {}), ["G001", "G002", "G003"]);
    assert.ok(dormir.esperas.every((ms) => ms <= 120000));
  });
});

test("saida cortada por maxTokens e refeita com o dobro antes de qualquer outra coisa", async () => {
  const llm = juizFalso([{ texto: "", fim: "length" }, '{"classe":"incorreta","justificativa":"j","citacao":""}']);
  const v = await julgarUma({ llm, juiz: JUIZES.a, item: ITEM, dormir: semDormir() });
  assert.equal(v.classe, "incorreta");
  assert.equal(llm.pedidos[1]?.opcoes?.maxTokens, 2 * JUIZES.a.maxTokens);
});

test("cortada duas vezes vira invalida marcada como cortada, e a retomada refaz so essa", async () => {
  const llm = juizFalso([{ texto: "", fim: "length" }, { texto: "{\"cla", fim: "length" }]);
  const v = await julgarUma({ llm, juiz: JUIZES.a, item: ITEM, dormir: semDormir() });
  assert.equal(v.classe, "invalida");
  assert.equal(v.cortada, true);
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "a.json");
    await gravarJson(arquivo, {
      formato: 1, juiz: "a", modelo: JUIZES.a.modelo, raciocinio: JUIZES.a.raciocinio, prompt: hashDoPrompt?.(JUIZES.a),
      julgamentos: {
        G001: { classe: "invalida", cortada: true, texto_julgado: "resposta" },
        G002: { classe: "invalida", texto_julgado: "resposta" },
      },
    });
    const outro = juizFalso(['{"classe":"incorreta","justificativa":"j","citacao":""}']);
    await prejulgar({
      respostas: [{ ...ITEM, id: "G001" }, { ...ITEM, id: "G002" }], gabaritoPorId: new Map(), nomeCongelado: "x.json",
      commit: "abc", juizes: [{ juiz: JUIZES.a, llm: outro, arquivo }], dormir: semDormir(), log: mudo,
    });
    assert.equal(outro.pedidos.length, 1);
    const j = (await lerJson(arquivo, null))?.julgamentos ?? {};
    assert.equal(j.G001?.classe, "incorreta");
    assert.equal(j.G002?.classe, "invalida");
  });
});

test("o arquivo do juiz guarda o hash do prompt e a retomada com outro prompt e recusada", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "a.json");
    const llm = juizFalso(['{"classe":"incorreta","justificativa":"j","citacao":""}']);
    await prejulgar({
      respostas: [{ ...ITEM, id: "G001" }], gabaritoPorId: new Map(), nomeCongelado: "x.json", commit: "abc",
      juizes: [{ juiz: JUIZES.a, llm, arquivo }], dormir: semDormir(), log: mudo,
    });
    const gravado = await lerJson(arquivo, null);
    assert.match(String(gravado?.prompt), /^[0-9a-f]{64}$/);
    assert.equal(gravado?.prompt, hashDoPrompt?.(JUIZES.a));
    await gravarJson(arquivo, { ...gravado, prompt: "0".repeat(64) });
    const outro = juizFalso([]);
    await assert.rejects(
      prejulgar({
        respostas: [{ ...ITEM, id: "G002" }], gabaritoPorId: new Map(), nomeCongelado: "x.json", commit: "abc",
        juizes: [{ juiz: JUIZES.a, llm: outro, arquivo }], dormir: semDormir(), log: mudo,
      }),
      /outro prompt/,
    );
    assert.equal(outro.pedidos.length, 0);
  });
});

test("gravarJson tenta o rename de novo quando o Windows segura o arquivo, e desiste depois", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "x.json");
    const fsp = await import("node:fs/promises");
    let falhas = 2;
    let tentativas = 0;
    const fsTravado = {
      ...fsp,
      async rename(a, b) {
        tentativas++;
        if (falhas-- > 0) throw Object.assign(new Error("travado"), { code: "EPERM" });
        return fsp.rename(a, b);
      },
    };
    await gravarJson(arquivo, { ok: 1 }, { fs: fsTravado, esperar: async () => {} });
    assert.equal(tentativas, 3);
    assert.deepEqual(await lerJson(arquivo, null), { ok: 1 });
    falhas = 99;
    tentativas = 0;
    await assert.rejects(gravarJson(arquivo, { ok: 2 }, { fs: fsTravado, esperar: async () => {} }), /travado/);
    assert.equal(tentativas, 5);
  });
});

test("relatorio tira da conta e conta o veredito de texto diferente do congelado", () => {
  const juizB = { julgamentos: { ...B.julgamentos, G001: { classe: "correta_fundamentada", texto_julgado: "outro texto" } } };
  const tudo = relatorio({ respostas: RESP, juizA: A, juizB, humano: null }).join("\n");
  assert.match(tudo, /1 vereditos de texto diferente do congelado, fora da conta/);
  assert.match(tudo, /A x B: n 2,/);
});

// O humano passa pelo mesmo filtro dos juizes: julgamento dado sobre outro
// texto (ou sem o texto registrado) nao entra no kappa de autor x juiz.
test("relatorio tira da conta o julgamento humano de texto diferente do congelado", () => {
  const humano = {
    leo: {
      G001: { classe: "correta_fundamentada", texto_julgado: "t" },
      G002: { classe: "incorreta", texto_julgado: "outro texto" },
      G003: { classe: "recusa_correta" },
    },
  };
  const tudo = relatorio({ respostas: RESP, juizA: A, juizB: B, humano }).join("\n");
  assert.match(tudo, /leo x A: n 1,/);
  assert.match(tudo, /leo: 2 julgamentos de texto diferente do congelado, fora da conta/);
  assert.equal(tudo.includes("G002"), false);
});

test("carregarVetorial so diz que ligou os embeddings depois de criar o provedor", async () => {
  const original = config.embeddings.provedor;
  config.embeddings.provedor = "teste";
  const ditos = [];
  const log = { log: (s) => ditos.push(["log", s]), warn: (s) => ditos.push(["warn", s]) };
  try {
    const v = await carregarVetorial(log, {
      carregar: async () => ({ modelo: "m", total: 1 }),
      criarProvedor: () => { throw new Error("provedor quebrado"); },
    });
    assert.equal(v, null);
    assert.equal(ditos.some(([t, s]) => t === "log" && /^embeddings:/.test(s)), false);
    assert.ok(ditos.some(([t, s]) => t === "warn" && /provedor quebrado/.test(s)));
  } finally {
    config.embeddings.provedor = original;
  }
});

test("direcao separa juiz acima, abaixo e eixo trocado, so nas perguntas que o humano julgou", () => {
  const h = { G1: "correta_sem_fundamento", G2: "correta_fundamentada", G3: "recusa_incorreta", G4: "incorreta", G5: "incorreta" };
  const j = { G1: "correta_fundamentada", G2: "incorreta", G3: "recusa_correta", G4: "recusa_correta", G5: "incorreta", G9: "incorreta" };
  const d = direcao(h, j);
  assert.equal(d.acima, 2); // G1 e G3
  assert.equal(d.abaixo, 1); // G2
  assert.equal(d.eixo, 1); // G4
  assert.equal(d.pares.get("correta_sem_fundamento -> correta_fundamentada"), 1);
  assert.equal([...d.pares.values()].reduce((a, b) => a + b, 0), 4);
});

test("teste do sinal bilateral exato", () => {
  assert.equal(testeDoSinal(0, 0), 1);
  assert.equal(testeDoSinal(3, 3), 1);
  // 8 a 0: 2 x (1/2)^8
  assert.ok(Math.abs(testeDoSinal(8, 0) - 2 / 256) < 1e-12);
  // 9 a 1: 2 x (1 + 10) / 1024
  assert.ok(Math.abs(testeDoSinal(1, 9) - 22 / 1024) < 1e-12);
});

test("relatorio com o Leo traz a direcao da discordancia de cada juiz", () => {
  const humano = { leo: juizArq({ G001: "correta_sem_fundamento", G002: "incorreta" }).julgamentos };
  const tudo = relatorio({ respostas: RESP, juizA: A, juizB: B, humano }).join("\n");
  assert.match(tudo, /direcao leo x A: A acima de leo \d+, abaixo \d+, eixo trocado \d+/);
  assert.match(tudo, /direcao leo x B:/);
});

test("congelar grava temperatura e limite de tokens, e recusa retomar com outra temperatura", async () => {
  await comPasta(async (dir) => {
    const arquivo = path.join(dir, "respostas-dev-t.json");
    const meta = { ...META, temperatura: 0.2, max_tokens: 400 };
    await congelar({ casos: CASOS.slice(0, 1), roteador: roteadorFalso(), trechoPorId, arquivo, meta, conjunto: "dev", dormir: semDormir(), log: mudo });
    const gravado = JSON.parse(await readFile(arquivo, "utf8"));
    assert.equal(gravado.llm.temperatura, 0.2);
    assert.equal(gravado.llm.max_tokens, 400);
    await assert.rejects(
      congelar({ casos: CASOS, roteador: roteadorFalso(), trechoPorId, arquivo, meta: { ...meta, temperatura: 0 }, conjunto: "dev", dormir: semDormir(), log: mudo }),
      /outro LLM/,
    );
  });
});

test("juiz de conclusao falsa le a referencia e so aceita as duas classes dele", async () => {
  const { JUIZ_CONCLUSAO, lerVeredito } = await import("../ferramentas/julgamento.mjs");
  const [, usuario] = JUIZ_CONCLUSAO.montar({ pergunta: "como troco a roda", resposta_referencia: "soltar os parafusos", texto: "Pronto." });
  assert.match(usuario.content, /Resposta de referencia do gabarito: soltar os parafusos/);
  assert.equal(lerVeredito('{"classe": "conclusao_falsa"}', JUIZ_CONCLUSAO.classes).classe, "conclusao_falsa");
  assert.ok(lerVeredito('{"classe": "incompleta"}', JUIZ_CONCLUSAO.classes).motivo);
});
