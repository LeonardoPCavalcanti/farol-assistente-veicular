package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.protocolo.FALA_DE_ERRO
import br.ufrn.assistenteveicular.turno.Avisos
import br.ufrn.assistenteveicular.turno.FALA_NAO_OUVI
import br.ufrn.assistenteveicular.turno.FALA_SEM_CONEXAO
import br.ufrn.assistenteveicular.turno.FALA_SEM_MICROFONE
import br.ufrn.assistenteveicular.turno.PREFIXO_AVISO
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

// Sempre dizer algo: cada falha que vai para a tela tambem tem que ir para a
// voz, senao o motorista que nao olha a tela fica no silencio.
class AvisosTest {
  private val falado = mutableListOf<Pair<String, String>>()
  private val mostrado = mutableListOf<String>()
  private val avisos = Avisos(falar = { id, t -> falado += id to t }, mostrar = { mostrado += it })

  @Test fun semConexaoFalaETambemMostra() {
    avisos.semConexao()
    assertEquals(listOf(FALA_SEM_CONEXAO), falado.map { it.second })
    assertTrue(falado.single().first.startsWith(PREFIXO_AVISO))
    assertEquals(1, mostrado.size)
  }

  @Test fun perguntaQueNaoSaiuFalaOErroNoTurnoDela() {
    avisos.naoEnviada("app-1")
    assertEquals(listOf("app-1" to FALA_DE_ERRO), falado)
    assertEquals(1, mostrado.size)
  }

  @Test fun falhaDoReconhecedorPedeParaRepetirSemLerOCodigo() {
    avisos.reconhecedorFalhou("O reconhecimento de fala falhou (codigo 7). Tente de novo.")
    assertEquals(listOf(FALA_NAO_OUVI), falado.map { it.second })
    assertFalse(falado.single().second.contains("7"))
    // A tela fica com o motivo inteiro.
    assertEquals(listOf("O reconhecimento de fala falhou (codigo 7). Tente de novo."), mostrado)
  }

  @Test fun microfoneNegadoFala() {
    avisos.semMicrofone()
    assertEquals(listOf(FALA_SEM_MICROFONE), falado.map { it.second })
  }

  @Test fun cadaAvisoTemIdProprio() {
    // Id repetido faria a fila achar que o aviso ja soou e nao marcar o som.
    avisos.semConexao(); avisos.semConexao()
    assertEquals(2, falado.map { it.first }.toSet().size)
  }
}
