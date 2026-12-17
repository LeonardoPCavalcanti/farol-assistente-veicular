package br.ufrn.assistenteveicular.oculos

/*
 * "Hey Meta, open the Car Mentor app" chega ao app por dois caminhos: o Intent
 * que abre a atividade (onCreate a frio, onNewIntent a quente) e o LaunchApp
 * da VoiceInvocationsStream. Um mesmo lancamento falado pode chegar pelos
 * dois, a uns 50 ms um do outro. Sem portao, a segunda escuta cancelaria a
 * primeira.
 *
 * O portao so decide se a experiencia comeca. Toda invocacao entregue continua
 * sendo respondida uma vez, mesmo a duplicada (documentacao das Voice
 * Invocations).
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
    // 1,5 s cobre um telefone lento sem engolir um segundo pedido de verdade,
    // que leva mais que isso para ser falado.
    const val JANELA_MS = 1_500L
  }
}
