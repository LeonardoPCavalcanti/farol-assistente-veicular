// Saida do banco para a planilha do plano de validacao. Funcoes puras, para
// serem testadas sem Postgres.

/**
 * Colunas do turnos.csv do plano de validacao, na ordem dele, seguidas das que
 * so o banco tem. A planilha e o formato que o TCC consome; manter as colunas
 * dela primeiro deixa colar a exportacao por cima sem remapear nada.
 */
export const COLUNAS_TURNOS = [
  "id_bateria", "id_turno", "config", "pergunta", "t_fim_fala_ms", "t_texto_final_ms",
  "t_contexto_ms", "t_primeiro_token_ms", "t_primeiro_byte_audio_ms", "t_primeira_amostra_ms",
  "ttfa_ms", "total_ms", "confianca_asr", "wer", "fonte_manual", "erro", "interrompido",
  "id_sessao", "origem", "commit_git", "seq", "dominio", "texto", "simbolo_id", "urgencia",
  "abriu_pendencia", "fechou_pendencia", "id_pergunta_gabarito",
];

function celula(v) {
  if (v === null || v === undefined) return "";
  let s;
  // Data em ISO 8601 UTC (2026-10-22T13:05:00.000Z): o pg devolve timestamptz
  // como Date, e String(date) sairia no fuso e no idioma da maquina que
  // exportou, o que a planilha nao ordena nem compara entre maquinas.
  if (v instanceof Date) s = v.toISOString();
  // jsonb chega do pg como objeto; String() daria "[object Object]".
  else if (typeof v === "object") s = JSON.stringify(v);
  else s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV com cabecalho, colunas na ordem pedida, `\n` entre linhas e sem `\n` final. */
export function paraCsv(linhas, colunas) {
  return [colunas.join(","), ...linhas.map((l) => colunas.map((c) => celula(l[c])).join(","))].join("\n");
}

/**
 * Uma linha da consulta (turno com as colunas da sessao) no formato de
 * COLUNAS_TURNOS. As colunas t_*, total_ms e wer ficam de fora, e saem vazias,
 * porque so o aplicativo as mede; o servidor nao ve o audio.
 */
export function linhaDaExportacao(r) {
  return {
    id_bateria: r.id_bateria,
    // Turno sem id do app (console, gabarito, HTTP) ainda precisa de chave
    // unica na planilha. `||` e nao `??`: id vazio do app tambem nao e chave.
    // O recuo usa o id bigserial do turno, e nao o seq: o seq recomeca quando o
    // servidor reinicia ou a sessao ociosa expira (ruling 9), e repetiria a chave.
    id_turno: r.id_turno_app || `${r.id_sessao}:${r.id ?? ""}`,
    config: r.config,
    pergunta: r.pergunta,
    ttfa_ms: r.marcos?.ttfa_percebido_ms ?? null,
    confianca_asr: r.confianca_asr,
    fonte_manual: r.fonte,
    erro: r.erro,
    interrompido: r.interrompido,
    id_sessao: r.id_sessao,
    origem: r.origem,
    // O do turno primeiro: a sessao atravessa reinicios do servidor e guarda
    // so o commit da abertura (ruling 12). Turnos anteriores a migracao 002
    // nao tem o seu, e o da sessao e o melhor que existe para eles.
    commit_git: r.commit_git ?? r.commit_sessao,
    seq: r.seq,
    dominio: r.dominio,
    texto: r.texto,
    simbolo_id: r.simbolo_id,
    urgencia: r.urgencia,
    abriu_pendencia: r.abriu_pendencia,
    fechou_pendencia: r.fechou_pendencia,
    id_pergunta_gabarito: r.id_pergunta_gabarito,
  };
}
