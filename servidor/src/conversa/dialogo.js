// Dialogo: liga um turno ao seguinte quando o dominio pergunta de volta.
// A resposta curta ("parece um pneu") e juntada a pergunta original e vai ao
// dominio que perguntou, uma vez. Se nao resolver, segue o roteamento normal.

import { config } from "../config.js";

// Com estas palavras, a fala e pergunta nova, e nao resposta a pendencia.
// "como" fica de fora: "como se fosse um pneu" e resposta.
const PALAVRAS_DE_PERGUNTA = [
  "qual", "quais", "quanto", "quanta", "quantos", "quantas", "onde", "quando",
  "por que", "porque", "posso", "devo", "o que", "quem",
];

// Resposta vazia deixaria o motorista em silencio: pede para repetir.
export const TEXTO_SEM_RESPOSTA =
  "Nao consegui montar uma resposta agora. Pode repetir a pergunta?";

// Fala de todo `erro` do protocolo. Diferente de TEXTO_SEM_RESPOSTA porque
// aqui houve falha, nao resposta vazia.
export const TEXTO_DE_ERRO = "Nao consegui responder agora. Pode repetir a pergunta?";

// Em fluxo, so no fim se sabe que veio vazio: o objeto e alterado quando o
// fluxo acaba. Leia `fonte` depois de drenar.
function comPedidoParaRepetir(original) {
  const resposta = { ...original };
  resposta.fluxo = (async function* () {
    // Pedacos so de espaco ficam retidos ate aparecer texto visivel.
    let visivel = false, retido = "";
    for await (const pedaco of original.fluxo) {
      if (!visivel && !String(pedaco).trim()) { retido += pedaco; continue; }
      visivel = true;
      yield retido + pedaco;
      retido = "";
    }
    // Mantem a fonte que o dominio trocar no fim do fluxo.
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

// Compara palavra inteira, sem acento, caixa nem pontuacao.
export function ehPerguntaNova(fala) {
  const f = normalizar(fala);
  return PALAVRAS_DE_PERGUNTA.some((p) => f === p || f.startsWith(p + " "));
}

// Procedimento longo e dito em ate quatro passos, terminando com esta oferta.
export const OFERTA_DE_CONTINUAR = /quer que eu continue\s*\?\s*$/i;

// So um sim curto continua; qualquer outra fala descarta a oferta.
const AFIRMACOES = [
  "sim", "pode", "continua", "continue", "continuar", "quero", "claro", "isso",
  "manda", "segue", "prossiga", "proximo", "vai",
];

export function ehAfirmacao(fala) {
  const f = normalizar(fala);
  return AFIRMACOES.some((p) => f === p || f.startsWith(p + " "));
}

// Altera o fluxo no proprio objeto, para quem le depois de drenar ver a fonte.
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

// `corretor` (busca/correcaoAsr.js) corrige palavra mal ouvida na entrada do
// turno, antes de pendencia e continuacao.
export function criarDialogo({ roteador, memoria, corretor = null }) {
  return {
    async responder(idSessao, fala, contexto = {}) {
      const seq = memoria.proximoSeq(idSessao);
      try {
        return await responderTurno(idSessao, fala, contexto, seq);
      } catch (e) {
        // O turno com erro e gravado com o seq ja consumido.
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

    // "sim" nao e juntado a pergunta: a pergunta vai igual, com o que ja foi
    // dito, para o dominio seguir do proximo passo.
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
    // Pergunta de volta, usada so se o roteamento normal recusar a fala.
    let repergunta = null;
    if (dominio) {
      const juntada = pendencia.pergunta + " " + fala;
      // Erro do dominio propaga; a pendencia ja foi consumida.
      const r = await dominio.responder(juntada, {
        ...contexto,
        extras: { ...contexto.extras, pendencia },
      });
      if (r.suportada && !r.ambiguo && r.confianca >= config.limiarConfianca) {
        resultado = { resposta: r, dominio: pendencia.dominio, tentados: [pendencia.dominio] };
        combinada = juntada;
        fechou = true;
      } else if (r.suportada && r.pendencia && !pendencia.repetida) {
        // Guarda a pendencia original, para nao juntar tres falas depois.
        repergunta = { resposta: { ...r, pendencia: { ...pendencia, repetida: true } }, dominio: pendencia.dominio, tentados: [pendencia.dominio] };
      }
    }

    // `respondeA` avisa o dominio de simbolos que a fala responde a ele.
    if (!fechou) {
      resultado = await roteador.rotear(fala, dominio
        ? { ...contexto, extras: { ...contexto.extras, respondeA: pendencia.dominio } }
        : contexto);
    }
    // Se o roteamento recusar a fala dentro de uma conversa aberta pelo
    // assistente, ou der so o pedido generico do mesmo dominio, vale a
    // pergunta de volta, uma vez.
    const generico = resultado.dominio === repergunta?.dominio && resultado.resposta.ambiguo;
    if (!fechou && repergunta && (resultado.resposta.fonte === "recusa" || generico)) resultado = repergunta;

    // A fonte vira "sem resposta" quando nada foi dito; o alerta fica.
    if (resultado.resposta.fluxo) {
      resultado = { ...resultado, resposta: comPedidoParaRepetir(resultado.resposta) };
      // A oferta de continuar so se conhece no fim do texto.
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

    let abriu = false;
    if (resultado.resposta.pendencia) {
      memoria.abrir(idSessao, resultado.resposta.pendencia);
      abriu = true;
    }

    return {
      resultado,
      seq,
      // O texto que o dominio leu, juntado ou corrigido.
      pergunta_combinada: combinada ?? (fala !== ouvida ? fala : null),
      abriu_pendencia: abriu,
      fechou_pendencia: fechou,
    };
  }
}
