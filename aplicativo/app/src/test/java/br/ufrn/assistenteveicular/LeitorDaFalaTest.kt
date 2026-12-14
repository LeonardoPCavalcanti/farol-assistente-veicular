package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.voz.EntradaDeVoz
import br.ufrn.assistenteveicular.voz.LeitorDaFala
import org.junit.Assert.assertEquals
import org.junit.Test

class LeitorDaFalaTest {
  private val eventos = mutableListOf<String>()
  private var agora = 100L
  private val ouvinte = object : EntradaDeVoz.Ouvinte {
    override fun comecouAFalar(emMs: Long) { eventos += "comecou@$emMs" }
    override fun parcial(texto: String) { eventos += "parcial:$texto" }
    override fun terminouDeFalar(emMs: Long) { eventos += "terminou@$emMs" }
    override fun reconheceu(texto: String, confianca: Float?) { eventos += "reconheceu:$texto:$confianca" }
    override fun falhou(motivo: String) { eventos += "falhou:$motivo" }
  }
  private val leitor = LeitorDaFala(ouvinte) { agora }

  @Test fun turnoComum_inicioNaPrimeiraParcialEFimNaFinal() {
    leitor.transcricao("", false, -1f)
    agora = 300; leitor.transcricao("qual a pressão", false, -1f)
    agora = 900; leitor.transcricao(" qual a pressão dos pneus ", true, 0.9f)
    assertEquals(
      listOf("comecou@300", "parcial:qual a pressão", "terminou@900", "reconheceu:qual a pressão dos pneus:0.9"),
      eventos,
    )
  }

  @Test fun confiancaMenosUm_viraNula() {
    leitor.transcricao("luz do óleo", true, -1f)
    assertEquals("reconheceu:luz do óleo:null", eventos.last())
  }

  @Test fun finalVazia_avisaEmVezDeCalar() {
    leitor.transcricao("  ", true, 0.5f)
    assertEquals("falhou:${LeitorDaFala.NAO_OUVI}", eventos.last())
  }

  @Test fun paradaPorInatividade_semPedido_avisa() {
    leitor.transcricao("qual", false, -1f)
    leitor.parou()
    assertEquals("falhou:${LeitorDaFala.NAO_OUVI}", eventos.last())
  }

  @Test fun paradaPedida_entregaAUltimaParcial() {
    leitor.transcricao("calibragem do pneu", false, -1f)
    leitor.pedirParada()
    agora = 500; leitor.parou()
    assertEquals(listOf("terminou@500", "reconheceu:calibragem do pneu:null"), eventos.takeLast(2))
  }

  @Test fun terminaUmaVezSo_eventosTardiosSaoIgnorados() {
    leitor.transcricao("freio", true, 0.8f)
    leitor.parou()
    leitor.falhou("tarde")
    leitor.transcricao("outra", true, 0.8f)
    assertEquals(1, eventos.count { it.startsWith("reconheceu") || it.startsWith("falhou") })
  }

  @Test fun cancelado_nadaChegaAoOuvinte() {
    leitor.cancelar()
    leitor.transcricao("freio", true, 0.8f)
    leitor.parou()
    assertEquals(emptyList<String>(), eventos)
  }
}
