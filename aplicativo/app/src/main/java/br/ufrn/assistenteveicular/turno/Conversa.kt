package br.ufrn.assistenteveicular.turno

import br.ufrn.assistenteveicular.protocolo.DoServidor
import br.ufrn.assistenteveicular.protocolo.Tempos

// Estado da conversa como funcao pura das mensagens: a tela desenha isto e o
// teste de JVM confere sem aparelho, sem rede e sem voz.

enum class Fase { PENSANDO, RESPONDENDO, CONCLUIDO, INTERROMPIDO, FALHOU }

data class Turno(
  val id: String,
  val pergunta: String,
  /** Confianca do reconhecedor de fala, 0 a 1; nula quando foi digitada. */
  val confiancaAsr: Float? = null,
  /** Quanto o motorista falou, em ms; nulo quando foi digitada. */
  val falaMs: Long? = null,
  val fase: Fase = Fase.PENSANDO,
  val parciais: List<String> = emptyList(),
  /** O que a voz le de cada parcial, na mesma ordem (texto_falado do servidor). */
  val faladas: List<String> = emptyList(),
  /** seq das parciais que ja tem audio do servidor. */
  val comAudio: Set<Int> = emptySet(),
  val alerta: String? = null,
  val alertaFalado: String? = null,
  val texto: String? = null,
  /** O texto final com acento, quando o servidor manda (`texto_falado` da resposta). */
  val textoFalado: String? = null,
  val fonte: String? = null,
  val dominio: String? = null,
  /** Nome legivel do dominio, como o servidor manda; a tela mostra este. */
  val rotulo: String? = null,
  val confianca: Double? = null,
  val tempos: Tempos? = null,
  val falaDeErro: String? = null,
) {
  /**
   * O que a tela mostra: a resposta final, ou as parciais enquanto chegam, na
   * grafia com acento quando o servidor a manda. As constantes do servidor
   * estao em ASCII ("Nao encontrei"); a voz ja lia a versao corrigida e a tela
   * mostrava a outra.
   */
  val textoVisivel: String get() = textoFalado ?: texto
    ?: (if (faladas.size == parciais.size) faladas else parciais).joinToString(" ")
  /** O alerta como a tela mostra. */
  val alertaVisivel: String? get() = alertaFalado ?: alerta
  val vivo: Boolean get() = fase == Fase.PENSANDO || fase == Fase.RESPONDENDO
}

data class Conversa(
  val turnos: List<Turno> = emptyList(),
  val idSessao: String? = null,
) {
  val turnoVivo: Turno? get() = turnos.lastOrNull { it.vivo }

  companion object {
    /**
     * A conversa que o botao "nova conversa" abre, ja com sessao propria. Sem
     * id_sessao o servidor usa o id da conexao, que e o da conversa anterior:
     * a pendencia aberta la ("como e o desenho da luz?") tomava a primeira
     * pergunta da conversa nova.
     */
    fun nova(gerarId: () -> String = { java.util.UUID.randomUUID().toString() }): Conversa =
      Conversa(idSessao = gerarId())
  }

  fun comecar(id: String, pergunta: String, confiancaAsr: Float? = null, falaMs: Long? = null): Conversa =
    copy(turnos = turnos + Turno(id, pergunta, confiancaAsr, falaMs))

  /**
   * Aplica uma mensagem do servidor. Mensagem de turno que nao e desta
   * conversa, ou que chega depois do fim, e ignorada: o protocolo diz que o
   * fim e a ultima, e o que vier depois so baguncaria a tela.
   */
  fun aplicar(m: DoServidor): Conversa = when (m) {
    is DoServidor.Sessao -> copy(idSessao = m.idSessao)
    is DoServidor.Alerta -> if (m.idTurno == null) this else mudar(m.idTurno) { it.copy(alerta = m.texto, alertaFalado = m.falado) }
    is DoServidor.Parcial -> mudar(m.idTurno) { it.copy(fase = Fase.RESPONDENDO, parciais = it.parciais + m.texto, faladas = it.faladas + m.falado) }
    is DoServidor.Audio -> mudar(m.idTurno) { it.copy(comAudio = it.comAudio + m.seq) }
    is DoServidor.Resposta -> mudar(m.idTurno) {
      it.copy(texto = m.texto, textoFalado = m.falado, fonte = m.fonte, dominio = m.dominio, rotulo = m.rotulo, confianca = m.confianca)
    }
    is DoServidor.Fim -> mudar(m.idTurno) {
      it.copy(fase = if (m.interrompido) Fase.INTERROMPIDO else Fase.CONCLUIDO, tempos = m.tempos)
    }
    // Erro sem id_turno nao encerra turno nenhum (README, regras do erro).
    is DoServidor.Erro -> if (m.idTurno == null) this
      else mudar(m.idTurno) { it.copy(fase = Fase.FALHOU, falaDeErro = m.falado) }
    is DoServidor.Desconhecida -> this
  }

  /** A conexao caiu: todo turno vivo falha com a fala padrao. */
  fun perderConexao(fala: String): Conversa =
    copy(turnos = turnos.map { if (it.vivo) it.copy(fase = Fase.FALHOU, falaDeErro = fala) else it })

  private fun mudar(id: String, f: (Turno) -> Turno): Conversa {
    val i = turnos.indexOfLast { it.id == id }
    if (i < 0 || !turnos[i].vivo) return this
    return copy(turnos = turnos.toMutableList().also { it[i] = f(it[i]) })
  }
}

/**
 * Parciais que ficaram sem audio do servidor e que o TTS do aparelho precisa
 * falar. So se decide na `resposta`: o servidor manda a `resposta` depois do
 * audio de todas as frases que sintetizou, entao a parcial que ainda nao tem
 * audio nessa hora nao vai ter (a voz falhou no meio, README "Voz no servidor").
 * seq comeca em 1. Devolve o texto falado, que e o que o TTS le.
 */
fun parciaisSemAudio(t: Turno): List<Pair<Int, String>> =
  t.faladas.mapIndexedNotNull { i, falado -> (i + 1).takeIf { it !in t.comAudio }?.let { it to falado } }
