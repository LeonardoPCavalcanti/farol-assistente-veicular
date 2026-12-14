package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.oculos.PortaoDoLancamento
import org.junit.Assert.assertEquals
import org.junit.Test

class PortaoDoLancamentoTest {
  private var agora = 10_000L
  private val portao = PortaoDoLancamento({ agora })

  @Test fun intentELaunchAppA50ms_comecaUmaVezSo() {
    val r = listOf(portao.chegou(), run { agora += 50; portao.chegou() })
    assertEquals(listOf(true, false), r)
  }

  @Test fun segundoPedidoDeVerdade_depoisDaJanela_comecaDeNovo() {
    portao.chegou()
    agora += PortaoDoLancamento.JANELA_MS + 1
    assertEquals(true, portao.chegou())
  }

  @Test fun rajadaDentroDaJanela_contaDoUltimo() {
    portao.chegou()
    agora += 1_000; portao.chegou()
    agora += 1_000
    // 2 s do primeiro, mas 1 s do ultimo: ainda e o mesmo lancamento.
    assertEquals(false, portao.chegou())
  }
}
