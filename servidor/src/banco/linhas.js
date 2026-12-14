// Traducao pura do que o servidor tem em memoria para as linhas do banco.
// Fica separada do gravador para ser testada sem Postgres.

const ou = (v) => (v === undefined ? null : v);

/**
 * Linha da tabela sessao. O `config` e montado campo a campo, nunca copiado:
 * o objeto de src/config.js carrega as chaves de API, e serializa-lo inteiro
 * gravaria a chave no banco.
 *
 * `llmLigado` vem de quem chamou criarLLM, porque o provedor configurado nao
 * diz se ele subiu (sem chave, ou com LLM_PROVEDOR=nenhum, o servidor responde citando a pagina).
 */
export function linhaDaSessao({
  id,
  origem,
  commit,
  config,
  llmLigado = false,
  estrategia = "especificidade",
  id_bateria = null,
  observacao = null,
}) {
  const provedor = config?.llm?.provedor;
  const modelo = provedor ? config.llm[provedor]?.modelo : undefined;
  return {
    id,
    origem,
    commit_git: commit,
    config: {
      limiar: ou(config?.limiarConfianca),
      estrategia,
      llm: llmLigado && provedor && modelo ? `${provedor}/${modelo}` : null,
      embeddings: ou(config?.embeddings?.provedor),
    },
    id_bateria,
    observacao,
  };
}

/**
 * Linha da tabela turno, com exatamente as colunas dela menos `id` e `em`.
 * `saida` e null quando o turno deu erro; a linha sai assim mesmo, com `erro`,
 * porque turno que falhou e evidencia.
 */
export function linhaDoTurno(registro) {
  const { saida = null, crono = null, erro = null } = registro;
  const resultado = saida?.resultado ?? null;
  const r = resultado?.resposta ?? null;
  const dominio = resultado ? ou(resultado.dominio) : null;
  return {
    id_sessao: registro.idSessao,
    seq: ou(saida?.seq ?? registro.seq),
    id_turno_app: ou(registro.idTurnoApp),
    pergunta: registro.pergunta,
    confianca_asr: ou(registro.confianca_asr),
    pergunta_combinada: ou(saida?.pergunta_combinada),
    dominio,
    texto: ou(r?.texto),
    fonte: r?.fonte == null ? null : String(r.fonte),
    fonte_orientacao: ou(r?.fonte_orientacao),
    confianca: ou(r?.confianca),
    // A recusa do roteador vem com suportada: true, que la quer dizer "este
    // texto pode ser dito". Aqui a coluna responde se algum dominio suportou a
    // pergunta, entao recusa (dominio nulo) grava false.
    suportada: r ? dominio !== null && r.suportada === true : null,
    ambiguo: ou(r?.ambiguo),
    urgencia: ou(r?.urgencia),
    alerta: ou(r?.alerta),
    simbolo_id: ou(r?.simbolo?.id),
    // So os ids: o escore muda com qualquer ajuste da busca e nao e o que se
    // audita depois.
    candidatos: Array.isArray(r?.candidatos) ? r.candidatos.map((c) => c.id) : null,
    abriu_pendencia: saida?.abriu_pendencia === true,
    fechou_pendencia: saida?.fechou_pendencia === true,
    marcos: crono ? crono.resumo() : null,
    id_pergunta_gabarito: ou(registro.idPerguntaGabarito),
    // Por turno, e nao so na sessao: a sessao atravessa reinicios do servidor
    // (motivo em banco/migracoes/002_commit_no_turno.sql).
    commit_git: ou(registro.commit),
    erro: erro ? String(erro.message ?? erro) : null,
    // Interrupcao pelo aplicativo nao e erro: o texto gravado e o que chegou a
    // sair, e esta coluna diz que ele foi cortado.
    interrompido: registro.interrompido === true,
  };
}
