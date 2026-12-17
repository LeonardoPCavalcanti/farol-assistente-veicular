// Saida do banco para a planilha de validacao. Funcoes puras, testaveis sem
// Postgres.

/**
 * Colunas do turnos.csv da planilha de validacao, na ordem dela, seguidas das
 * que so o banco tem. Com as da planilha primeiro, a exportacao cola por cima
 * sem remapear nada.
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
  // Data em ISO 8601 UTC: o pg devolve timestamptz como Date, e String(date)
  // sairia no fuso e no idioma da maquina, que a planilha nao ordena.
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
    // unica. `||` e nao `??`: id vazio tambem nao e chave. O recuo usa o id do
    // turno, e nao o seq, que recomeca quando o servidor reinicia.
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
    // so o commit da abertura. Turnos anteriores a migracao 002 nao tem o seu.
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
