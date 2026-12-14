package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.oculos.Aparelho
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos
import br.ufrn.assistenteveicular.oculos.avaliar
import org.junit.Assert.assertEquals
import org.junit.Test

class OculosTest {
  private fun som(nome: String) = Aparelho(nome, microfone = false)
  private fun mic(nome: String) = Aparelho(nome, microfone = true)

  @Test fun bluetoothDesligadoVenceQualquerRota() {
    assertEquals(EstadoDosOculos.BluetoothDesligado, avaliar(false, listOf(som("Ray-Ban Meta 0A3F"))))
  }

  @Test fun semRotaBluetoothNaoHaOculos() {
    assertEquals(EstadoDosOculos.NaoConectados, avaliar(true, emptyList()))
  }

  @Test fun oculosComMicrofoneJuntandoAsRotasPeloNome() {
    val rotas = listOf(som("Ray-Ban Meta 0A3F"), mic("Ray-Ban Meta 0A3F"))
    assertEquals(EstadoDosOculos.Conectados("Ray-Ban Meta 0A3F", microfone = true), avaliar(true, rotas))
  }

  @Test fun soOSomSemOPerfilDeChamada() {
    assertEquals(EstadoDosOculos.Conectados("Oakley Meta HSTN", microfone = false), avaliar(true, listOf(som("Oakley Meta HSTN"))))
  }

  @Test fun osOculosTemPreferenciaSobreOutroFone() {
    val rotas = listOf(som("JBL Tune 510BT"), som("Ray-Ban Meta 0A3F"))
    assertEquals(EstadoDosOculos.Conectados("Ray-Ban Meta 0A3F", microfone = false), avaliar(true, rotas))
  }

  // "meta" dentro de outra palavra nao e a marca.
  @Test fun metaSoComoPalavraInteira() {
    assertEquals(EstadoDosOculos.OutroFone("Metal Box"), avaliar(true, listOf(som("Metal Box"))))
  }

  @Test fun aparelhoSemNomeContaComoFone() {
    assertEquals(EstadoDosOculos.OutroFone("Aparelho Bluetooth"), avaliar(true, listOf(som(""))))
  }
}
