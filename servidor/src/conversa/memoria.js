// Memoria curta da conversa, so em processo. A pendencia existe para o caso
// em que o motorista responde a uma pergunta de esclarecimento ("e a luz
// vermelha?"). Um turno de voz dura ate 60 s; depois disso a resposta curta
// ja nao se refere ao que foi perguntado e e tratada como pergunta nova.
// Reiniciar o servidor apaga tudo, de proposito: nada aqui vai para o banco.
//
// A sessao nao segue a conexao: o aplicativo reconecta sozinho e continua a
// mesma conversa, com o mesmo seq. Por isso quem limpa a memoria e a
// ociosidade, nao o fechamento do WebSocket. 30 min sem nenhum turno e bem
// mais que qualquer pausa de uma conversa ao volante.

export function criarMemoriaDeSessao({
  validadeMs = 60000,
  ociosidadeMs = 30 * 60 * 1000,
  agora = () => Date.now(),
} = {}) {
  const pendencias = new Map();
  const contadores = new Map();
  const ultimoUso = new Map();

  // Varredura linear a cada toque, sem temporizador: o servidor atende um
  // motorista por vez e tem poucas dezenas de sessoes vivas, entao percorrer o
  // Map custa microssegundos e evita um setInterval que segura o processo e
  // complica os testes com relogio falso.
  function varrer(t) {
    for (const [id, quando] of ultimoUso) {
      if (t - quando > ociosidadeMs) {
        ultimoUso.delete(id);
        pendencias.delete(id);
        contadores.delete(id);
      }
    }
  }

  function tocar(idSessao) {
    const t = agora();
    varrer(t);
    ultimoUso.set(idSessao, t);
    return t;
  }

  return {
    abrir(idSessao, pendencia) {
      const t = tocar(idSessao);
      pendencias.set(idSessao, { ...pendencia, aberta_em: t });
    },

    // Remove ao devolver: a pendencia vale para uma unica resposta.
    tomar(idSessao) {
      const t = tocar(idSessao);
      const pendencia = pendencias.get(idSessao);
      if (!pendencia) return null;
      pendencias.delete(idSessao);
      if (t - pendencia.aberta_em > validadeMs) return null;
      return pendencia;
    },

    proximoSeq(idSessao) {
      tocar(idSessao);
      const seq = (contadores.get(idSessao) ?? 0) + 1;
      contadores.set(idSessao, seq);
      return seq;
    },

    encerrar(idSessao) {
      pendencias.delete(idSessao);
      contadores.delete(idSessao);
      ultimoUso.delete(idSessao);
    },
  };
}
