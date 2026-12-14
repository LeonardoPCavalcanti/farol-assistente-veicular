package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.turno.MarcosDoApp
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class MarcosDoAppTest {
  // Base no inicio da fala: 1 s falando, 350 ms ate o texto, 10 ms ate o socket
  // e o primeiro som 600 ms depois do envio.
  private val falada = MarcosDoApp(falado = true, marcos = mapOf(
    "fim_de_fala_ms" to 1000L,
    "comando_reconhecido_ms" to 1350L,
    "pergunta_enviada_ms" to 1360L,
    "primeiro_som_ms" to 1960L,
  ))

  @Test fun asTresOrigensDoTtfaSaoDistintas() {
    assertEquals(960L, falada.ttfaFimDaFalaMs)
    assertEquals(610L, falada.ttfaReconhecidoMs)
    assertEquals(600L, falada.ttfaEnvioMs)
  }

  @Test fun digitadaSoTemOEnvio() {
    val digitada = MarcosDoApp(falado = false, marcos = mapOf("pergunta_enviada_ms" to 0L, "primeiro_som_ms" to 480L))
    assertEquals(480L, digitada.ttfaEnvioMs)
    assertNull(digitada.ttfaFimDaFalaMs)
    assertNull(digitada.ttfaReconhecidoMs)
  }

  @Test fun semPrimeiroSomNaoHaTtfa() {
    val calado = MarcosDoApp(falado = true, marcos = falada.marcos - "primeiro_som_ms")
    assertNull(calado.ttfaFimDaFalaMs)
    assertNull(calado.ttfaEnvioMs)
  }
}
