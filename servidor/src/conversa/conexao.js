// Uma conexao do WebSocket /ws/dialogo, no protocolo v1 (tabelas no README).
// Separado de servidor.js para o teste subir o WebSocket com um dialogo falso,
// sem carregar o manual, o LLM e o banco que servidor.js carrega ao importar.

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
  // Contador proprio, e nao gerarId: o id da conexao so existe para o monitor
  // separar as conexoes, e gastar gerarId nele mudaria os ids de turno.
  let conexoes = 0;
  // Gancho de tres argumentos dentro do entregarTurno, que so passa um; o nome
  // e o que aparece no log quando ele falha.
  const entregarTelemetria = function aoTelemetriaDoAplicativo({ idSessao, idTurno, marcos }) {
    return aoTelemetria(idSessao, idTurno, marcos);
  };

  return function aoConectar(ws, req) {
    const conexao = `c${++conexoes}`;
    monitor.publicar({ tipo: "conexao", conexao, aberta: true, endereco: req?.socket?.remoteAddress ?? null });
    ws.on("close", () => monitor.publicar({ tipo: "conexao", conexao, aberta: false }));
    // A sessao nao e a conexao, porque o aplicativo reconecta sozinho; ela vem
    // no id_sessao de cada pergunta. So o cliente que nao manda id (ou manda um
    // invalido) cai num id desta conexao, criado no primeiro uso e anunciado.
    let idDaConexao = null;
    // Toda sessao tocada por esta conexao, para avisar o gravador ao fechar.
    const sessoesUsadas = new Set();
    // Turnos em voo desta conexao: id_turno -> { controle, telemetria }. Por
    // conexao, entao uma conexao nunca interrompe turno de outra. Sai do mapa
    // no fim do turno, e interromper depois disso nao acha nada.
    const emAndamento = new Map();

    // Conexao que cai com turno em voo: aborta o LLM e a sintese, que nao tem
    // mais para quem falar. O turno termina sozinho e e gravado interrompido,
    // com o texto que tinha saido.
    ws.on("close", () => {
      for (const turno of emAndamento.values()) turno.controle.abort();
      for (const id of sessoesUsadas) entregarTurno(aoEncerrarSessao, id, log);
    });
    // Quadro invalido (texto que nao e UTF-8, opcode desconhecido): o ws fecha
    // a conexao com 1007 ou 1002 e emite "error". Sem este ouvinte o erro sai
    // sem dono e derruba o processo inteiro, com os turnos das outras conexoes
    // e o Piper juntos. O close vem logo depois e aborta os turnos desta.
    ws.on("error", (e) => log(`websocket: erro na conexao: ${e?.message ?? e}`));

    // Socket que fechou no meio do turno: o resto das mensagens nao tem para
    // onde ir, e o turno termina e e gravado assim mesmo.
    const enviar = (m) => {
      if (ws.readyState !== ws.OPEN) return;
      ws.send(JSON.stringify(m));
      monitor.publicar({ tipo: "quadro", conexao, sentido: "saida", mensagem: resumirMensagem(m) });
    };

    // Os turnos de uma conexao rodam em paralelo: uma pergunta nova nao espera a
    // anterior terminar, e as mensagens de dois turnos podem se intercalar; o
    // id_turno em cada uma e o que as separa. Para voz isso nao acontece na
    // pratica, porque o motorista so fala de novo depois de ouvir a resposta.
    // Tambem nada impede um cliente HTTP de usar o id_sessao de um WS vivo;
    // num servidor local isso e aceito.
    ws.on("message", async (bruto) => {
      let msg;
      try { msg = JSON.parse(bruto.toString()); }
      catch {
        monitor.publicar({ tipo: "quadro", conexao, sentido: "entrada", invalido: true, bruto: bruto.toString().slice(0, 200) });
        return enviar(mensagemDeErro("json invalido"));
      }
      monitor.publicar({ tipo: "quadro", conexao, sentido: "entrada", mensagem: resumirMensagem(msg) });

      if (msg?.tipo === "interromper") {
        // Desconhecido ou ja terminado: ignorado sem resposta. O aplicativo
        // manda interromper quando o motorista fala por cima, e o turno pode
        // ter acabado no caminho; um erro ai so seria ruido.
        if (idValido(msg.id_turno)) emAndamento.get(msg.id_turno)?.controle.abort();
        return;
      }
      if (msg?.tipo === "telemetria") return receberTelemetria(msg);
      if (msg?.tipo !== "pergunta") return;

      const idDoApp = idValido(msg.id_turno) ? msg.id_turno : null;
      // Dois turnos vivos com o mesmo id tornariam as mensagens ambiguas e o
      // interromper incerto. O aplicativo gera um UUID por turno, entao isto
      // so acontece com cliente defeituoso; o primeiro turno segue intacto. O
      // erro vai SEM id_turno: com ele, o aplicativo leria um `erro` no meio do
      // turno vivo como o fim daquele turno. Vem antes da checagem do texto
      // para que nem uma pergunta vazia com esse id encerre o turno vivo.
      if (idDoApp && emAndamento.has(idDoApp)) {
        return enviar(mensagemDeErro(`id_turno repetido: ja ha um turno em andamento com o id ${idDoApp}`));
      }
      // Sem texto valido nao ha turno: erro no mesmo formato dos outros, antes
      // do dialogo, e nada vai ao gravador (pergunta e not null no banco).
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

      // `telemetria` guarda os marcos que chegam com o turno em voo, num
      // objeto so (ver receberTelemetria).
      const turno = { controle: new AbortController(), telemetria: null };
      emAndamento.set(idTurno, turno);
      const sinal = turno.controle.signal;

      // O que este turno ja mandou: o texto das parcial, para gravar o que saiu
      // mesmo se o turno quebrar no meio, e os tipos, para a interrupcao nao
      // repetir resposta nem fim.
      const emitidas = [];
      const tiposEnviados = new Set();
      const enviarDoTurno = (m) => {
        if (m.tipo === "parcial") emitidas.push(m.texto);
        tiposEnviados.add(m.tipo);
        enviar(m);
      };

      const crono = new Cronometro(idTurno);
      // inicio_de_fala_ms e uma DURACAO: quantos ms antes de mandar a pergunta
      // o motorista comecou a falar (o aplicativo calcula agora - inicio da
      // fala no relogio monotonico dele). Duracao nao depende de relogio, entao
      // os dois relogios nunca se misturam: o marco e posto na recepcao menos
      // essa duracao, e o asr_ms sai igual a ela mais o parse. fim_de_fala_ms
      // e a mesma coisa para o fim da fala, a origem do ttfa_percebido.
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
          // Interrompido, inclusive antes de o dialogo devolver: nao e erro, e a
          // regra e a de sempre, `resposta` com o que saiu e depois `fim`.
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
      // O banco le `texto`: grava o que saiu de fato, inclusive o parcial de
      // turno interrompido ou que quebrou no meio, e nunca o fluxo pendurado.
      // E o mesmo texto que conduzirTurno devolve (frases unidas por um espaco),
      // contado aqui para valer tambem quando ele lanca.
      if (saida) {
        saida.resultado.resposta.texto = emitidas.join(" ");
        delete saida.resultado.resposta.fluxo;
      }

      // id_bateria e observacao chegam so no primeiro turno; o gravador abre a
      // linha da sessao com eles e ignora nos turnos seguintes. O id_turno vai
      // sempre, mesmo o gerado aqui, porque e por ele que a telemetria acha o
      // turno.
      entregarTurno(aoTerminarTurno, {
        idSessao: sessao.id, origem: origemWs(msg.origem), seq,
        pergunta, confianca_asr: confiancaAsr(msg.confianca_asr),
        idTurnoApp: idTurno, saida, crono, erro, interrompido,
        idBateria: textoCurto(msg.id_bateria, 100), observacao: textoCurto(msg.observacao, 500),
      }, log);
      // Telemetria que chegou com o turno em voo: so agora o turno vai para o
      // banco, e a fila por sessao do servidor garante que ela entra depois.
      if (turno.telemetria) entregarTurno(entregarTelemetria, { ...turno.telemetria, idTurno }, log);
      // Turno em voo quando o socket fechou: o close ja enfileirou o encerrar,
      // e o upsert deste turno, que entra na fila depois dele, zera
      // encerrada_em. Sem este segundo encerrar a sessao ficaria aberta para
      // sempre. Encerrar duas vezes e inofensivo.
      if (ws.readyState !== ws.OPEN) entregarTurno(aoEncerrarSessao, sessao.id, log);
    });

    // Telemetria nao responde nada, nem erro: e de mao unica, chega depois de o
    // aplicativo tocar o audio, e um erro com id_turno de um turno ja
    // terminado confundiria o aplicativo. Invalida so aparece no log. Sem
    // id_sessao valido vale a sessao desta conexao (a do cliente que tambem
    // nao mandou id na pergunta).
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
      // Turno em voo: junta num objeto so, com o mesmo teto de 20 marcos da
      // mensagem. Uma lista cresceria sem fim com um cliente em laco enquanto o
      // LLM gera. Passou do teto: a mensagem nova inteira e ignorada.
      const juntos = marcosDoAplicativo({ ...turno.telemetria?.marcos, ...marcos });
      if (!juntos) {
        log(`telemetria ignorada: o turno ${idTurno} passaria de 20 marcos`);
        return;
      }
      turno.telemetria = { idSessao, marcos: juntos };
    }
  };
}
