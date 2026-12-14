package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.rede.baseDoEndereco
import br.ufrn.assistenteveicular.turno.EstadoDaEntrada
import br.ufrn.assistenteveicular.turno.aoEditarCampo
import br.ufrn.assistenteveicular.turno.jaEntrou
import br.ufrn.assistenteveicular.turno.problemaNoEndereco
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Test

class EntradaTest {
  @Test
  fun enderecoVazioOuComEspacoNaoSegue() {
    assertEquals("Digite o endereço do servidor.", problemaNoEndereco("   "))
    assertEquals("O endereço não pode ter espaço.", problemaNoEndereco("192.168.0.20 :8787"))
    assertNotNull(problemaNoEndereco("ftp://servidor"))
    assertNotNull(problemaNoEndereco("192.168.0.20:99999999"))
  }

  @Test
  fun enderecosComoOUsuarioDigitaSeguem() {
    for (e in listOf("ws://localhost:8787", "192.168.0.20:8787", "http://192.168.0.20:8787/", "wss://farol.exemplo/ws/dialogo", " localhost:8787 ")) {
      assertNull(e, problemaNoEndereco(e))
    }
  }

  @Test
  fun aBaseSaiEmHttpDeQualquerForma() {
    assertEquals("http://localhost:8787", baseDoEndereco("ws://localhost:8787"))
    assertEquals("https://farol.exemplo", baseDoEndereco("wss://farol.exemplo/ws/dialogo"))
    assertEquals("http://192.168.0.20:8787", baseDoEndereco("192.168.0.20:8787"))
    assertEquals("https://x", baseDoEndereco("https://x"))
  }

  @Test
  fun editarUmCampoTiraARecusaMasNaoInterrompeAConferencia() {
    assertEquals(EstadoDaEntrada.Parada, aoEditarCampo(EstadoDaEntrada.Recusada("O servidor recusou a chave de acesso.")))
    assertEquals(EstadoDaEntrada.Conferindo, aoEditarCampo(EstadoDaEntrada.Conferindo))
    assertEquals(EstadoDaEntrada.Parada, aoEditarCampo(EstadoDaEntrada.Parada))
  }

  @Test
  fun quemJaUsavaNaoFicaTrancadoForaEInstalacaoNovaComecaFora() {
    assertEquals(true, jaEntrou(null, temEnderecoSalvo = true))
    assertEquals(false, jaEntrou(null, temEnderecoSalvo = false))
    assertEquals(false, jaEntrou(false, temEnderecoSalvo = true))
    assertEquals(true, jaEntrou(true, temEnderecoSalvo = false))
  }
}
