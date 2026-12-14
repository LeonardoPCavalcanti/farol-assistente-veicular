// Um turno no protocolo v1 do WebSocket (tabela no README). Recebe o resultado
// do dialogo e manda, nesta ordem: alerta, uma parcial por frase (com o audio
// de cada frase depois da parcial dela, se houver voz), resposta com o texto
// completo e fim. Toda mensagem leva id_turno, porque os turnos de uma conexao
// rodam em paralelo e o aplicativo precisa saber a qual pergunta cada uma
// pertence.
//
// Fica fora de servidor.js para ser testado sem socket: `enviar` recebe o
// objeto da mensagem, e quem chama decide como serializar.

import { emFrases, frasesDoTexto } from "./frases.js";

// Primeira frase partida numa virgula ate 90 caracteres: medido em 29/10, o
// Piper levava ~480 ms para a primeira frase de 155 caracteres e ~100 ms para
// uma de 38, e o motorista espera essa sintese inteira antes do primeiro som.
const CORTE_DAS_FRASES = { primeira: 90 };
import { Marco } from "../telemetria/cronometro.js";
import { TEXTO_DE_ERRO } from "./dialogo.js";
import { campoFalado, textoFalado } from "./pronuncia.js";

const PAROU = Symbol("parou");

/**
 * Mensagem `erro` do protocolo. Toda uma leva `fala`, a frase que o aplicativo
 * diz ao motorista: um erro antes da primeira parcial o deixaria em silencio.
 * Sem idTurno (json invalido, pergunta recusada), sai sem o campo.
 * @param {string} erro
 * @param {string|null} [idTurno]
 */
export function mensagemDeErro(erro, idTurno = null) {
  // Aqui `texto_falado` e a versao de `fala` para a voz (pronuncia.js).
  return { tipo: "erro", ...(idTurno ? { id_turno: idTurno } : {}), erro, fala: TEXTO_DE_ERRO, ...campoFalado(TEXTO_DE_ERRO) };
}

// Promessa que resolve no aborto. Corre contra a espera do proximo pedaco, para
// o turno parar na hora mesmo que o fluxo nao olhe o sinal (o fetch do LLM
// olha; um dominio futuro pode nao olhar).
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
 * Fila de audio de um turno. Cada frase comeca a sintetizar assim que a
 * parcial dela sai (a voz serializa por dentro, se precisar), e o envio segue
 * a ordem das frases: o audio n so sai depois do n-1. A sintese nunca segura a
 * leitura do texto, porque o TTFA conta do comando ao primeiro audio e a
 * parcial seguinte nao deve esperar a voz.
 *
 * Falha numa frase: loga uma vez, para de mandar audio no turno e cancela as
 * sinteses que ja tinham comecado depois dela. Aborto do turno ou `encerrar`:
 * nenhum audio sai mais, mesmo de uma voz que nao olhe o sinal.
 */
function criarFilaDeAudio({ voz, sinal, idTurno, enviar, crono, log }) {
  // Sinal proprio, abortado com o turno ou com a falha da voz.
  const controle = new AbortController();
  const sinalDaVoz = sinal ? AbortSignal.any([sinal, controle.signal]) : controle.signal;
  let viva = true;
  let encerrada = false;
  let cadeia = Promise.resolve();
  const parada = () => !viva || encerrada || sinal?.aborted;

  // Nunca rejeita: o resultado e lido em ordem pela cadeia, e uma rejeicao
  // sem dono antes disso derrubaria o processo.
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
 *
 * Interrupcao (sinal abortado): para de ler o fluxo, cancela a sintese
 * pendente, nao manda mais parcial nem audio, manda `resposta` com o que saiu
 * e `fim` com interrompido true. Erro no fluxo: as parcial ja enviadas ficam,
 * sai `erro` com id_turno e nada mais. Voz que falha numa frase: loga, para de
 * mandar audio no turno e segue em texto. A `fonte` e lida so depois do fluxo,
 * porque o dialogo a troca no fim de um fluxo vazio.
 *
 * @param {Object} p
 * @param {{ dominio: string|null, resposta: import("../dominios/base.js").Resposta }} p.resultado
 * @param {string} p.idTurno
 * @param {string|null} [p.idSessao]  vai na mensagem `resposta`
 * @param {string|null} [p.rotulo]  nome legivel do dominio, vai na `resposta`
 * @param {(msg: Object) => void} p.enviar
 * @param {import("../telemetria/cronometro.js").Cronometro} p.crono
 * @param {AbortSignal|null} [p.sinal]
 * @param {Object|null} [p.voz]  { formato, sintetizar(frase, { sinal }) }, ou null
 * @param {(msg: string) => void} [p.log]
 * @returns {Promise<{ texto: string, interrompido: boolean, erro: Error|null }>}
 *   `texto` sao as frases enviadas unidas por um espaco.
 */
export async function conduzirTurno({
  resultado, idTurno, idSessao = null, rotulo = null, enviar, crono, sinal = null, voz = null, log = console.error,
}) {
  const r = resultado.resposta;
  const frases = [];
  const textoAteAqui = () => frases.join(" ");

  // Turno ja interrompido so manda resposta e fim: um alerta aqui soaria
  // depois de o motorista ter cortado a resposta.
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
      // Se o aborto ganhar a corrida, este next ainda pode rejeitar depois
      // (AbortError do fetch); sem o catch seria rejeicao nao tratada.
      proximo.catch(() => {});
      const passo = await Promise.race([proximo, aborto.promessa]);
      if (passo === PAROU) { interrompido = true; break; }
      if (passo.done) break;

      frases.push(passo.value);
      const seq = frases.length;
      enviar({ tipo: "parcial", id_turno: idTurno, seq, texto: passo.value, ...campoFalado(passo.value) });
      crono.marcar(Marco.PRIMEIRA_FRASE);
      // Nao espera: a sintese corre ao lado e a proxima frase sai assim que
      // existir. Esperar aqui atrasava cada parcial pelo tempo de sintese da
      // anterior.
      // A voz do servidor le o mesmo texto_falado que o aparelho leria.
      audio?.falar(textoFalado(passo.value), seq);
    }
    // `resposta` e `fim` sao as ultimas mensagens do turno, entao esperam o
    // audio das frases que ja sairam. Interromper durante essa espera conta
    // como interrupcao: o audio pendente e descartado.
    if (!interrompido && audio) {
      if ((await Promise.race([audio.esvaziar(), aborto.promessa])) === PAROU) interrompido = true;
    }
  } catch (e) {
    // O fetch abortado lanca AbortError: e a interrupcao, nao uma falha.
    if (sinal?.aborted) {
      interrompido = true;
    } else {
      // O erro sai na hora, sem esperar a sintese, e e a ultima mensagem: o
      // audio que ainda nao tinha saido e descartado.
      audio?.encerrar();
      enviar(mensagemDeErro(e?.message ?? String(e), idTurno));
      return { texto: textoAteAqui(), interrompido: false, erro: e instanceof Error ? e : new Error(String(e)) };
    }
  } finally {
    aborto.soltar();
  }
  audio?.encerrar();
  // Fecha a cadeia de geradores ate o fluxo do dominio. Nao espera: um gerador
  // parado num await so atende o return depois que esse await resolver.
  if (interrompido) it.return?.().catch?.(() => {});

  const texto = textoAteAqui();
  crono.marcar(Marco.DOMINIO_RESPONDEU);
  // Recusa nao mostra de onde veio: o rotulo ao lado de "recusa" diria que o
  // manual respondeu. A do roteador ja chega sem dominio, e a do LLM chega
  // com o dominio que tentou (fica no banco, que separa as duas).
  enviar({
    // `texto_falado` aqui e para a tela: o aplicativo mostra a versao com
    // acento ("Não encontrei") e o banco continua gravando `texto`.
    tipo: "resposta", id_turno: idTurno, texto, ...campoFalado(texto), fonte: r.fonte,
    dominio: resultado.dominio, rotulo: r.fonte === "recusa" ? null : rotulo, confianca: r.confianca, id_sessao: idSessao,
  });
  crono.marcar(Marco.FIM_DA_RESPOSTA);
  enviar({ tipo: "fim", id_turno: idTurno, interrompido, telemetria: crono.resumo() });
  return { texto, interrompido, erro: null };
}
