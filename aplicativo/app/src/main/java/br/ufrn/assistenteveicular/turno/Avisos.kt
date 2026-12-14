package br.ufrn.assistenteveicular.turno

import br.ufrn.assistenteveicular.protocolo.FALA_DE_ERRO
import java.util.UUID

// Frases fixas que o motorista ouve quando algo falha antes do servidor responder.
const val FALA_SEM_CONEXAO = "Estou sem conexão com o servidor. Tente de novo daqui a pouco."
const val FALA_NAO_OUVI = "Não consegui ouvir. Pode falar de novo?"
const val FALA_SEM_MICROFONE = "Preciso da permissão do microfone para ouvir."

// Fila de voz para fala que nao e de turno: nao tem base, entao nao marca
// telemetria nem confunde a repeticao.
const val PREFIXO_AVISO = "aviso-"

/**
 * Toda falha que hoje so apareceria na tela tambem vira fala: o motorista
 * nao olha para a tela, e silencio depois de um toque parece que o
 * aplicativo travou. A tela continua com o texto mais longo, que pode citar
 * ajustes; a voz fica com a frase curta e fixa, nunca com codigo de erro.
 */
class Avisos(
  private val falar: (idTurno: String, texto: String) -> Unit,
  private val mostrar: (String) -> Unit,
) {
  fun semConexao() {
    mostrar("Sem conexão com o servidor. Confira o endereço nos ajustes.")
    falar(idAviso(), FALA_SEM_CONEXAO)
  }

  /** A pergunta tem turno: a fala vai nele, como a da queda de conexao. */
  fun naoEnviada(idTurno: String) {
    mostrar("A pergunta não saiu: a conexão caiu agora. Tente de novo em instantes.")
    falar(idTurno, FALA_DE_ERRO)
  }

  /** O motivo do reconhecedor vai para a tela; a voz pede para repetir. */
  fun reconhecedorFalhou(motivo: String) {
    mostrar(motivo)
    falar(idAviso(), FALA_NAO_OUVI)
  }

  fun semMicrofone() {
    mostrar(FALA_SEM_MICROFONE)
    falar(idAviso(), FALA_SEM_MICROFONE)
  }

  private fun idAviso() = PREFIXO_AVISO + UUID.randomUUID()
}
