package br.ufrn.assistenteveicular.protocolo

import org.json.JSONObject

// Protocolo v1 do /ws/dialogo, do lado do aplicativo (README do servidor).
//
// O aplicativo nao conhece dominio (ADR 6): `dominio`, `rotulo` e `fonte` sao
// texto que o servidor manda e a tela so mostra. Nenhum nome de dominio aparece aqui;
// e isso que deixa o binario congelado rodar contra um servidor com dominio
// novo sem recompilar.
//
// `falado` e o que a voz do aparelho le: o `texto_falado` do servidor quando
// vem, senao o proprio texto. A regra de pronuncia fica toda no servidor; aqui
// nao ha nenhuma, para o aparelho e o Piper falarem igual.

/** Mensagem que chega do servidor. Tipo desconhecido vira [Desconhecida]. */
sealed interface DoServidor {
  data class Sessao(val idSessao: String) : DoServidor
  data class Alerta(val idTurno: String?, val texto: String, val falado: String = texto) : DoServidor
  data class Parcial(val idTurno: String, val seq: Int, val texto: String, val falado: String = texto) : DoServidor
  data class Audio(val idTurno: String, val seq: Int, val taxa: Int, val pcm: ByteArray) : DoServidor {
    override fun equals(other: Any?) = other is Audio && other.idTurno == idTurno && other.seq == seq
    override fun hashCode() = idTurno.hashCode() * 31 + seq
  }
  data class Resposta(
    val idTurno: String,
    val texto: String,
    val fonte: String?,
    val dominio: String?,
    val confianca: Double?,
    /** Nome do dominio para o motorista; servidor antigo nao manda. */
    val rotulo: String? = null,
    /** O texto com a grafia que a voz le e a tela mostra; servidor antigo nao manda. */
    val falado: String = texto,
  ) : DoServidor
  data class Fim(val idTurno: String, val interrompido: Boolean, val tempos: Tempos) : DoServidor
  /** `fala` e o que o motorista ouve; `erro` e so para o log. */
  data class Erro(val idTurno: String?, val erro: String, val fala: String, val falado: String = fala) : DoServidor
  data class Desconhecida(val tipo: String?) : DoServidor
}

/** Resumo do cronometro do servidor que vem no `fim.telemetria`, em ms. */
data class Tempos(
  val asrMs: Double? = null,
  val roteadorMs: Double? = null,
  val dominioMs: Double? = null,
  val ttftMs: Double? = null,
  val primeiraFraseMs: Double? = null,
  val ttfaArtigoMs: Double? = null,
  val ttfaPercebidoMs: Double? = null,
)

// Frase do servidor para erro; repetida aqui para o caso em que nem o erro
// chega (conexao caiu). O motorista nunca fica em silencio.
const val FALA_DE_ERRO = "Não consegui responder agora. Pode repetir a pergunta?"

object Protocolo {
  const val VERSAO = 1

  /** Le um quadro de texto. JSON quebrado vira [DoServidor.Desconhecida]. */
  fun ler(quadro: String, decodificarBase64: (String) -> ByteArray): DoServidor {
    val j = try { JSONObject(quadro) } catch (e: Exception) { return DoServidor.Desconhecida(null) }
    val tipo = j.optString("tipo", "")
    val turno = j.textoOuNulo("id_turno")
    return when (tipo) {
      "sessao" -> j.textoOuNulo("id_sessao")?.let { DoServidor.Sessao(it) } ?: DoServidor.Desconhecida(tipo)
      "alerta" -> j.optString("texto", "").let { DoServidor.Alerta(turno, it, j.textoOuNulo("texto_falado") ?: it) }
      "parcial" -> if (turno == null) DoServidor.Desconhecida(tipo)
        else j.optString("texto", "").let {
          DoServidor.Parcial(turno, j.optInt("seq", 0), it, j.textoOuNulo("texto_falado") ?: it)
        }
      "audio" -> {
        val formato = j.optJSONObject("formato")
        // So PCM 16 bits mono existe no protocolo v1; outro formato seria ruido.
        if (turno == null || formato?.optString("codificacao") != "pcm_s16le") DoServidor.Desconhecida(tipo)
        else DoServidor.Audio(turno, j.optInt("seq", 0), formato.optInt("taxa", 22050),
          decodificarBase64(j.optString("dados", "")))
      }
      "resposta" -> if (turno == null) DoServidor.Desconhecida(tipo) else DoServidor.Resposta(
        turno, j.optString("texto", ""), j.textoOuNulo("fonte"), j.textoOuNulo("dominio"),
        if (j.isNull("confianca") || !j.has("confianca")) null else j.optDouble("confianca"),
        j.textoOuNulo("rotulo"),
        j.textoOuNulo("texto_falado") ?: j.optString("texto", ""),
      )
      "fim" -> if (turno == null) DoServidor.Desconhecida(tipo)
        else DoServidor.Fim(turno, j.optBoolean("interrompido", false), lerTempos(j.optJSONObject("telemetria")))
      "erro" -> (j.textoOuNulo("fala") ?: FALA_DE_ERRO).let {
        DoServidor.Erro(turno, j.optString("erro", ""), it, j.textoOuNulo("texto_falado") ?: it)
      }
      else -> DoServidor.Desconhecida(tipo)
    }
  }

  private fun lerTempos(t: JSONObject?): Tempos {
    if (t == null) return Tempos()
    fun n(k: String) = if (!t.has(k) || t.isNull(k)) null else t.optDouble(k).takeIf { it.isFinite() }
    return Tempos(
      asrMs = n("asr_ms"), roteadorMs = n("roteador_ms"), dominioMs = n("dominio_ms"),
      ttftMs = n("ttft_ms"), primeiraFraseMs = n("primeira_frase_ms"),
      ttfaArtigoMs = n("ttfa_artigo_ms"), ttfaPercebidoMs = n("ttfa_percebido_ms"),
    )
  }

  fun pergunta(
    texto: String,
    idTurno: String,
    idSessao: String?,
    origem: String,
    confiancaAsr: Float?,
    inicioDeFalaMs: Long?,
    voz: Boolean,
    fimDeFalaMs: Long? = null,
  ): String = JSONObject().apply {
    put("tipo", "pergunta")
    put("texto", texto)
    put("id_turno", idTurno)
    if (idSessao != null) put("id_sessao", idSessao)
    put("origem", origem)
    put("idioma", "pt-BR")
    put("voz", voz)
    // O servidor so aceita confianca entre 0 e 1 e duracao nao negativa;
    // fora disso o campo nem vai, em vez de ir e ser descartado la.
    if (confiancaAsr != null && confiancaAsr in 0f..1f) put("confianca_asr", confiancaAsr.toDouble())
    if (inicioDeFalaMs != null && inicioDeFalaMs >= 0) put("inicio_de_fala_ms", inicioDeFalaMs)
    // A origem do ttfa_percebido do servidor: o motorista espera desde aqui.
    if (fimDeFalaMs != null && fimDeFalaMs >= 0) put("fim_de_fala_ms", fimDeFalaMs)
  }.toString()

  fun interromper(idTurno: String): String =
    JSONObject().put("tipo", "interromper").put("id_turno", idTurno).toString()

  /** Marcos medidos no relogio do aplicativo; o servidor guarda a parte. */
  fun telemetria(idTurno: String, idSessao: String?, marcos: Map<String, Long>): String =
    JSONObject().apply {
      put("tipo", "telemetria")
      put("id_turno", idTurno)
      if (idSessao != null) put("id_sessao", idSessao)
      put("marcos", JSONObject().apply { marcos.entries.take(20).forEach { (k, v) -> put(k, v) } })
    }.toString()

  private fun JSONObject.textoOuNulo(k: String): String? =
    if (!has(k) || isNull(k)) null else optString(k).takeIf { it.isNotEmpty() }
}
