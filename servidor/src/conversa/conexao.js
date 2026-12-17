// Uma conexao do WebSocket /ws/dialogo (protocolo v1, no README). Fica fora
// de servidor.js para o teste subir o WebSocket com um dialogo falso.

import { randomUUID } from "node:crypto";
import { Cronometro, Marco } from "../telemetria/cronometro.js";
import { MONITOR_NULO, resumirMensagem } from "../monitor.js";
import { conduzirTurno, mensagemDeErro } from "./turno.js";
import {
  idValido, idDeSessao, origemWs, confiancaAsr, textoCurto, entregarTurno, perguntaValida,
  marcosDoAplicativo, duracaoDeFala,
} from "./entrada.js";

/**
 * @param {Object} p
 * @param {{ responder: Function }} p.dialogo
 * @param {(registro: Object) => any} p.aoTerminarTurno  depois do `fim` ou do `erro`
 * @param {(idSessao: string) => any} p.aoEncerrarSessao  quando a conexao fecha
 * @param {(idSessao: string, idTurno: string, marcos: Object) => any} [p.aoTelemetria]
 * @param {Object|null} [p.voz]  porta de voz; so usada na pergunta com `voz: true`
 * @param {(dominio: string) => string|null} [p.rotular]  nome legivel do dominio para a `resposta`
 * @param {() => string} [p.gerarId]
 * @param {(msg: string) => void} [p.log]
 * @param {Object} [p.monitor]  src/monitor.js; recebe cada quadro nos dois sentidos
 * @returns {(ws: import("ws").WebSocket, req?: import("http").IncomingMessage) => void} ouvinte de "connection"
 */
export function criarServidorDeDialogo({
  dialogo, aoTerminarTurno, aoEncerrarSessao, aoTelemetria = () => {},
  voz = null, rotular = () => null, gerarId = randomUUID, log = console.error, monitor = MONITOR_NULO,
}) {
  // So para o monitor separar as conexoes; nao gasta ids de turno.
  let conexoes = 0;
  const entregarTelemetria = function aoTelemetriaDoAplicativo({ idSessao, idTurno, marcos }) {
    return aoTelemetria(idSessao, idTurno, marcos);
  };

  return function aoConectar(ws, req) {
    const conexao = `c${++conexoes}`;
    monitor.publicar({ tipo: "conexao", conexao, aberta: true, endereco: req?.socket?.remoteAddress ?? null });
    ws.on("close", () => monitor.publicar({ tipo: "conexao", conexao, aberta: false }));
    // A sessao vem no id_sessao de cada pergunta, porque o celular reconecta.
    // Sem id valido, usa um id desta conexao.
    let idDaConexao = null;
    const sessoesUsadas = new Set();
    // Turnos em andamento desta conexao: id_turno -> { controle, telemetria }.
    const emAndamento = new Map();

    // Se a conexao cai no meio do turno, aborta o LLM e a sintese; o turno
    // e gravado como interrompido.
    ws.on("close", () => {
      for (const turno of emAndamento.values()) turno.controle.abort();
      for (const id of sessoesUsadas) entregarTurno(aoEncerrarSessao, id, log);
    });
    // Sem este ouvinte, um quadro invalido derruba o processo inteiro.
    ws.on("error", (e) => log(`websocket: erro na conexao: ${e?.message ?? e}`));

    const enviar = (m) => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(JSON.stringify(m));
      monitor.publicar({ tipo: "quadro", conexao, sentido: "saida", mensagem: resumirMensagem(m) });
    };

    // Turnos da mesma conexao podem correr em paralelo; o id_turno separa as
    // mensagens de cada um.
    ws.on("message", async (bruto) => {
      let msg;
      try { msg = JSON.parse(bruto.toString()); }
      catch {
        monitor.publicar({ tipo: "quadro", conexao, sentido: "entrada", invalido: true, bruto: bruto.toString().slice(0, 200) });
        return enviar(mensagemDeErro("json invalido"));
      }
      monitor.publicar({ tipo: "quadro", conexao, sentido: "entrada", mensagem: resumirMensagem(msg) });

      if (msg?.tipo === "interromper") {
        // Turno desconhecido ou ja terminado: ignora.
        if (idValido(msg.id_turno)) emAndamento.get(msg.id_turno)?.controle.abort();
        return;
      }
      if (msg?.tipo === "telemetria") return receberTelemetria(msg);
      if (msg?.tipo !== "pergunta") return;

      const idDoApp = idValido(msg.id_turno) ? msg.id_turno : null;
      // Id de turno repetido: recusa sem id_turno, para o celular nao tomar o
      // erro como fim do turno que ja esta em andamento.
      if (idDoApp && emAndamento.has(idDoApp)) {
        return enviar(mensagemDeErro(`id_turno repetido: ja ha um turno em andamento com o id ${idDoApp}`));
      }
      // Pergunta invalida: erro antes do dialogo, e nada e gravado.
      const pergunta = perguntaValida(msg.texto);
      if (pergunta === null) {
        return enviar(mensagemDeErro("falta texto da pergunta (string nao vazia, ate 1000 caracteres)", idDoApp));
      }
      const idTurno = idDoApp ?? gerarId();

      const sessao = idDeSessao(msg.id_sessao);
      if (sessao.gerado) {
        if (!idDaConexao) {
          idDaConexao = sessao.id;
          enviar({ tipo: "sessao", id_sessao: idDaConexao });
        }
        sessao.id = idDaConexao;
      }
      sessoesUsadas.add(sessao.id);

      const turno = { controle: new AbortController(), telemetria: null };
      emAndamento.set(idTurno, turno);
      const sinal = turno.controle.signal;

      // O que ja saiu, para gravar mesmo se o turno quebrar e para a
      // interrupcao nao repetir resposta nem fim.
      const emitidas = [];
      const tiposEnviados = new Set();
      const enviarDoTurno = (m) => {
        if (m.tipo === "parcial") emitidas.push(m.texto);
        tiposEnviados.add(m.tipo);
        enviar(m);
      };

      const crono = new Cronometro(idTurno);
      // inicio_de_fala_ms e fim_de_fala_ms sao duracoes (quanto antes do envio
      // a fala comecou e terminou), para nao misturar o relogio do celular com
      // o do servidor.
      const agora = performance.now();
      const inicio = duracaoDeFala(msg.inicio_de_fala_ms);
      if (inicio !== null) crono.marcar(Marco.INICIO_DE_FALA, agora - inicio);
      const fimDaFala = duracaoDeFala(msg.fim_de_fala_ms);
      if (fimDaFala !== null) crono.marcar(Marco.FIM_DE_FALA, agora - fimDaFala);
      crono.marcar(Marco.COMANDO_RECONHECIDO);

      let saida = null;
      let erro = null;
      let seq = null;
      let interrompido = false;
      try {
        saida = await dialogo.responder(sessao.id, pergunta, { idioma: msg.idioma ?? "pt-BR", sinal });
        seq = saida.seq;
        crono.marcar(Marco.ROTEADOR_DECIDIU);
        const fim = await conduzirTurno({
          resultado: saida.resultado, idTurno, idSessao: sessao.id, enviar: enviarDoTurno, crono, sinal,
          rotulo: saida.resultado.dominio ? rotular(saida.resultado.dominio) ?? null : null,
          voz: msg.voz === true ? voz : null, log,
        });
        interrompido = fim.interrompido;
        if (fim.erro) erro = fim.erro.message;
      } catch (e) {
        seq = saida?.seq ?? e?.seq ?? null; // o dialogo anexa o seq que consumiu
        if (sinal.aborted) {
          // Interrupcao nao e erro: manda `resposta` com o que saiu e `fim`.
          interrompido = true;
          const r = saida?.resultado?.resposta;
          if (!tiposEnviados.has("resposta")) {
            enviarDoTurno({
              tipo: "resposta", id_turno: idTurno, texto: emitidas.join(" "),
              fonte: r?.fonte ?? null, dominio: saida?.resultado?.dominio ?? null,
              rotulo: saida?.resultado?.dominio ? rotular(saida.resultado.dominio) ?? null : null,
              confianca: r?.confianca ?? null, id_sessao: sessao.id,
            });
          }
          crono.marcar(Marco.FIM_DA_RESPOSTA);
          if (!tiposEnviados.has("fim")) {
            enviarDoTurno({ tipo: "fim", id_turno: idTurno, interrompido: true, telemetria: crono.resumo() });
          }
        } else {
          erro = e?.message ?? String(e);
          enviarDoTurno(mensagemDeErro(erro, idTurno));
        }
      } finally {
        emAndamento.delete(idTurno);
      }
      // Grava o texto que saiu de fato, inclusive o parcial.
      if (saida) {
        saida.resultado.resposta.texto = emitidas.join(" ");
        delete saida.resultado.resposta.fluxo;
      }

      // id_bateria e observacao so valem no primeiro turno da sessao.
      entregarTurno(aoTerminarTurno, {
        idSessao: sessao.id, origem: origemWs(msg.origem), seq,
        pergunta, confianca_asr: confiancaAsr(msg.confianca_asr),
        idTurnoApp: idTurno, saida, crono, erro, interrompido,
        idBateria: textoCurto(msg.id_bateria, 100), observacao: textoCurto(msg.observacao, 500),
      }, log);
      // Telemetria que chegou durante o turno entra agora, depois dele.
      if (turno.telemetria) entregarTurno(entregarTelemetria, { ...turno.telemetria, idTurno }, log);
      // O socket fechou durante o turno: o upsert do turno reabriu a sessao,
      // entao encerra de novo.
      if (ws.readyState !== ws.OPEN) entregarTurno(aoEncerrarSessao, sessao.id, log);
    });

    // Telemetria nao tem resposta, nem de erro. Sem id_sessao valido, vale a
    // sessao desta conexao.
    function receberTelemetria(msg) {
      const idTurno = idValido(msg.id_turno) ? msg.id_turno : null;
      const idSessao = idValido(msg.id_sessao) ? msg.id_sessao : idDaConexao;
      const marcos = marcosDoAplicativo(msg.marcos);
      if (!idTurno || !idSessao || !marcos) {
        log("telemetria ignorada: precisa de id_turno, id_sessao e marcos (objeto de ate 20 numeros)");
        return;
      }
      const turno = emAndamento.get(idTurno);
      if (!turno) return entregarTurno(entregarTelemetria, { idSessao, idTurno, marcos }, log);
      // Turno em andamento: junta os marcos, com teto de 20; acima disso ignora.
      const juntos = marcosDoAplicativo({ ...turno.telemetria?.marcos, ...marcos });
      if (!juntos) {
        log(`telemetria ignorada: o turno ${idTurno} passaria de 20 marcos`);
        return;
      }
      turno.telemetria = { idSessao, marcos: juntos };
    }
  };
}
