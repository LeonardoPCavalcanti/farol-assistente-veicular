package br.ufrn.assistenteveicular.voz

/*
 * O que o Speech do DAT entrega, traduzido para a porta EntradaDeVoz. Sem tipo
 * do DAT aqui: a classe roda no teste de JVM, e a FalaDosOculos so repassa.
 *
 * O Speech nao avisa inicio nem fim de fala, so transcricoes (parciais e uma
 * final) e estado. Entao o inicio e a primeira parcial com texto, e o fim e a
 * final: os dois chegam depois do fato, e o TTFA do fim da fala medido pelos
 * oculos sai menor que o do telefone pelo atraso do reconhecedor, que nao
 * aparece. A telemetria marca a entrada para nao misturar as duas.
 *
 * Cada escuta termina exatamente uma vez: reconheceu, falhou, ou nada se o
 * motorista cancelou. Depois disso qualquer evento tardio e ignorado.
 */
class LeitorDaFala(
  private val ouvinte: EntradaDeVoz.Ouvinte,
  private val relogio: () -> Long,
) {
  private var comecou = false
  private var ultimaParcial = ""
  private var pararPedido = false
  var terminou = false
    private set

  fun transcricao(texto: String, final: Boolean, confianca: Float) {
    if (terminou) return
    val limpo = texto.trim()
    if (limpo.isNotEmpty() && !comecou) {
      comecou = true
      ouvinte.comecouAFalar(relogio())
    }
    if (!final) {
      if (limpo.isNotEmpty()) {
        ultimaParcial = limpo
        ouvinte.parcial(limpo)
      }
      return
    }
    terminar()
    ouvinte.terminouDeFalar(relogio())
    // -1 e "indisponivel" na documentacao do Speech: vira nula, como no telefone.
    if (limpo.isEmpty()) ouvinte.falhou(NAO_OUVI) else ouvinte.reconheceu(limpo, confianca.takeIf { it in 0f..1f })
  }

  /** O app pediu para parar: o que ja foi entendido vale quando o Speech parar. */
  fun pedirParada() { pararPedido = true }

  /**
   * O Speech parou sem final. Pode ser o pedido do app, ou inatividade e
   * restricao de desempenho, que a documentacao diz que param sem erro. Nunca
   * termina calado: ou entrega a ultima parcial (se o app pediu), ou avisa.
   */
  fun parou() {
    if (terminou) return
    terminar()
    if (pararPedido && ultimaParcial.isNotEmpty()) {
      ouvinte.terminouDeFalar(relogio())
      ouvinte.reconheceu(ultimaParcial, null)
    } else {
      ouvinte.falhou(NAO_OUVI)
    }
  }

  fun falhou(motivo: String) {
    if (terminou) return
    terminar()
    ouvinte.falhou(motivo)
  }

  /** O motorista desistiu: nada mais chega ao ouvinte. */
  fun cancelar() = terminar()

  private fun terminar() { terminou = true }

  companion object {
    const val NAO_OUVI = "Não ouvi nada. Toque e fale de novo."
  }
}
