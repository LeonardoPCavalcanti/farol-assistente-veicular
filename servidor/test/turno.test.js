// Ordem das mensagens de um turno no protocolo v1 do WebSocket. O `enviar`
// falso so guarda as mensagens; o aplicativo sera escrito contra esta ordem.
import { test } from "node:test";
import assert from "node:assert/strict";
import { conduzirTurno } from "../src/conversa/turno.js";
import { Cronometro, Marco } from "../src/telemetria/cronometro.js";
import { criarDialogo, TEXTO_SEM_RESPOSTA, TEXTO_DE_ERRO } from "../src/conversa/dialogo.js";
import { criarMemoriaDeSessao } from "../src/conversa/memoria.js";
import { frasesDoTexto } from "../src/conversa/frases.js";

const ID = "turno-1";

function coletor() {
  const msgs = [];
  return { msgs, enviar: (m) => msgs.push(m) };
}

function cronoNovo() {
  const c = new Cronometro(ID);
  c.marcar(Marco.COMANDO_RECONHECIDO);
  return c;
}

function resultadoDe(resposta, dominio = "manual") {
  return { dominio, resposta: { fonte: "manual, pagina 10", confianca: 0.9, suportada: true, ...resposta } };
}

async function* pedacos(...lista) {
  for (const p of lista) {
    await new Promise((ok) => setTimeout(ok, 2));
    yield p;
  }
}

const tipos = (msgs) => msgs.map((m) => m.tipo);

test("texto sem fluxo: parcial por frase, resposta, fim, todas com o mesmo id_turno", async () => {
  const { msgs, enviar } = coletor();
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "O estepe fica no porta-malas. Use o macaco que vem junto." }),
    idTurno: ID, idSessao: "s1", enviar, crono: cronoNovo(),
  });
  assert.deepEqual(tipos(msgs), ["parcial", "parcial", "resposta", "fim"]);
  assert.deepEqual(msgs.slice(0, 2).map((m) => [m.seq, m.texto]), [
    [1, "O estepe fica no porta-malas."], [2, "Use o macaco que vem junto."],
  ]);
  for (const m of msgs) assert.equal(m.id_turno, ID, m.tipo);
  const resposta = msgs[2];
  assert.equal(resposta.texto, "O estepe fica no porta-malas. Use o macaco que vem junto.");
  assert.equal(resposta.fonte, "manual, pagina 10");
  assert.equal(resposta.dominio, "manual");
  assert.equal(resposta.confianca, 0.9);
  assert.equal(resposta.id_sessao, "s1");
  assert.equal(msgs[3].interrompido, false);
  assert.equal(typeof msgs[3].telemetria, "object");
  assert.equal(r.texto, resposta.texto);
  assert.equal(r.interrompido, false);
  assert.equal(r.erro, null);
});

test("alerta sai antes da primeira parcial e leva id_turno", async () => {
  const { msgs, enviar } = coletor();
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Pare o carro em local seguro agora.", alerta: "Atencao: luz vermelha." }),
    idTurno: ID, enviar, crono: cronoNovo(),
  });
  assert.deepEqual(tipos(msgs), ["alerta", "parcial", "resposta", "fim"]);
  assert.deepEqual(msgs[0], {
    tipo: "alerta", id_turno: ID, texto: "Atencao: luz vermelha.", texto_falado: "Atenção: luz vermelha.",
  });
});

test("parcial em ASCII leva texto_falado, e a voz do servidor sintetiza o falado", async () => {
  const { msgs, enviar } = coletor();
  const sintetizadas = [];
  const voz = {
    formato: { codificacao: "pcm_s16le", taxa: 22050, canais: 1 },
    async *sintetizar(frase) { sintetizadas.push(frase); yield new Uint8Array([1, 2]); },
  };
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Nao encontrei isso no manual. O estepe fica no porta-malas." }),
    idTurno: ID, enviar, crono: cronoNovo(), voz,
  });
  const parciais = msgs.filter((m) => m.tipo === "parcial");
  assert.equal(parciais[0].texto, "Nao encontrei isso no manual.");
  assert.equal(parciais[0].texto_falado, "Não encontrei isso no manual.");
  // Sem nada a trocar, o campo nao vai: o cliente usa o texto.
  assert.equal("texto_falado" in parciais[1], false);
  assert.deepEqual(sintetizadas, ["Não encontrei isso no manual.", "O estepe fica no porta-malas."]);
  // O banco continua com o texto como saiu; a tela ganha a versao com acento.
  const resposta = msgs.find((m) => m.tipo === "resposta");
  assert.equal(resposta.texto, "Nao encontrei isso no manual. O estepe fica no porta-malas.");
  assert.equal(resposta.texto_falado, "Não encontrei isso no manual. O estepe fica no porta-malas.");
});

test("resposta leva o rotulo recebido, e null quando nao ha", async () => {
  const um = coletor();
  await conduzirTurno({ resultado: resultadoDe({ texto: "Uma frase." }, "simbolos"), idTurno: ID, rotulo: "Luz do painel", enviar: um.enviar, crono: cronoNovo() });
  assert.equal(um.msgs.find((m) => m.tipo === "resposta").rotulo, "Luz do painel");
  const dois = coletor();
  await conduzirTurno({ resultado: resultadoDe({ texto: "Uma frase." }), idTurno: ID, enviar: dois.enviar, crono: cronoNovo() });
  assert.equal(dois.msgs.find((m) => m.tipo === "resposta").rotulo, null);
});

test("fluxo de pedacos: parcial por frase e primeiro_token_llm antes de primeira_frase", async () => {
  const { msgs, enviar } = coletor();
  const crono = cronoNovo();
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: pedacos("O estepe ", "fica no porta", "-malas.  Use o ", "macaco que vem junto.") }),
    idTurno: ID, enviar, crono,
  });
  assert.deepEqual(tipos(msgs), ["parcial", "parcial", "resposta", "fim"]);
  assert.deepEqual(msgs.filter((m) => m.tipo === "parcial").map((m) => m.seq), [1, 2]);
  // Espaco duplo do modelo some: o texto completo e as frases unidas por um espaco.
  assert.equal(r.texto, "O estepe fica no porta-malas. Use o macaco que vem junto.");
  const marcos = msgs.at(-1).telemetria.marcos;
  assert.ok(marcos[Marco.PRIMEIRO_TOKEN_LLM] != null, "falta primeiro_token_llm");
  assert.ok(marcos[Marco.PRIMEIRA_FRASE] != null, "falta primeira_frase");
  assert.ok(marcos[Marco.FIM_DA_RESPOSTA] != null, "falta fim_da_resposta");
  assert.ok(crono.marcos.get(Marco.PRIMEIRO_TOKEN_LLM) < crono.marcos.get(Marco.PRIMEIRA_FRASE));
  assert.ok(crono.marcos.get(Marco.PRIMEIRA_FRASE) <= crono.marcos.get(Marco.FIM_DA_RESPOSTA));
  const resumo = crono.resumo();
  assert.equal(typeof resumo.ttft_ms, "number");
  assert.equal(typeof resumo.primeira_frase_ms, "number");
  // Sem voz nao ha audio, e o TTFA do artigo fica nulo.
  assert.equal(resumo.ttfa_artigo_ms, null);
});

test("abortar depois da primeira frase: nenhuma parcial depois, fim interrompido", async () => {
  const { msgs, enviar } = coletor();
  const controle = new AbortController();
  // Fluxo que NAO olha o sinal: o turno tem que parar de ler sozinho.
  async function* lento() {
    yield "Primeira frase do turno. ";
    for (let i = 0; i < 50; i++) {
      await new Promise((ok) => setTimeout(ok, 10));
      yield `Frase numero ${i} do fluxo. `;
    }
  }
  const enviarEAbortar = (m) => {
    enviar(m);
    if (m.tipo === "parcial" && m.seq === 1) controle.abort();
  };
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: lento() }),
    idTurno: ID, enviar: enviarEAbortar, crono: cronoNovo(), sinal: controle.signal,
  });
  assert.deepEqual(tipos(msgs), ["parcial", "resposta", "fim"]);
  assert.equal(msgs[1].texto, "Primeira frase do turno.");
  assert.equal(msgs[2].interrompido, true);
  assert.equal(r.interrompido, true);
  assert.equal(r.erro, null);
  assert.equal(r.texto, "Primeira frase do turno.");
});

test("abortar com o fluxo parado num await: o turno termina na hora, sem esperar o pedaco", async () => {
  const { msgs, enviar } = coletor();
  const controle = new AbortController();
  // Modelo pensando: o proximo pedaco demora 1,5 s e o fluxo nao olha o sinal.
  async function* parado() {
    yield "Primeira frase do turno. ";
    await new Promise((ok) => setTimeout(ok, 1500));
    yield "Segunda frase que nao pode sair. ";
  }
  const t0 = performance.now();
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: parado() }),
    idTurno: ID, enviar: (m) => { enviar(m); if (m.tipo === "parcial") setTimeout(() => controle.abort(), 20); },
    crono: cronoNovo(), sinal: controle.signal,
  });
  const ms = performance.now() - t0;
  assert.deepEqual(tipos(msgs), ["parcial", "resposta", "fim"]);
  assert.equal(r.interrompido, true);
  assert.ok(ms < 500, `levou ${Math.round(ms)} ms`);
});

test("sinal ja abortado antes de comecar: so resposta vazia e fim interrompido", async () => {
  const { msgs, enviar } = coletor();
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: pedacos("Nunca deveria sair isto aqui.") }),
    idTurno: ID, enviar, crono: cronoNovo(), sinal: AbortSignal.abort(),
  });
  assert.deepEqual(tipos(msgs), ["resposta", "fim"]);
  assert.equal(msgs[0].texto, "");
  assert.equal(r.interrompido, true);
});

test("sinal ja abortado: o alerta nao sai", async () => {
  const { msgs, enviar } = coletor();
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Pare o carro em local seguro agora.", alerta: "Atencao: luz vermelha." }),
    idTurno: ID, enviar, crono: cronoNovo(), sinal: AbortSignal.abort(),
  });
  assert.deepEqual(tipos(msgs), ["resposta", "fim"]);
});

test("fluxo que lanca depois da primeira frase: parcial 1, erro com id_turno, sem resposta nem fim", async () => {
  const { msgs, enviar } = coletor();
  async function* quebra() {
    yield "Primeira frase que sai inteira. ";
    await new Promise((ok) => setTimeout(ok, 5));
    yield "Segunda que nao term";
    throw new Error("llm caiu no meio");
  }
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: quebra() }),
    idTurno: ID, enviar, crono: cronoNovo(),
  });
  assert.deepEqual(tipos(msgs), ["parcial", "erro"]);
  assert.equal(msgs[0].seq, 1);
  assert.deepEqual(msgs[1], { tipo: "erro", id_turno: ID, erro: "llm caiu no meio", fala: TEXTO_DE_ERRO, texto_falado: "Não consegui responder agora. Pode repetir a pergunta?" });
  assert.equal(r.texto, "Primeira frase que sai inteira.");
  assert.equal(r.interrompido, false);
  assert.equal(r.erro?.message, "llm caiu no meio");
});

test("abortar enquanto o fluxo lanca AbortError conta como interrupcao, nao erro", async () => {
  const { msgs, enviar } = coletor();
  const controle = new AbortController();
  // Como o fetch do llm: o sinal faz o fluxo lancar.
  async function* comSinal(sinal) {
    yield "Primeira frase do turno. ";
    await new Promise((_, falha) => sinal.addEventListener("abort", () => falha(new DOMException("abortado", "AbortError"))));
  }
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: comSinal(controle.signal) }),
    idTurno: ID, enviar: (m) => { enviar(m); if (m.tipo === "parcial") setTimeout(() => controle.abort(), 5); },
    crono: cronoNovo(), sinal: controle.signal,
  });
  assert.deepEqual(tipos(msgs), ["parcial", "resposta", "fim"]);
  assert.equal(msgs[2].interrompido, true);
  assert.equal(r.erro, null);
});

test("fluxo so com espacos, pelo dialogo: TEXTO_SEM_RESPOSTA como parcial e em resposta", async () => {
  const roteador = {
    estrategia: "x", dominios: ["manual"], obter: () => undefined,
    rotear: async () => resultadoDe({ texto: "", fluxo: pedacos("  ", "\n", " ") }),
  };
  const dialogo = criarDialogo({ roteador, memoria: criarMemoriaDeSessao() });
  const saida = await dialogo.responder("s1", "onde fica o estepe", {});
  const { msgs, enviar } = coletor();
  const r = await conduzirTurno({ resultado: saida.resultado, idTurno: ID, enviar, crono: cronoNovo() });
  // O pedido para repetir tem duas frases, e sai como as parcial dele.
  const esperadas = frasesDoTexto(TEXTO_SEM_RESPOSTA);
  assert.equal(esperadas.join(" "), TEXTO_SEM_RESPOSTA);
  assert.deepEqual(msgs.filter((m) => m.tipo === "parcial").map((m) => m.texto), esperadas);
  const resposta = msgs.find((m) => m.tipo === "resposta");
  assert.equal(resposta.texto, TEXTO_SEM_RESPOSTA);
  // A fonte muda no fim do fluxo; a mensagem resposta sai depois dele.
  assert.equal(resposta.fonte, "sem resposta");
  assert.equal(msgs.at(-1).tipo, "fim");
  assert.equal(r.texto, TEXTO_SEM_RESPOSTA);
});

test("fluxo vazio, pelo dialogo: TEXTO_SEM_RESPOSTA tambem", async () => {
  const roteador = {
    estrategia: "x", dominios: ["manual"], obter: () => undefined,
    rotear: async () => resultadoDe({ texto: "", fluxo: pedacos() }),
  };
  const dialogo = criarDialogo({ roteador, memoria: criarMemoriaDeSessao() });
  const saida = await dialogo.responder("s1", "onde fica o estepe", {});
  const { msgs, enviar } = coletor();
  await conduzirTurno({ resultado: saida.resultado, idTurno: ID, enviar, crono: cronoNovo() });
  assert.equal(msgs.filter((m) => m.tipo === "parcial").map((m) => m.texto).join(" "), TEXTO_SEM_RESPOSTA);
  assert.equal(msgs.find((m) => m.tipo === "resposta").texto, TEXTO_SEM_RESPOSTA);
});

// Voz falsa no formato da porta da Task 4: gerador de Buffer por frase.
function vozFalsa({ falharNa = null } = {}) {
  let n = 0;
  return {
    nome: "falsa",
    formato: { codificacao: "pcm_s16le", taxa: 16000, canais: 1 },
    async *sintetizar(frase) {
      n += 1;
      if (n === falharNa) throw new Error("voz caiu");
      yield Buffer.from(`pcm:${frase.slice(0, 5)}`);
    },
  };
}

test("com voz: audio n sai depois da parcial n, em ordem, e marca primeiro_audio_enviado", async () => {
  const { msgs, enviar } = coletor();
  const crono = cronoNovo();
  await conduzirTurno({
    resultado: resultadoDe({ texto: "O estepe fica no porta-malas. Use o macaco que vem junto." }),
    idTurno: ID, enviar, crono, voz: vozFalsa(),
  });
  const audios = msgs.filter((m) => m.tipo === "audio");
  assert.deepEqual(audios.map((m) => m.seq), [1, 2]);
  for (const a of audios) {
    const iParcial = msgs.findIndex((m) => m.tipo === "parcial" && m.seq === a.seq);
    assert.ok(iParcial >= 0 && iParcial < msgs.indexOf(a), `audio ${a.seq} antes da parcial`);
    assert.equal(a.id_turno, ID);
    assert.deepEqual(a.formato, { codificacao: "pcm_s16le", taxa: 16000, canais: 1 });
  }
  assert.equal(Buffer.from(audios[0].dados, "base64").toString(), "pcm:O est");
  assert.equal(typeof crono.resumo().ttfa_artigo_ms, "number");
});

// A ordem exata entre parcial e audio nao e contrato (a parcial seguinte pode
// sair antes do audio da anterior); o contrato e: audio n depois da parcial n,
// audios em ordem de seq, e resposta e fim depois de todos eles.
function conferirOrdem(msgs) {
  const audios = msgs.filter((m) => m.tipo === "audio");
  for (const a of audios) {
    const iParcial = msgs.findIndex((m) => m.tipo === "parcial" && m.seq === a.seq);
    assert.ok(iParcial >= 0 && iParcial < msgs.indexOf(a), `audio ${a.seq} antes da parcial`);
  }
  const seqs = audios.map((m) => m.seq);
  assert.deepEqual(seqs, [...seqs].sort((x, y) => x - y), "audios fora de ordem");
  assert.deepEqual(tipos(msgs).slice(-2), ["resposta", "fim"]);
}

const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Voz lenta: cada frase demora `ms[i]`; guarda o sinal que recebeu e se a
// sintese chegou ao fim. `olhaSinal` false imita uma voz que nao cancela.
function vozLenta(ms, { olhaSinal = true } = {}) {
  const chamadas = [];
  return {
    chamadas,
    nome: "lenta",
    formato: { codificacao: "pcm_s16le", taxa: 16000, canais: 1 },
    async *sintetizar(frase, { sinal } = {}) {
      const c = { frase, sinal, terminou: false };
      chamadas.push(c);
      const espera = ms[chamadas.length - 1] ?? ms.at(-1);
      await new Promise((ok, falha) => {
        const t = setTimeout(ok, espera);
        if (olhaSinal) sinal?.addEventListener("abort", () => { clearTimeout(t); falha(new DOMException("abortado", "AbortError")); });
      });
      c.terminou = true;
      yield Buffer.from(`pcm:${frase.slice(0, 5)}`);
    },
  };
}

test("voz que falha na segunda frase: parcial segue ate o fim, nenhum audio depois, fim normal", async () => {
  // A Task 3 exigia a ordem exata [parcial, audio, parcial, parcial, ...],
  // que so vale com sintese sequencial; com a fila, a parcial 2 pode sair antes
  // do audio 1. O que importa continua conferido: so o audio 1 sai, as tres
  // parcial saem, resposta e fim no fim, a falha vai para o log.
  const { msgs, enviar } = coletor();
  const logs = [];
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "Primeira frase bem longa. Segunda frase bem longa. Terceira frase bem longa." }),
    idTurno: ID, enviar, crono: cronoNovo(), voz: vozFalsa({ falharNa: 2 }), log: (l) => logs.push(l),
  });
  assert.deepEqual(msgs.filter((m) => m.tipo === "parcial").map((m) => m.seq), [1, 2, 3]);
  assert.deepEqual(msgs.filter((m) => m.tipo === "audio").map((m) => m.seq), [1]);
  conferirOrdem(msgs);
  assert.equal(msgs.at(-1).interrompido, false);
  assert.equal(r.erro, null);
  assert.equal(logs.length, 1);
  assert.match(logs[0], /frase 2/);
});

test("a parcial seguinte nao espera a sintese da frase anterior", async () => {
  const { msgs, enviar } = coletor();
  const voz = vozLenta([80, 10, 10]);
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Primeira frase do texto. Segunda frase do texto. Terceira frase do texto." }),
    idTurno: ID, enviar, crono: cronoNovo(), voz,
  });
  // Sintese sequencial no meio da leitura atrasaria a parcial 2 em 80 ms, para
  // depois do audio 1. Com a fila, as tres parcial saem antes de qualquer audio.
  assert.deepEqual(tipos(msgs), ["parcial", "parcial", "parcial", "audio", "audio", "audio", "resposta", "fim"]);
  conferirOrdem(msgs);
});

test("audio sai em ordem de seq mesmo quando a frase 2 sintetiza antes da 1", async () => {
  const { msgs, enviar } = coletor();
  const voz = vozLenta([60, 5]);
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Primeira frase do texto. Segunda frase do texto." }),
    idTurno: ID, enviar, crono: cronoNovo(), voz,
  });
  assert.deepEqual(msgs.filter((m) => m.tipo === "audio").map((m) => m.seq), [1, 2]);
  assert.equal(Buffer.from(msgs.find((m) => m.tipo === "audio" && m.seq === 2).dados, "base64").toString(), "pcm:Segun");
  conferirOrdem(msgs);
});

test("resposta e fim esperam a fila de audio do turno esvaziar", async () => {
  const { msgs, enviar } = coletor();
  const crono = cronoNovo();
  await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: pedacos("Primeira frase do fluxo. ", "Segunda frase do fluxo.") }),
    idTurno: ID, enviar, crono, voz: vozLenta([40, 40]),
  });
  assert.deepEqual(msgs.filter((m) => m.tipo === "audio").map((m) => m.seq), [1, 2]);
  conferirOrdem(msgs);
  assert.equal(typeof msgs.at(-1).telemetria.ttfa_artigo_ms, "number");
});

test("abortar com sintese pendente: cancela a sintese, nenhum audio depois, fim na hora", async () => {
  const { msgs, enviar } = coletor();
  const controle = new AbortController();
  // Voz que nao olha o sinal: o turno nao pode ficar esperando por ela.
  const voz = vozLenta([1000], { olhaSinal: false });
  const t0 = performance.now();
  const r = await conduzirTurno({
    resultado: resultadoDe({ texto: "Primeira frase do texto. Segunda frase do texto." }),
    idTurno: ID,
    enviar: (m) => { enviar(m); if (m.tipo === "parcial" && m.seq === 2) setTimeout(() => controle.abort(), 20); },
    crono: cronoNovo(), sinal: controle.signal, voz,
  });
  const ms = performance.now() - t0;
  assert.ok(ms < 500, `levou ${Math.round(ms)} ms`);
  assert.equal(r.interrompido, true);
  assert.deepEqual(tipos(msgs), ["parcial", "parcial", "resposta", "fim"]);
  assert.equal(msgs.at(-1).interrompido, true);
  // A sintese recebeu um sinal, e ele foi abortado com o turno.
  assert.ok(voz.chamadas.length >= 1);
  for (const c of voz.chamadas) assert.equal(c.sinal?.aborted, true);
  // Mesmo terminando depois, a voz lenta nao manda audio depois do fim.
  await esperar(1100);
  assert.deepEqual(tipos(msgs), ["parcial", "parcial", "resposta", "fim"]);
});

test("voz que falha cancela as sinteses que ja tinham comecado depois dela", async () => {
  const { msgs, enviar } = coletor();
  let n = 0;
  const sinais = [];
  const voz = {
    nome: "x", formato: { codificacao: "pcm_s16le", taxa: 16000, canais: 1 },
    async *sintetizar(frase, { sinal } = {}) {
      n += 1;
      sinais.push(sinal);
      if (n === 1) { await esperar(30); throw new Error("voz caiu"); }
      await new Promise((ok, falha) => {
        const t = setTimeout(ok, 1000);
        sinal?.addEventListener("abort", () => { clearTimeout(t); falha(new DOMException("abortado", "AbortError")); });
      });
      yield Buffer.from("nunca");
    },
  };
  const t0 = performance.now();
  await conduzirTurno({
    resultado: resultadoDe({ texto: "Primeira frase do texto. Segunda frase do texto." }),
    idTurno: ID, enviar, crono: cronoNovo(), voz, log: () => {},
  });
  assert.ok(performance.now() - t0 < 500, "esperou a sintese que devia ter sido cancelada");
  assert.equal(msgs.filter((m) => m.tipo === "audio").length, 0);
  assert.equal(sinais.at(-1)?.aborted, true);
  conferirOrdem(msgs);
});

test("fluxo que quebra com voz: erro e a ultima mensagem, nenhum audio depois dele", async () => {
  const { msgs, enviar } = coletor();
  async function* quebra() {
    yield "Primeira frase que sai inteira. ";
    await esperar(5);
    throw new Error("llm caiu no meio");
  }
  await conduzirTurno({
    resultado: resultadoDe({ texto: "", fluxo: quebra() }),
    idTurno: ID, enviar, crono: cronoNovo(), voz: vozLenta([60]),
  });
  await esperar(100);
  assert.equal(msgs.at(-1).tipo, "erro");
  assert.equal(msgs.filter((m) => m.tipo === "erro").length, 1);
});

// Plano de latencia com voz (29/10): a primeira frase longa parte na virgula,
// no texto pronto e no fluxo, e a resposta continua sendo as parciais unidas.
const LONGA =
  "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar, " +
  "ou que o sistema que vigia a calibragem está com defeito. Pare em um lugar seguro.";

test("primeira frase longa sai partida na virgula, no texto e no fluxo", async () => {
  for (const resposta of [{ texto: LONGA }, { texto: "", fluxo: pedacos(...LONGA.match(/.{1,7}/gs)) }]) {
    const { msgs, enviar } = coletor();
    await conduzirTurno({ resultado: resultadoDe(resposta), idTurno: ID, enviar, crono: cronoNovo() });
    const parciais = msgs.filter((m) => m.tipo === "parcial").map((m) => m.texto);
    assert.equal(parciais[0], "A luz amarela que acendeu pode indicar que um ou mais pneus estão com pouco ar,");
    assert.equal(msgs.find((m) => m.tipo === "resposta").texto, LONGA);
    assert.equal(parciais.join(" "), LONGA);
  }
});
