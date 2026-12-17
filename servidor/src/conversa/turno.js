// Um turno no protocolo v1 do WebSocket (README). Manda, nesta ordem: alerta,
// uma parcial por frase (com o audio de cada frase, se houver voz), resposta
// com o texto completo e fim. Toda mensagem leva id_turno, porque os turnos
// de uma conexao podem correr em paralelo.

import { emFrases, frasesDoTexto } from "./frases.js";

// A primeira frase e cortada numa virgula ate 90 caracteres: o celular so
// comeca a falar quando a sintese dela termina, e frase curta sintetiza rapido.
const CORTE_DAS_FRASES = { primeira: 90 };
import { Marco } from "../telemetria/cronometro.js";
import { TEXTO_DE_ERRO } from "./dialogo.js";
import { campoFalado, textoFalado } from "./pronuncia.js";

const PAROU = Symbol("parou");

/**
 * Mensagem `erro` do protocolo, sempre com `fala`, a frase que o celular diz.
 * Sem idTurno (JSON invalido, pergunta recusada), sai sem o campo.
 * @param {string} erro
 * @param {string|null} [idTurno]
 */
export function mensagemDeErro(erro, idTurno = null) {
  return { tipo: "erro", ...(idTurno ? { id_turno: idTurno } : {}), erro, fala: TEXTO_DE_ERRO, ...campoFalado(TEXTO_DE_ERRO) };
}

// Resolve no aborto, para o turno parar na hora mesmo que o fluxo nao olhe
// o sinal.
function quandoAbortar(sinal) {
  if (!sinal) return { promessa: new Promise(() => {}), soltar() {} };
  if (sinal.aborted) return { promessa: Promise.resolve(PAROU), soltar() {} };
  let soltar = () => {};
  const promessa = new Promise((ok) => {
    const aoAbortar = () => ok(PAROU);
    sinal.addEventListener("abort", aoAbortar, { once: true });
    soltar = () => sinal.removeEventListener("abort", aoAbortar);
  });
  return { promessa, soltar };
}

async function* marcandoPrimeiroToken(fluxo, crono) {
  for await (const pedaco of fluxo) {
    if (String(pedaco).trim()) crono.marcar(Marco.PRIMEIRO_TOKEN_LLM);
    yield pedaco;
  }
}

async function* emOrdem(lista) {
  yield* lista;
}

/**
 * Fila de audio de um turno. Cada frase comeca a sintetizar quando a parcial
 * dela sai, e o audio e enviado na ordem das frases, sem segurar o texto.
 * Se uma frase falha, para de mandar audio no turno e cancela as seguintes.
 */
function criarFilaDeAudio({ voz, sinal, idTurno, enviar, crono, log }) {
  const controle = new AbortController();
  const sinalDaVoz = sinal ? AbortSignal.any([sinal, controle.signal]) : controle.signal;
  let viva = true;
  let encerrada = false;
  let cadeia = Promise.resolve();
  const parada = () => !viva || encerrada || sinal?.aborted;

  // Nunca rejeita: uma rejeicao sem dono derrubaria o processo.
  function sintetizar(frase) {
    return (async () => {
      const partes = [];
      for await (const b of voz.sintetizar(frase, { sinal: sinalDaVoz })) partes.push(Buffer.from(b));
      return { pcm: Buffer.concat(partes) };
    })().catch((erro) => ({ erro }));
  }

  return {
    falar(frase, seq) {
      if (parada()) return;
      const pronta = sintetizar(frase);
      cadeia = cadeia.then(async () => {
        const r = await pronta;
        if (parada()) return;
        if (r.erro) {
          viva = false;
          controle.abort();
          log(`voz: falhou na frase ${seq} do turno ${idTurno} (${r.erro?.message ?? r.erro}); o turno segue so em texto`);
          return;
        }
        enviar({
          tipo: "audio", id_turno: idTurno, seq, formato: voz.formato,
          dados: r.pcm.toString("base64"),
        });
        crono.marcar(Marco.PRIMEIRO_AUDIO_ENVIADO);
      });
    },
    esvaziar: () => cadeia,
    encerrar() {
      encerrada = true;
      controle.abort();
    },
  };
}

/**
 * Conduz um turno ja respondido pelo dialogo ate o `fim` (ou o `erro`).
 * Interrompido: para de ler, descarta o audio pendente e manda `resposta` com
 * o que saiu e `fim` com interrompido true. Erro no fluxo: manda `erro`.
 * A `fonte` e lida so depois do fluxo, porque o dialogo pode troca-la no fim.
 *
 * @param {Object} p
 * @param {{ dominio: string|null, resposta: import("../dominios/base.js").Resposta }} p.resultado
 * @param {string} p.idTurno
 * @param {string|null} [p.idSessao]
 * @param {string|null} [p.rotulo]  nome legivel do dominio
 * @param {(msg: Object) => void} p.enviar
 * @param {import("../telemetria/cronometro.js").Cronometro} p.crono
 * @param {AbortSignal|null} [p.sinal]
 * @param {Object|null} [p.voz]  { formato, sintetizar(frase, { sinal }) }, ou null
 * @param {(msg: string) => void} [p.log]
 * @returns {Promise<{ texto: string, interrompido: boolean, erro: Error|null }>}
 */
export async function conduzirTurno({
  resultado, idTurno, idSessao = null, rotulo = null, enviar, crono, sinal = null, voz = null, log = console.error,
}) {
  const r = resultado.resposta;
  const frases = [];
  const textoAteAqui = () => frases.join(" ");

  // Turno ja interrompido nao manda alerta.
  if (r.alerta && !sinal?.aborted) enviar({ tipo: "alerta", id_turno: idTurno, texto: r.alerta, ...campoFalado(r.alerta) });

  const fonteDeFrases = r.fluxo
    ? emFrases(marcandoPrimeiroToken(r.fluxo, crono), CORTE_DAS_FRASES)
    : emOrdem(frasesDoTexto(r.texto ?? "", CORTE_DAS_FRASES));
  const it = fonteDeFrases[Symbol.asyncIterator]();
  const aborto = quandoAbortar(sinal);
  const audio = voz ? criarFilaDeAudio({ voz, sinal, idTurno, enviar, crono, log }) : null;
  let interrompido = false;

  try {
    while (true) {
      if (sinal?.aborted) { interrompido = true; break; }
      const proximo = it.next();
      // Evita rejeicao nao tratada se o aborto ganhar a corrida.
      proximo.catch(() => {});
      const passo = await Promise.race([proximo, aborto.promessa]);
      if (passo === PAROU) { interrompido = true; break; }
      if (passo.done) break;

      frases.push(passo.value);
      const seq = frases.length;
      enviar({ tipo: "parcial", id_turno: idTurno, seq, texto: passo.value, ...campoFalado(passo.value) });
      crono.marcar(Marco.PRIMEIRA_FRASE);
      // Nao espera a sintese: a proxima frase sai assim que existir.
      audio?.falar(textoFalado(passo.value), seq);
    }
    // `resposta` e `fim` esperam o audio das frases que ja sairam.
    if (!interrompido && audio) {
      if ((await Promise.race([audio.esvaziar(), aborto.promessa])) === PAROU) interrompido = true;
    }
  } catch (e) {
    // AbortError do fetch e interrupcao, nao falha.
    if (sinal?.aborted) {
      interrompido = true;
    } else {
      // O erro e a ultima mensagem; o audio pendente e descartado.
      audio?.encerrar();
      enviar(mensagemDeErro(e?.message ?? String(e), idTurno));
      return { texto: textoAteAqui(), interrompido: false, erro: e instanceof Error ? e : new Error(String(e)) };
    }
  } finally {
    aborto.soltar();
  }
  audio?.encerrar();
  // Fecha os geradores ate o fluxo do dominio, sem esperar.
  if (interrompido) it.return?.().catch?.(() => {});

  const texto = textoAteAqui();
  crono.marcar(Marco.DOMINIO_RESPONDEU);
  // Recusa vai sem rotulo, para a tela nao dizer que o manual respondeu.
  enviar({
    // `texto_falado` tem os acentos para a tela; o banco grava `texto`.
    tipo: "resposta", id_turno: idTurno, texto, ...campoFalado(texto), fonte: r.fonte,
    dominio: resultado.dominio, rotulo: r.fonte === "recusa" ? null : rotulo, confianca: r.confianca, id_sessao: idSessao,
  });
  crono.marcar(Marco.FIM_DA_RESPOSTA);
  enviar({ tipo: "fim", id_turno: idTurno, interrompido, telemetria: crono.resumo() });
  return { texto, interrompido, erro: null };
}
