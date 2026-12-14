// Instrumentacao. Requisito, nao enfeite (ADR 8).
//
// O TCC compara seus numeros com os 440 ms e 390 ms do Glasses2Car. Para a
// comparacao ser legitima, a definicao de TTFA tem que ser a mesma deles, que
// mede do comando reconhecido ate o primeiro audio. Mas essa definicao esconde
// o tempo de reconhecimento, que o motorista sente: ele comeca a esperar no
// fim da fala, nao quando o reconhecedor entrega o texto. Entao medimos as
// duas janelas e reportamos as duas (ADR 7b).

export const Marco = {
  INICIO_DE_FALA: "inicio_de_fala",
  FIM_DE_FALA: "fim_de_fala",
  COMANDO_RECONHECIDO: "comando_reconhecido",
  ROTEADOR_DECIDIU: "roteador_decidiu",
  DOMINIO_RESPONDEU: "dominio_respondeu",
  PRIMEIRO_TOKEN_LLM: "primeiro_token_llm",
  PRIMEIRA_FRASE: "primeira_frase",
  // Um marco de audio so, o envio pelo WebSocket: a primeira amostra audivel
  // so o aplicativo ve, e chega pela mensagem `telemetria`.
  PRIMEIRO_AUDIO_ENVIADO: "primeiro_audio_enviado",
  FIM_DA_RESPOSTA: "fim_da_resposta",
  CAPTURA_SOLICITADA: "captura_solicitada",
  IMAGEM_PRONTA: "imagem_pronta",
};

export class Cronometro {
  constructor(idTurno) {
    this.idTurno = idTurno;
    this.marcos = new Map();
  }
  marcar(marco, quando = performance.now()) {
    if (!this.marcos.has(marco)) this.marcos.set(marco, quando);
    return this;
  }
  entre(a, b) {
    const ta = this.marcos.get(a), tb = this.marcos.get(b);
    return ta != null && tb != null ? Math.round(tb - ta) : null;
  }
  /**
   * TTFA na definicao do artigo do grupo, na parte que o servidor enxerga: do
   * comando reconhecido ao primeiro audio enviado. Nulo sem voz no servidor.
   */
  ttfaArtigoMs() {
    return this.entre(Marco.COMANDO_RECONHECIDO, Marco.PRIMEIRO_AUDIO_ENVIADO);
  }
  /**
   * TTFA como o motorista sente: do fim da fala dele ao audio enviado. Nulo
   * sem `fim_de_fala_ms` na pergunta (digitada, ou aplicativo antigo).
   */
  ttfaPercebidoMs() {
    return this.entre(Marco.FIM_DE_FALA, Marco.PRIMEIRO_AUDIO_ENVIADO);
  }
  /** Da primeira palavra a pergunta recebida: a fala inteira mais o reconhecimento. */
  asrMs() {
    return this.entre(Marco.INICIO_DE_FALA, Marco.COMANDO_RECONHECIDO);
  }
  /** Do fim da fala a pergunta recebida: o que a origem do artigo deixa de fora. */
  reconhecimentoMs() {
    return this.entre(Marco.FIM_DE_FALA, Marco.COMANDO_RECONHECIDO);
  }
  resumo() {
    return {
      id_turno: this.idTurno,
      ttfa_artigo_ms: this.ttfaArtigoMs(),
      ttfa_percebido_ms: this.ttfaPercebidoMs(),
      asr_ms: this.asrMs(),
      reconhecimento_ms: this.reconhecimentoMs(),
      roteador_ms: this.entre(Marco.COMANDO_RECONHECIDO, Marco.ROTEADOR_DECIDIU),
      dominio_ms: this.entre(Marco.ROTEADOR_DECIDIU, Marco.DOMINIO_RESPONDEU),
      ttft_ms: this.entre(Marco.COMANDO_RECONHECIDO, Marco.PRIMEIRO_TOKEN_LLM),
      primeira_frase_ms: this.entre(Marco.COMANDO_RECONHECIDO, Marco.PRIMEIRA_FRASE),
      marcos: Object.fromEntries([...this.marcos].map(([k, v]) => [k, Math.round(v)])),
    };
  }
}
