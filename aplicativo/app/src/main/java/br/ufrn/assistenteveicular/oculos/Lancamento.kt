package br.ufrn.assistenteveicular.oculos

/*
 * "Hey Meta, open the Car Mentor app" chega ao app por dois caminhos: o Intent
 * que abre a atividade (onCreate a frio, onNewIntent a quente) e o LaunchApp
 * da VoiceInvocationsStream. No relato de 23/10 da discussao #209 um lancamento
 * falado chegou pelos dois, com cerca de 50 ms entre um e outro. Sem portao, o
 * assistente comecaria a ouvir duas vezes e a segunda escuta cancelaria a
 * primeira.
 *
 * O portao so decide se a experiencia comeca. A resposta ao LaunchApp e outra
 * coisa: toda invocacao entregue e respondida exatamente uma vez, mesmo a
 * duplicada (documentacao das Voice Invocations).
 */
class PortaoDoLancamento(
  private val relogio: () -> Long,
  private val janelaMs: Long = JANELA_MS,
) {
  private var ultimo: Long? = null

  /** true: comeca a experiencia; false: e o mesmo lancamento que ja chegou pelo outro caminho. */
  fun chegou(): Boolean {
    val agora = relogio()
    val antes = ultimo
    ultimo = agora
    return antes == null || agora - antes > janelaMs
  }

  companion object {
    // 50 ms medidos na #209; 1,5 s cobre um telefone lento sem engolir um
    // segundo pedido de verdade, que leva mais que isso para ser falado.
    const val JANELA_MS = 1_500L
  }
}
