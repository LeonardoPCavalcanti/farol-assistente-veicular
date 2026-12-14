// Integracao do WebSocket com um dialogo falso de fluxo lento: dois turnos na
// mesma conexao, interrupcao de um so, erro no meio e telemetria. Sobe o
// servidor numa porta livre, sem dados do manual, sem LLM e sem banco.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import WebSocket, { WebSocketServer } from "ws";
import { criarServidorDeDialogo } from "../src/conversa/conexao.js";
import { linhaDoTurno } from "../src/banco/linhas.js";
import { TEXTO_DE_ERRO } from "../src/conversa/dialogo.js";

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Cada pergunta escolhe o comportamento do fluxo pelo texto.
async function* fluxoDe(fala) {
  if (fala === "longa") {
    // Nao olha o sinal: quem para de ler e o servidor.
    for (let i = 0; i < 100; i++) {
      yield `Frase longa numero ${i} do turno. `;
      await espera(15);
    }
  } else if (fala === "quebra") {
    yield "Primeira frase que sai inteira. ";
    await espera(10);
    yield "Segunda que nao ter";
    throw new Error("llm caiu no meio");
  } else {
    for (const f of ["Primeira frase curta aqui. ", "Segunda frase curta aqui. ", "Terceira frase curta aqui."]) {
      await espera(10);
      yield f;
    }
  }
}

// Pedacos lidos do fluxo "fecha", para provar que a conexao encerrada para a leitura.
let lidosDoFecha = 0;
async function* fluxoQueConta() {
  for (let i = 0; i < 100; i++) {
    lidosDoFecha++;
    yield `Frase do turno que perde a conexao ${i}. `;
    await espera(15);
  }
}

const dialogoFalso = {
  async responder(idSessao, fala, contexto) {
    if (fala === "explode") throw Object.assign(new Error("roteador quebrou"), { seq: 9 });
    if (fala === "espera") {
      // Dominio que usa o sinal antes de devolver: o aborto vira AbortError aqui.
      await new Promise((_, falha) => contexto.sinal.addEventListener("abort", () =>
        falha(Object.assign(new DOMException("abortado", "AbortError"), { seq: 4 }))));
    }
    if (fala === "fonte-quebra") {
      // Defeito inesperado dentro do conduzirTurno, depois das parcial: a
      // fonte e lida so na mensagem resposta.
      let leituras = 0;
      const resposta = { texto: "", confianca: 0.8, suportada: true, fluxo: fluxoDe("curta") };
      Object.defineProperty(resposta, "fonte", {
        enumerable: true, configurable: true,
        get() { if (leituras++ === 0) throw new Error("defeito inesperado"); return "f"; },
      });
      return { seq: 2, resultado: { dominio: "manual", resposta } };
    }
    return {
      seq: 1, pergunta_combinada: null, abriu_pendencia: false, fechou_pendencia: false,
      resultado: {
        dominio: "manual",
        resposta: {
          texto: "", fonte: "manual, pagina 1", confianca: 0.8, suportada: true,
          fluxo: fala === "fecha" ? fluxoQueConta() : fluxoDe(fala), sinal: contexto.sinal,
        },
      },
    };
  },
};

let servidor, porta;
const registros = [];
const telemetrias = [];
const ordem = [];
const logs = [];

before(async () => {
  const aoConectar = criarServidorDeDialogo({
    dialogo: dialogoFalso,
    aoTerminarTurno: (r) => {
      if (r.idTurnoApp === "L") throw new Error("gravador quebrou");
      registros.push(r); ordem.push(`turno:${r.idTurnoApp}`);
    },
    aoEncerrarSessao: () => {},
    log: (m) => logs.push(m),
    rotular: (nome) => (nome === "manual" ? "Manual do carro" : null),
    aoTelemetria: (idSessao, idTurno, marcos) => { telemetrias.push({ idSessao, idTurno, marcos }); ordem.push(`telemetria:${idTurno}`); },
  });
  servidor = http.createServer();
  const wss = new WebSocketServer({ server: servidor, path: "/ws/dialogo" });
  wss.on("connection", aoConectar);
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  porta = servidor.address().port;
});

after(() => new Promise((ok) => servidor.close(ok)));

async function conectar() {
  const ws = new WebSocket(`ws://127.0.0.1:${porta}/ws/dialogo`);
  const msgs = [];
  const ouvintes = new Set();
  ws.on("message", (b) => {
    msgs.push(JSON.parse(b.toString()));
    for (const f of ouvintes) f();
  });
  await new Promise((ok, falha) => { ws.once("open", ok); ws.once("error", falha); });
  const ate = (pred, ms = 3000) => new Promise((ok, falha) => {
    const conferir = () => { if (pred(msgs)) { ouvintes.delete(conferir); clearTimeout(t); ok(msgs); } };
    const t = setTimeout(() => { ouvintes.delete(conferir); falha(new Error(`tempo esgotado; recebidas: ${JSON.stringify(msgs)}`)); }, ms);
    ouvintes.add(conferir);
    conferir();
  });
  const mandar = (m) => ws.send(JSON.stringify(m));
  return { ws, msgs, ate, mandar };
}

const doTurno = (msgs, id) => msgs.filter((m) => m.id_turno === id);
const fimDe = (id) => (msgs) => msgs.some((m) => m.id_turno === id && (m.tipo === "fim" || m.tipo === "erro"));

test("dois turnos na mesma conexao: interromper um nao para o outro, cada mensagem com o id_turno certo", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "longa", id_turno: "A", id_sessao: "s-ws" });
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "B", id_sessao: "s-ws" });
  await c.ate((ms) => ms.some((m) => m.id_turno === "A" && m.tipo === "parcial"));
  c.mandar({ tipo: "interromper", id_turno: "A" });
  await c.ate(fimDe("A"));
  await c.ate(fimDe("B"));
  c.ws.close();

  // Nada sem id_turno, e so os dois ids que existem.
  assert.deepEqual([...new Set(c.msgs.map((m) => m.id_turno))].sort(), ["A", "B"]);
  const a = doTurno(c.msgs, "A");
  const b = doTurno(c.msgs, "B");
  assert.equal(a.at(-1).tipo, "fim");
  assert.equal(a.at(-1).interrompido, true);
  // Interrompido parou cedo: bem menos que as 100 frases do fluxo.
  assert.ok(a.filter((m) => m.tipo === "parcial").length < 20);
  assert.deepEqual(b.map((m) => m.tipo), ["parcial", "parcial", "parcial", "resposta", "fim"]);
  assert.deepEqual(b.filter((m) => m.tipo === "parcial").map((m) => m.seq), [1, 2, 3]);
  assert.equal(b.at(-1).interrompido, false);
  assert.equal(b[3].texto, "Primeira frase curta aqui. Segunda frase curta aqui. Terceira frase curta aqui.");
  assert.equal(b[3].id_sessao, "s-ws");

  // O banco recebe o texto que saiu e o interrompido.
  await espera(20);
  const regA = registros.find((r) => r.idTurnoApp === "A");
  const regB = registros.find((r) => r.idTurnoApp === "B");
  const linhaA = linhaDoTurno(regA);
  assert.equal(linhaA.interrompido, true);
  assert.equal(linhaA.texto, a.find((m) => m.tipo === "resposta").texto);
  assert.equal(linhaA.erro, null);
  assert.equal(linhaDoTurno(regB).interrompido, false);
  assert.equal(linhaDoTurno(regB).texto, b[3].texto);
  // O fluxo nao fica pendurado na resposta gravada.
  assert.equal("fluxo" in regB.saida.resultado.resposta, false);
});

test("o sinal do turno chega ao dialogo e aborta so o turno interrompido", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "longa", id_turno: "S1", id_sessao: "s-sinal" });
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "S2", id_sessao: "s-sinal" });
  await c.ate((ms) => ms.some((m) => m.id_turno === "S1" && m.tipo === "parcial"));
  c.mandar({ tipo: "interromper", id_turno: "S1" });
  await c.ate(fimDe("S1"));
  await c.ate(fimDe("S2"));
  c.ws.close();
  await espera(20);
  const s1 = registros.find((r) => r.idTurnoApp === "S1").saida.resultado.resposta.sinal;
  const s2 = registros.find((r) => r.idTurnoApp === "S2").saida.resultado.resposta.sinal;
  assert.ok(s1 instanceof AbortSignal);
  assert.equal(s1.aborted, true);
  assert.equal(s2.aborted, false);
});

test("interromper id desconhecido ou turno ja terminado: ignorado, sem erro, sem afetar outro turno", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "T1", id_sessao: "s-ign" });
  await c.ate(fimDe("T1"));
  const antes = c.msgs.length;
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "T2", id_sessao: "s-ign" });
  c.mandar({ tipo: "interromper", id_turno: "T1" });
  c.mandar({ tipo: "interromper", id_turno: "nunca-existiu" });
  c.mandar({ tipo: "interromper" });
  c.mandar({ tipo: "interromper", id_turno: 42 });
  await c.ate(fimDe("T2"));
  await espera(50);
  c.ws.close();
  const depois = c.msgs.slice(antes);
  assert.equal(depois.filter((m) => m.tipo === "erro").length, 0, JSON.stringify(depois));
  assert.ok(depois.every((m) => m.id_turno === "T2"));
  assert.equal(depois.at(-1).interrompido, false);
  assert.equal(depois.filter((m) => m.tipo === "parcial").length, 3);
});

test("fluxo que falha no meio: parcial fica, erro com id_turno, banco com texto parcial e erro", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "quebra", id_turno: "Q", id_sessao: "s-erro" });
  await c.ate(fimDe("Q"));
  await espera(20);
  c.ws.close();
  const q = doTurno(c.msgs, "Q");
  assert.deepEqual(q.map((m) => m.tipo), ["parcial", "erro"]);
  assert.equal(q[1].erro, "llm caiu no meio");
  const linha = linhaDoTurno(registros.find((r) => r.idTurnoApp === "Q"));
  assert.equal(linha.texto, "Primeira frase que sai inteira.");
  assert.equal(linha.erro, "llm caiu no meio");
  assert.equal(linha.dominio, "manual");
  assert.equal(linha.interrompido, false);
});

test("erro antes do fluxo e pergunta sem texto: erro leva o id_turno", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "explode", id_turno: "E1", id_sessao: "s-e" });
  c.mandar({ tipo: "pergunta", texto: "   ", id_turno: "E2", id_sessao: "s-e" });
  await c.ate(fimDe("E1"));
  await c.ate(fimDe("E2"));
  c.ws.close();
  assert.deepEqual(doTurno(c.msgs, "E1"), [{ tipo: "erro", id_turno: "E1", erro: "roteador quebrou", fala: TEXTO_DE_ERRO, texto_falado: "Não consegui responder agora. Pode repetir a pergunta?" }]);
  assert.equal(doTurno(c.msgs, "E2")[0].tipo, "erro");
  await espera(20);
  const reg = registros.find((r) => r.idTurnoApp === "E1");
  assert.equal(reg.seq, 9);
  assert.equal(reg.saida, null);
  // Pergunta sem texto nao vira turno no banco.
  assert.equal(registros.some((r) => r.idTurnoApp === "E2"), false);
});

test("resposta leva o rotulo que o servidor da ao dominio", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "R1", id_sessao: "s-rotulo" });
  await c.ate(fimDe("R1"));
  c.ws.close();
  const resposta = doTurno(c.msgs, "R1").find((m) => m.tipo === "resposta");
  assert.equal(resposta.dominio, "manual");
  assert.equal(resposta.rotulo, "Manual do carro");
});

test("json invalido responde erro sem id_turno", async () => {
  const c = await conectar();
  c.ws.send("{nao e json");
  await c.ate((ms) => ms.length > 0);
  c.ws.close();
  assert.deepEqual(c.msgs, [{ tipo: "erro", erro: "json invalido", fala: TEXTO_DE_ERRO, texto_falado: "Não consegui responder agora. Pode repetir a pergunta?" }]);
});

test("pergunta sem id_turno: o servidor gera um e usa em todas as mensagens", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_sessao: "s-gerado" });
  await c.ate((ms) => ms.some((m) => m.tipo === "fim"));
  c.ws.close();
  const ids = new Set(c.msgs.map((m) => m.id_turno));
  assert.equal(ids.size, 1);
  assert.match([...ids][0], /^[0-9a-f-]{36}$/);
});

test("id_turno repetido de um turno em andamento e recusado sem tocar no primeiro", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "R", id_sessao: "s-rep" });
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "R", id_sessao: "s-rep" });
  await c.ate((ms) => ms.some((m) => m.tipo === "fim"));
  await espera(30);
  c.ws.close();
  const tipos = c.msgs.map((m) => m.tipo);
  assert.equal(tipos.filter((t) => t === "erro").length, 1);
  // Sem id_turno: com ele, o erro pareceria o fim do turno vivo.
  assert.equal("id_turno" in c.msgs.find((m) => m.tipo === "erro"), false);
  assert.equal(tipos.filter((t) => t === "fim").length, 1);
  assert.equal(tipos.filter((t) => t === "parcial").length, 3);
  assert.equal(doTurno(c.msgs, "R").at(-1).tipo, "fim");
});

test("interromper antes de o dialogo devolver: resposta vazia e depois fim interrompido", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "espera", id_turno: "P", id_sessao: "s-antes" });
  await espera(20);
  c.mandar({ tipo: "interromper", id_turno: "P" });
  await c.ate(fimDe("P"));
  await espera(20);
  c.ws.close();
  const p = doTurno(c.msgs, "P");
  assert.deepEqual(p.map((m) => m.tipo), ["resposta", "fim"]);
  assert.deepEqual(p[0], {
    tipo: "resposta", id_turno: "P", texto: "", fonte: null, dominio: null, rotulo: null, confianca: null, id_sessao: "s-antes",
  });
  assert.equal(p[1].interrompido, true);
  const reg = registros.find((r) => r.idTurnoApp === "P");
  assert.equal(reg.interrompido, true);
  assert.equal(reg.erro, null);
  assert.equal(reg.seq, 4);
});

test("conexao fechada no meio do turno: o turno e abortado, o fluxo para de ser lido, grava interrompido", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "fecha", id_turno: "F", id_sessao: "s-fecha" });
  await c.ate((ms) => ms.some((m) => m.id_turno === "F" && m.tipo === "parcial"));
  c.ws.close();
  await espera(150);
  const lidos = lidosDoFecha;
  await espera(150);
  assert.equal(lidosDoFecha, lidos, "o fluxo continuou sendo lido depois do close");
  assert.ok(lidos < 20, `leu ${lidos} pedacos`);
  const reg = registros.find((r) => r.idTurnoApp === "F");
  assert.ok(reg, "o turno nao foi gravado");
  assert.equal(reg.interrompido, true);
  assert.equal(reg.erro, null);
});

test("falha inesperada dentro do turno: grava o texto que saiu, sem o fluxo pendurado", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "fonte-quebra", id_turno: "X", id_sessao: "s-x" });
  await c.ate(fimDe("X"));
  await espera(20);
  c.ws.close();
  const x = doTurno(c.msgs, "X");
  assert.deepEqual(x.map((m) => m.tipo), ["parcial", "parcial", "parcial", "erro"]);
  assert.equal(x.at(-1).erro, "defeito inesperado");
  const reg = registros.find((r) => r.idTurnoApp === "X");
  assert.equal(reg.erro, "defeito inesperado");
  assert.equal(reg.saida.resultado.resposta.texto,
    "Primeira frase curta aqui. Segunda frase curta aqui. Terceira frase curta aqui.");
  assert.equal("fluxo" in reg.saida.resultado.resposta, false);
});

test("inicio_de_fala_ms so vale numero finito e nao negativo", async () => {
  const c = await conectar();
  const casos = { I1: "abc", I2: -5, I3: { a: 1 }, I4: 1200 };
  for (const [id, v] of Object.entries(casos)) {
    c.mandar({ tipo: "pergunta", texto: "curta", id_turno: id, id_sessao: "s-ini", inicio_de_fala_ms: v });
  }
  for (const id of Object.keys(casos)) await c.ate(fimDe(id));
  await espera(20);
  c.ws.close();
  const marcou = (id) => registros.find((r) => r.idTurnoApp === id).crono.marcos.has("inicio_de_fala");
  assert.deepEqual(["I1", "I2", "I3", "I4"].map(marcou), [false, false, false, true]);
  const asr = registros.find((r) => r.idTurnoApp === "I4").crono.resumo().asr_ms;
  assert.ok(Number.isFinite(asr) && asr >= 1100, String(asr));
});

test("telemetria de turno em voo: mensagens juntadas num objeto so, com teto de 20 marcos", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "J", id_sessao: "s-junta" });
  await c.ate((ms) => ms.some((m) => m.id_turno === "J" && m.tipo === "parcial"));
  c.mandar({ tipo: "telemetria", id_turno: "J", id_sessao: "s-junta", marcos: { a: 1 } });
  c.mandar({ tipo: "telemetria", id_turno: "J", id_sessao: "s-junta", marcos: { b: 2, a: 3 } });
  // Passaria do teto junto com as duas acima: ignorada inteira.
  c.mandar({ tipo: "telemetria", id_turno: "J", id_sessao: "s-junta",
    marcos: Object.fromEntries(Array.from({ length: 19 }, (_, i) => [`c${i}`, i])) });
  await c.ate(fimDe("J"));
  await espera(50);
  c.ws.close();
  assert.deepEqual(telemetrias.filter((t) => t.idTurno === "J"), [
    { idSessao: "s-junta", idTurno: "J", marcos: { a: 3, b: 2 } },
  ]);
});

test("telemetria: marcos validos vao para o gravador; de turno em andamento, depois do turno", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "M1", id_sessao: "s-tel" });
  await c.ate((ms) => ms.some((m) => m.id_turno === "M1" && m.tipo === "parcial"));
  // Chega antes do fim: so pode ir ao banco depois de o turno ser gravado.
  c.mandar({ tipo: "telemetria", id_turno: "M1", id_sessao: "s-tel", marcos: { primeira_amostra: 812 } });
  await c.ate(fimDe("M1"));
  c.mandar({ tipo: "telemetria", id_turno: "M0", id_sessao: "s-tel", marcos: { fim_de_fala: 120 } });
  c.mandar({ tipo: "telemetria", id_turno: "M2", id_sessao: "s-tel", marcos: { a: "nao e numero" } });
  c.mandar({ tipo: "telemetria", id_turno: "M3", id_sessao: "s-tel", marcos: [1, 2] });
  c.mandar({ tipo: "telemetria", id_sessao: "s-tel", marcos: { a: 1 } });
  await espera(80);
  c.ws.close();
  assert.deepEqual(telemetrias.filter((t) => t.idSessao === "s-tel"), [
    { idSessao: "s-tel", idTurno: "M1", marcos: { primeira_amostra: 812 } },
    { idSessao: "s-tel", idTurno: "M0", marcos: { fim_de_fala: 120 } },
  ]);
  assert.ok(ordem.indexOf("turno:M1") < ordem.indexOf("telemetria:M1"), ordem.join(" "));
  // Telemetria nunca responde nada, nem erro.
  assert.equal(c.msgs.filter((m) => m.tipo === "erro").length, 0);
});

test("quadro de texto com UTF-8 invalido: fecha so aquela conexao, aborta o turno dela e o servidor segue", async () => {
  // Sem ouvinte de "error" no socket do servidor, o ws emite o erro do quadro
  // invalido sem dono e o processo cai inteiro. Aqui a excecao e capturada
  // para virar assercao em vez de derrubar o arquivo de teste.
  const semDono = [];
  const capturar = (e) => semDono.push(e);
  process.on("uncaughtException", capturar);
  try {
    const ruim = await conectar();
    ruim.mandar({ tipo: "pergunta", texto: "longa", id_turno: "U1", id_sessao: "s-utf8" });
    await ruim.ate((ms) => ms.some((m) => m.id_turno === "U1" && m.tipo === "parcial"));
    const fechou = new Promise((ok) => ruim.ws.once("close", (codigo) => ok(codigo)));
    // 0xc3 0x28 nao e UTF-8 valido; binary false manda como quadro de texto.
    ruim.ws.send(Buffer.from([0xc3, 0x28]), { binary: false });
    assert.equal(await fechou, 1007);
    await espera(100);
    assert.deepEqual(semDono.map((e) => e.message), []);
    assert.ok(logs.some((m) => /websocket: erro na conexao: .*UTF-8/.test(m)), JSON.stringify(logs));
    const reg = registros.find((r) => r.idTurnoApp === "U1");
    assert.ok(reg, "o turno da conexao ruim nao foi gravado");
    assert.equal(reg.interrompido, true);

    const boa = await conectar();
    boa.mandar({ tipo: "pergunta", texto: "curta", id_turno: "U2", id_sessao: "s-utf8-2" });
    await boa.ate(fimDe("U2"));
    boa.ws.close();
    assert.equal(doTurno(boa.msgs, "U2").at(-1).tipo, "fim");
  } finally {
    process.off("uncaughtException", capturar);
  }
});

test("pergunta vazia com o id_turno de um turno vivo: erro sem id_turno e o turno vivo segue", async () => {
  const c = await conectar();
  try {
    c.mandar({ tipo: "pergunta", texto: "longa", id_turno: "V", id_sessao: "s-vivo" });
    await c.ate((ms) => ms.some((m) => m.id_turno === "V" && m.tipo === "parcial"));
    c.mandar({ tipo: "pergunta", texto: "", id_turno: "V", id_sessao: "s-vivo" });
    await c.ate((ms) => ms.some((m) => m.tipo === "erro"));
    const erro = c.msgs.find((m) => m.tipo === "erro");
    // Com o id_turno, o aplicativo leria este erro como o fim do turno vivo.
    assert.equal("id_turno" in erro, false, JSON.stringify(erro));
    assert.match(erro.erro, /id_turno repetido/);
    const antes = doTurno(c.msgs, "V").filter((m) => m.tipo === "parcial").length;
    await c.ate((ms) => doTurno(ms, "V").filter((m) => m.tipo === "parcial").length > antes);
    c.mandar({ tipo: "interromper", id_turno: "V" });
    await c.ate(fimDe("V"));
    assert.equal(doTurno(c.msgs, "V").at(-1).tipo, "fim");
  } finally {
    c.ws.close();
  }
});

test("todo erro leva a fala que o aplicativo diz, com ou sem id_turno", async () => {
  const c = await conectar();
  try {
    c.ws.send("{nao e json");
    c.mandar({ tipo: "pergunta", texto: "   " });
    c.mandar({ tipo: "pergunta", texto: "   ", id_turno: "G1", id_sessao: "s-fala" });
    c.mandar({ tipo: "pergunta", texto: "explode", id_turno: "G2", id_sessao: "s-fala" });
    c.mandar({ tipo: "pergunta", texto: "quebra", id_turno: "G3", id_sessao: "s-fala" });
    c.mandar({ tipo: "pergunta", texto: "longa", id_turno: "G4", id_sessao: "s-fala" });
    c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "G4", id_sessao: "s-fala" });
    await c.ate((ms) => ms.filter((m) => m.tipo === "erro").length >= 6);
    c.mandar({ tipo: "interromper", id_turno: "G4" });
    await c.ate(fimDe("G4"));
    const erros = c.msgs.filter((m) => m.tipo === "erro");
    assert.equal(erros.length, 6, JSON.stringify(erros));
    for (const e of erros) assert.equal(e.fala, TEXTO_DE_ERRO, JSON.stringify(e));
  } finally {
    c.ws.close();
  }
});

test("inicio_de_fala_ms e duracao: asr_ms sai igual ao que o aplicativo mandou", async () => {
  const c = await conectar();
  try {
    c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "H1", id_sessao: "s-dur", inicio_de_fala_ms: 1500 });
    await c.ate(fimDe("H1"));
    await espera(20);
  } finally {
    c.ws.close();
  }
  const asr = registros.find((r) => r.idTurnoApp === "H1").crono.resumo().asr_ms;
  // O marco e posto na recepcao menos a duracao, e o comando reconhecido logo
  // depois: a diferenca e a duracao mais o tempo de parse. O teto folgado
  // aguenta maquina carregada; lido como instante o valor sai negativo.
  assert.ok(asr >= 1500 && asr < 2500, String(asr));
});

test("fim_de_fala_ms e duracao: marca o fim da fala, origem do ttfa_percebido", async () => {
  const c = await conectar();
  try {
    c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "F1", id_sessao: "s-fim", inicio_de_fala_ms: 1500, fim_de_fala_ms: 400 });
    c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "F2", id_sessao: "s-fim", fim_de_fala_ms: "400" });
    await c.ate(fimDe("F1"));
    await c.ate(fimDe("F2"));
    await espera(20);
  } finally {
    c.ws.close();
  }
  const resumo = (id) => registros.find((r) => r.idTurnoApp === id).crono.resumo();
  const rec = resumo("F1").reconhecimento_ms;
  assert.ok(rec >= 400 && rec < 1400, String(rec));
  // Fala de 1,1 s: o inicio vem 1100 ms antes do fim, no mesmo relogio.
  const m = resumo("F1").marcos;
  assert.equal(m.fim_de_fala - m.inicio_de_fala, 1100);
  assert.equal("fim_de_fala" in resumo("F2").marcos, false);
});

test("falha do gancho do gravador vai para o log injetado, nao para o console", async () => {
  const c = await conectar();
  c.mandar({ tipo: "pergunta", texto: "curta", id_turno: "L", id_sessao: "s-log" });
  await c.ate(fimDe("L"));
  await espera(20);
  c.ws.close();
  assert.ok(logs.some((m) => /aoTerminarTurno falhou: gravador quebrou/.test(m)), JSON.stringify(logs));
});
