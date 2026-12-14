// Monitor do servidor: o que entra e sai, em tempo real, para a pagina /monitor.
//
// O console julga respostas congeladas; o monitor mostra o servidor vivo: cada
// conexao, cada quadro do protocolo v1 nos dois sentidos, cada turno HTTP.
// Quem assina recebe os eventos na ordem; os ultimos ficam numa fila curta para
// a pagina que abre no meio da conversa nao comecar vazia.
//
// Publicar nunca lanca: o monitor e instrumento, e assinante quebrado nao pode
// derrubar o turno que esta sendo observado.

export const LIMITE_RECENTES = 500;
// Audio em base64 vira so o tamanho: 1 s de PCM a 22 kHz passa de 40 kB, e o
// monitor quer ver que o audio saiu, nao o audio.
const CAMPOS_GRANDES = new Set(["dados"]);

/** Copia rasa da mensagem com os campos grandes trocados pelo tamanho. */
export function resumirMensagem(m) {
  if (m === null || typeof m !== "object") return m;
  const saida = {};
  for (const [k, v] of Object.entries(m)) {
    if (CAMPOS_GRANDES.has(k) && typeof v === "string") saida[`${k}_bytes`] = Math.floor((v.length * 3) / 4);
    else saida[k] = v;
  }
  return saida;
}

export function criarMonitor({ limite = LIMITE_RECENTES, agora = Date.now, log = console.error } = {}) {
  const recentes = [];
  const assinantes = new Set();
  let n = 0;
  return {
    publicar(evento) {
      const e = { n: ++n, em: agora(), ...evento };
      recentes.push(e);
      if (recentes.length > limite) recentes.shift();
      for (const fn of assinantes) {
        try { fn(e); } catch (erro) { log(`monitor: assinante falhou: ${erro?.message ?? erro}`); }
      }
      return e;
    },
    /** Devolve a funcao que cancela a assinatura. */
    assinar(fn) {
      assinantes.add(fn);
      return () => assinantes.delete(fn);
    },
    recentes: () => [...recentes],
    get assinantes() { return assinantes.size; },
  };
}

// Monitor que nao faz nada: conexao.js usa este quando ninguem passou um, para
// nao espalhar `if (monitor)` pelo turno.
export const MONITOR_NULO = Object.freeze({
  publicar: () => null, assinar: () => () => {}, recentes: () => [], assinantes: 0,
});
