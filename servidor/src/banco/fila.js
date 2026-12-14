// Fila por chave: as escritas de uma sessao rodam uma depois da outra, as de
// sessoes diferentes rodam em paralelo.
//
// Por que precisa: o pool tem 4 conexoes, entao duas consultas da mesma sessao
// podem chegar ao banco fora da ordem em que foram pedidas. O caso real e o
// ultimo turno: o app recebe o `fim`, fecha o WS, e o `encerrarSessao` do close
// corre contra o `abrirSessao` daquele turno. Se o upsert chegar depois, ele
// zera encerrada_em e a sessao fica aberta para sempre.
//
// A entrada sai do Map quando a ultima tarefa da chave termina, entao o Map so
// guarda sessoes com escrita pendente e nao cresce com o tempo.

export function criarFilaPorChave(aoErrar = console.error) {
  const filas = new Map();
  return {
    /** Roda `tarefa` depois das pendentes da mesma chave. Nunca rejeita. */
    enfileirar(chave, tarefa) {
      const anterior = filas.get(chave) ?? Promise.resolve();
      // Tarefa que falha nao pode travar as seguintes da mesma chave.
      // `() => tarefa()`: o resultado da tarefa anterior nao entra como argumento.
      const atual = anterior.then(() => tarefa()).catch((e) => {
        try { aoErrar(e, { operacao: "tarefa da fila", sessao: chave }); } catch { /* aoErrar que lanca nao vira rejeicao */ }
      });
      filas.set(chave, atual);
      atual.then(() => { if (filas.get(chave) === atual) filas.delete(chave); });
      return atual;
    },
    get pendentes() { return filas.size; },
    /** Espera tudo o que ja foi enfileirado, para o desligamento nao perder turno. */
    async esvaziar() {
      while (filas.size > 0) await Promise.all([...filas.values()]);
    },
  };
}
