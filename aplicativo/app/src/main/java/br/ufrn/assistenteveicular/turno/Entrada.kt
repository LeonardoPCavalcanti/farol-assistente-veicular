package br.ufrn.assistenteveicular.turno

// A entrada no Farol: endereco do servidor e chave de acesso, conferidos no
// /saude antes de salvar. Ate 05/11 o aplicativo abria direto na conversa,
// ligado a ws://localhost:8787, e quem usava pela rede descobria o erro so
// quando a primeira pergunta falhava. Agora a primeira tela pergunta onde esta
// o servidor e so deixa seguir quando ele respondeu.

/** O que a tela de entrada mostra enquanto confere. */
sealed interface EstadoDaEntrada {
  data object Parada : EstadoDaEntrada
  data object Conferindo : EstadoDaEntrada
  data class Recusada(val motivo: String) : EstadoDaEntrada
}

/** Frase do que esta errado no endereco digitado, ou null se da para tentar. */
fun problemaNoEndereco(endereco: String): String? {
  val e = endereco.trim()
  return when {
    e.isEmpty() -> "Digite o endereço do servidor."
    e.any { it.isWhitespace() } -> "O endereço não pode ter espaço."
    !Regex("""^((ws|wss|http|https)://)?[^/:]+(:\d{1,5})?(/.*)?$""").matches(e) -> "Esse endereço não parece válido. Exemplo: 192.168.0.20:8787."
    else -> null
  }
}

/**
 * O que a entrada vira quando o usuario mexe num campo. Ate 06/11 a recusa
 * ficava na tela depois de corrigir o endereco ou a chave, e parecia que a
 * correcao tambem tinha sido recusada.
 */
fun aoEditarCampo(estado: EstadoDaEntrada): EstadoDaEntrada =
  if (estado is EstadoDaEntrada.Recusada) EstadoDaEntrada.Parada else estado

/**
 * Quem ja tinha configurado o servidor antes desta tela existir entra direto:
 * a tela nova nao pode trancar quem ja usava. Instalacao nova comeca fora.
 */
fun jaEntrou(marcado: Boolean?, temEnderecoSalvo: Boolean): Boolean = marcado ?: temEnderecoSalvo
