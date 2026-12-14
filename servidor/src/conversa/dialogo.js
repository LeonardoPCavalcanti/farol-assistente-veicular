// Dialogo. Liga um turno ao seguinte quando o dominio perguntou de volta.
//
// O dominio de simbolos pede descricao ("como e o desenho?") e devolve uma
// pendencia. A resposta do motorista sozinha ("parece um pneu") nao diz qual
// luz acendeu; juntada com a pergunta original diz. O dialogo faz essa juntada
// e entrega ao dominio que perguntou, uma unica vez. Se a juntada nao resolver,
// a fala segue o roteamento normal, como se nao houvesse pendencia.

import { config } from "../config.js";

// Medido em 22/10: "acendeu uma luz amarela qual a pressao correta do pneu"
// sai como a luz dos pneus com confianca 0,95. Sem este filtro a pergunta nova
// seria tomada pela pendencia. "como" fica de fora porque "como se fosse um
// pneu" e resposta, nao pergunta. "quem" entrou em 14/12: "quem ganhou a copa
// de 2002" depois do pedido de descricao voltava o mesmo pedido.
const PALAVRAS_DE_PERGUNTA = [
  "qual", "quais", "quanto", "quanta", "quantos", "quantas", "onde", "quando",
  "por que", "porque", "posso", "devo", "o que", "quem",
];

// Dominio que responde sem texto deixaria o motorista no silencio, sem saber se
// foi ouvido. O manual devolve o texto do LLM como veio, e um modelo pequeno
// local pode devolver nada. A fala pede para repetir, que e a unica acao que o
// motorista tem dirigindo.
export const TEXTO_SEM_RESPOSTA =
  "Nao consegui montar uma resposta agora. Pode repetir a pergunta?";

// Fala de todo `erro` do protocolo (campo `fala`). Um erro antes da primeira
// parcial deixaria o motorista no mesmo silencio de uma resposta vazia; o
// aplicativo fala esta frase em vez de inventar uma. Frase propria, e nao o
// TEXTO_SEM_RESPOSTA, porque aqui nao houve resposta vazia: houve falha.
export const TEXTO_DE_ERRO = "Nao consegui responder agora. Pode repetir a pergunta?";

// Resposta em fluxo: so se sabe que veio vazia no fim. Por isso o objeto
// devolvido e MUTADO quando o fluxo acaba: a fonte vira "sem resposta" antes de
// o consumidor terminar de iterar, e quem le `fonte` deve fazer isso depois de
// drenar o fluxo (textoCompleto). Um pedaco so com espacos conta como vazio.
function comPedidoParaRepetir(original) {
  const resposta = { ...original };
  resposta.fluxo = (async function* () {
    // Pedacos so de espaco ficam retidos ate aparecer um visivel: se nenhum
    // aparecer, somem, e a fala e so o pedido para repetir.
    let visivel = false, retido = "";
    for await (const pedaco of original.fluxo) {
      if (!visivel && !String(pedaco).trim()) { retido += pedaco; continue; }
      visivel = true;
      yield retido + pedaco;
      retido = "";
    }
    // O dominio tambem pode trocar a fonte no fim (a recusa do LLM no manual),
    // e esta e uma copia: sem isto a troca dele se perdia aqui.
    resposta.fonte = original.fonte;
    if (!visivel) {
      resposta.fonte = "sem resposta";
      yield TEXTO_SEM_RESPOSTA;
    }
  })();
  return resposta;
}

const normalizar = (s) =>
  String(s)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

// Compara palavra inteira depois de tirar acento, caixa e pontuacao: "qualquer"
// nao e "qual", e "por que" com acento conta como "por que".
export function ehPerguntaNova(fala) {
  const f = normalizar(fala);
  return PALAVRAS_DE_PERGUNTA.some((p) => f === p || f.startsWith(p + " "));
}

// Continuacao de procedimento (rodada 3, plano 2026-10-28-instrucao-executavel):
// a regra de instrucao fala no maximo quatro passos e termina com esta oferta.
// Medido: sem continuacao, "como troco um pneu furado" parava na preparacao
// (parar, freio, P, desligar) e a troca da roda nunca era dita.
export const OFERTA_DE_CONTINUAR = /quer que eu continue\s*\?\s*$/i;

// So o sim curto continua. Qualquer outra fala, inclusive pergunta nova, segue
// o roteamento normal e a oferta morre: continuar por engano repetiria um
// procedimento que o motorista ja deixou para tras.
const AFIRMACOES = [
  "sim", "pode", "continua", "continue", "continuar", "quero", "claro", "isso",
  "manda", "segue", "prossiga", "proximo", "vai",
];

export function ehAfirmacao(fala) {
  const f = normalizar(fala);
  return AFIRMACOES.some((p) => f === p || f.startsWith(p + " "));
}

// Muta o fluxo no proprio objeto, como comPedidoParaRepetir muta a fonte: uma
// copia aqui esconderia a fonte trocada de quem le depois de drenar.
function aoTerminarDeFalar(resposta, fn) {
  const original = resposta.fluxo;
  resposta.fluxo = (async function* () {
    let texto = "";
    for await (const pedaco of original) {
      texto += pedaco;
      yield pedaco;
    }
    fn(texto);
  })();
  return resposta;
}

// `corretor` (src/busca/correcaoAsr.js) troca a palavra mal ouvida que nao
// existe em portugues antes de qualquer dominio, na entrada do turno e nao no
// roteador, porque a pendencia e a continuacao vao direto ao dominio.
export function criarDialogo({ roteador, memoria, corretor = null }) {
  return {
    async responder(idSessao, fala, contexto = {}) {
      const seq = memoria.proximoSeq(idSessao);
      try {
        return await responderTurno(idSessao, fala, contexto, seq);
      } catch (e) {
        // O seq ja foi consumido; o turno com erro e gravado com ele, porque
        // e evidencia e seq nao pode ser nulo no banco.
        if (e !== null && typeof e === "object") e.seq = seq;
        throw e;
      }
    },
  };

  async function responderTurno(idSessao, fala, contexto, seq) {
    const ouvida = fala;
    if (corretor) fala = corretor.corrigir(fala).texto;
    let pendencia = memoria.tomar(idSessao);
    if (pendencia && ehPerguntaNova(fala)) pendencia = null;

    let resultado = null;
    let combinada = null;
    let fechou = false;

    // Oferta de continuar: tomada aqui e nunca juntada com a fala, porque "sim"
    // grudado na pergunta mudaria a busca. A pergunta vai igual, com o que ja
    // foi dito, para o dominio seguir do passo seguinte.
    let continuacaoDe = null;
    if (pendencia?.continuar) {
      const oferta = pendencia;
      pendencia = null;
      const dom = roteador.obter(oferta.dominio);
      if (dom && ehAfirmacao(fala)) {
        const r = await dom.responder(oferta.pergunta, {
          ...contexto,
          extras: { ...contexto.extras, continuar: { dito: oferta.dito } },
        });
        if (r.suportada) {
          resultado = { resposta: r, dominio: oferta.dominio, tentados: [oferta.dominio] };
          combinada = `${oferta.pergunta} (continuacao)`;
          fechou = true;
          continuacaoDe = oferta;
        }
      }
    }

    const dominio = pendencia ? roteador.obter(pendencia.dominio) : undefined;
    // Pergunta de volta do dominio quando a juntada nao fechou. So e usada se o
    // roteamento normal recusar a fala (ver abaixo).
    let repergunta = null;
    // Dominio que sumiu do roteador: a pendencia ja foi tomada e e descartada.
    if (dominio) {
      const juntada = pendencia.pergunta + " " + fala;
      // Erro do dominio aqui propaga, como em rotear: engolir viraria uma
      // resposta errada sem rastro. O seq e a pendencia ja foram consumidos,
      // entao a fala seguinte comeca limpa em vez de repetir a falha.
      const r = await dominio.responder(juntada, {
        ...contexto,
        extras: { ...contexto.extras, pendencia },
      });
      if (r.suportada && !r.ambiguo && r.confianca >= config.limiarConfianca) {
        resultado = { resposta: r, dominio: pendencia.dominio, tentados: [pendencia.dominio] };
        combinada = juntada;
        fechou = true;
      } else if (r.suportada && r.pendencia && !pendencia.repetida) {
        // A pendencia guardada e a ORIGINAL, nao a da juntada: guardar a da
        // juntada faria o turno seguinte juntar tres falas.
        repergunta = { resposta: { ...r, pendencia: { ...pendencia, repetida: true } }, dominio: pendencia.dominio, tentados: [pendencia.dominio] };
      }
      // Fora isso, a juntada ambigua ou fraca e descartada inteira.
    }

    // `respondeA` diz ao dominio que a fala curta responde a uma pergunta dele.
    // So a entrada combinada do dominio de simbolos le o campo.
    if (!fechou) {
      resultado = await roteador.rotear(fala, dominio
        ? { ...contexto, extras: { ...contexto.extras, respondeA: pendencia.dominio } }
        : contexto);
    }
    // Teste de voz de 29/10: o reconhecedor engoliu o "P" da resposta, e o
    // motorista ouviu "nao encontrei no manual" no meio da conversa que o
    // proprio assistente abriu. Recusa ali vira a pergunta de volta, uma vez so.
    //
    // Alerta em dois turnos (05/11): a fala da cor sozinha ("e vermelha")
    // rendia o pedido generico de desenho do mesmo dominio, e a pergunta de
    // volta da juntada, mais estreita ("uma de duas luzes") e com o alerta de
    // parada, era descartada. Pedido ambiguo do mesmo dominio tambem perde
    // para ela; resposta de outro dominio, nao.
    const generico = resultado.dominio === repergunta?.dominio && resultado.resposta.ambiguo;
    if (!fechou && repergunta && (resultado.resposta.fonte === "recusa" || generico)) resultado = repergunta;

    // Aqui, e nao no roteador, porque a continuacao de pendencia nao passa por
    // ele. A fonte troca para o banco nao atribuir ao manual uma fala que nao
    // veio dele; o alerta fica, porque e deterministico e nao depende do texto.
    if (resultado.resposta.fluxo) {
      resultado = { ...resultado, resposta: comPedidoParaRepetir(resultado.resposta) };
      // A oferta so se conhece no fim do texto; a pendencia abre quando a fala
      // termina, e um turno interrompido no meio nao deixa oferta.
      const dominioDaFala = resultado.dominio;
      const pergunta = continuacaoDe?.pergunta ?? fala;
      const anterior = continuacaoDe?.dito ?? "";
      aoTerminarDeFalar(resultado.resposta, (texto) => {
        if (dominioDaFala && OFERTA_DE_CONTINUAR.test(texto.trim())) {
          memoria.abrir(idSessao, {
            dominio: dominioDaFala, pergunta, continuar: true, dito: `${anterior} ${texto.trim()}`.trim(),
          });
        }
      });
    } else if (!String(resultado.resposta.texto ?? "").trim()) {
      resultado = {
        ...resultado,
        resposta: { ...resultado.resposta, texto: TEXTO_SEM_RESPOSTA, fonte: "sem resposta" },
      };
    }

    // Sem laco porque continuacao aceita nunca traz pendencia: simbolos so a
    // devolve com ambiguo true, e continuacao ambigua e recusada acima.
    let abriu = false;
    if (resultado.resposta.pendencia) {
      memoria.abrir(idSessao, resultado.resposta.pendencia);
      abriu = true;
    }

    return {
      resultado,
      seq,
      // A pergunta gravada e a que o reconhecedor entregou; aqui fica o texto
      // que o dominio de fato leu, juntado ou corrigido.
      pergunta_combinada: combinada ?? (fala !== ouvida ? fala : null),
      abriu_pendencia: abriu,
      fechou_pendencia: fechou,
    };
  }
}
