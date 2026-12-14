package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.turno.telemetriaPronta
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class TelemetriaProntaTest {
  private val semSom = mapOf("pergunta_enviada_ms" to 0L, "primeira_parcial_ms" to 81L)
  private val comSilencio = semSom + mapOf("primeiro_som_ms" to 466L, "silencio_ms" to 9000L)

  @Test fun turnoRapidoEsperaAFalaPedidaSilenciar() {
    // O caso do aparelho em 26/11: o fim chega em 7 ms e a voz so soa em 466 ms.
    assertFalse(telemetriaPronta(vivo = false, enviada = false, falaPedida = true, marcos = semSom))
  }

  @Test fun saiQuandoAFalaSilenciou() {
    assertTrue(telemetriaPronta(vivo = false, enviada = false, falaPedida = true, marcos = comSilencio))
  }

  @Test fun semFalaPedidaSaiNoFimDoTurno() {
    assertTrue(telemetriaPronta(vivo = false, enviada = false, falaPedida = false, marcos = semSom))
  }

  @Test fun turnoVivoOuJaEnviadoNaoSai() {
    assertFalse(telemetriaPronta(vivo = true, enviada = false, falaPedida = false, marcos = comSilencio))
    assertFalse(telemetriaPronta(vivo = false, enviada = true, falaPedida = false, marcos = comSilencio))
  }
}
