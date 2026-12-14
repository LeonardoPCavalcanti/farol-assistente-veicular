package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.protocolo.DoServidor
import br.ufrn.assistenteveicular.protocolo.Tempos
import br.ufrn.assistenteveicular.turno.Conversa
import br.ufrn.assistenteveicular.turno.Fase
import br.ufrn.assistenteveicular.turno.parciaisSemAudio
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertTrue
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Test

class ConversaTest {
  private fun audio(seq: Int) = DoServidor.Audio("t1", seq, 22050, ByteArray(2))

  // Medido no telefone em 14/12: "acendeu uma luz no painel", nova conversa e
  // "quem ganhou a copa de 2002" recebia de novo o pedido de descricao. Sem
  // id_sessao, o servidor usa o id da conexao, que e o da conversa anterior,
  // e a pendencia aberta nela continuava valendo.
  @Test fun novaConversaTemSessaoPropriaDiferenteDaAnterior() {
    val anterior = Conversa().aplicar(DoServidor.Sessao("da-conexao"))
    val nova = Conversa.nova { "s-nova" }
    assertEquals("s-nova", nova.idSessao)
    assertNotEquals(anterior.idSessao, nova.idSessao)
    assertEquals(emptyList<Any>(), nova.turnos)
  }

  @Test fun duasNovasConversasNaoDividemSessao() {
    val a = Conversa.nova()
    val b = Conversa.nova()
    assertNotEquals(a.idSessao, b.idSessao)
    // O servidor so aceita id com letras, digitos e _.:- ate 100 (entrada.js).
    assertTrue(Regex("^[A-Za-z0-9_.:-]{1,100}$").matches(a.idSessao!!))
  }

  @Test fun turnoNormalNaOrdemDoProtocolo() {
    var c = Conversa().comecar("t1", "luz do freio")
    c = c.aplicar(DoServidor.Sessao("s1"))
      .aplicar(DoServidor.Alerta("t1", "Pare em local seguro."))
      .aplicar(DoServidor.Parcial("t1", 1, "A luz vermelha"))
    assertEquals(Fase.RESPONDENDO, c.turnos[0].fase)
    assertEquals("A luz vermelha", c.turnos[0].textoVisivel)
    c = c.aplicar(DoServidor.Parcial("t1", 2, "indica freio."))
      .aplicar(DoServidor.Resposta("t1", "A luz vermelha indica freio.", "manual, pagina 129", "simbolos", 0.8))
      .aplicar(DoServidor.Fim("t1", false, Tempos(ttfaArtigoMs = 300.0)))
    val t = c.turnos[0]
    assertEquals("s1", c.idSessao)
    assertEquals(Fase.CONCLUIDO, t.fase)
    assertEquals("Pare em local seguro.", t.alerta)
    assertEquals("A luz vermelha indica freio.", t.textoVisivel)
    assertEquals("simbolos", t.dominio)
    assertNull(c.turnoVivo)
  }

  @Test fun interrompidoTerminaComoInterrompido() {
    val c = Conversa().comecar("t1", "x")
      .aplicar(DoServidor.Parcial("t1", 1, "Uma"))
      .aplicar(DoServidor.Resposta("t1", "Uma", null, null, null))
      .aplicar(DoServidor.Fim("t1", true, Tempos()))
    assertEquals(Fase.INTERROMPIDO, c.turnos[0].fase)
  }

  @Test fun erroSemIdTurnoNaoEncerraOTurnoVivo() {
    val c = Conversa().comecar("t1", "x").aplicar(DoServidor.Erro(null, "id repetido", "Pode repetir?"))
    assertEquals(Fase.PENSANDO, c.turnos[0].fase)
  }

  @Test fun erroComIdTurnoFalhaEGuardaAFala() {
    val c = Conversa().comecar("t1", "x").aplicar(DoServidor.Parcial("t1", 1, "Meia"))
      .aplicar(DoServidor.Erro("t1", "llm caiu", "Pode repetir?"))
    assertEquals(Fase.FALHOU, c.turnos[0].fase)
    assertEquals("Pode repetir?", c.turnos[0].falaDeErro)
    assertEquals("Meia", c.turnos[0].textoVisivel)
  }

  @Test fun mensagemDepoisDoFimOuDeOutroTurnoEIgnorada() {
    val fim = Conversa().comecar("t1", "x").aplicar(DoServidor.Fim("t1", false, Tempos()))
    assertSame(fim, fim.aplicar(DoServidor.Parcial("t1", 9, "tarde demais")))
    assertSame(fim, fim.aplicar(DoServidor.Parcial("outro", 1, "de outra conexao")))
  }

  @Test fun quedaDaConexaoFalhaSoOTurnoVivo() {
    val c = Conversa().comecar("t1", "a").aplicar(DoServidor.Fim("t1", false, Tempos()))
      .comecar("t2", "b").perderConexao("Pode repetir?")
    assertEquals(Fase.CONCLUIDO, c.turnos[0].fase)
    assertEquals(Fase.FALHOU, c.turnos[1].fase)
  }

  @Test fun fraseSemAudioDoServidorVaiParaOTtsNaOrdem() {
    // A voz do servidor falhou na frase 2: a 1 e a 3 tem audio, a 2 nao.
    val c = Conversa().comecar("t1", "x")
      .aplicar(DoServidor.Parcial("t1", 1, "um")).aplicar(audio(1))
      .aplicar(DoServidor.Parcial("t1", 2, "dois"))
      .aplicar(DoServidor.Parcial("t1", 3, "tres")).aplicar(audio(3))
    assertEquals(listOf(2 to "dois"), parciaisSemAudio(c.turnos[0]))
  }

  @Test fun fraseSemAudioVaiParaOTtsComOTextoFalado() {
    val c = Conversa().comecar("t1", "x")
      .aplicar(DoServidor.Parcial("t1", 1, "Nao achei.", falado = "Não achei."))
    assertEquals(listOf(1 to "Não achei."), parciaisSemAudio(c.turnos[0]))
    // Ate 27/11 a tela ficava com o texto em ASCII; passou a mostrar o falado.
    assertEquals("Não achei.", c.turnos[0].textoVisivel)
    assertEquals(listOf("Nao achei."), c.turnos[0].parciais)
  }

  // As constantes do servidor estao em ASCII ("Nao encontrei"). A voz ja lia a
  // versao com acento; a tela mostrava a sem, e era o que saia nas capturas.
  @Test fun aTelaMostraOTextoComAcentoQueOServidorManda() {
    val c = Conversa().comecar("t1", "x")
      .aplicar(DoServidor.Alerta("t1", "Nao prosseguir.", "Não prosseguir."))
      .aplicar(DoServidor.Parcial("t1", 1, "Nao encontrei.", "Não encontrei."))
    assertEquals("Não encontrei.", c.turnos[0].textoVisivel)
    assertEquals("Não prosseguir.", c.turnos[0].alertaVisivel)
    val d = c.aplicar(DoServidor.Resposta("t1", "Nao encontrei.", "recusa", null, null, null, "Não encontrei."))
    assertEquals("Não encontrei.", d.turnos[0].textoVisivel)
    // O texto como veio continua guardado: e o que o servidor grava e mede.
    assertEquals("Nao encontrei.", d.turnos[0].texto)
    assertEquals("Nao prosseguir.", d.turnos[0].alerta)
  }

  @Test fun servidorAntigoSemTextoFaladoMostraOTextoComoVeio() {
    val c = Conversa().comecar("t1", "x")
      .aplicar(DoServidor.Alerta("t1", "Pare."))
      .aplicar(DoServidor.Parcial("t1", 1, "Uma frase."))
      .aplicar(DoServidor.Resposta("t1", "Uma frase.", null, null, null))
    assertEquals("Uma frase.", c.turnos[0].textoVisivel)
    assertEquals("Pare.", c.turnos[0].alertaVisivel)
  }

  @Test fun aFalaDeErroVaiComAcentoParaATelaEParaAVoz() {
    val c = Conversa().comecar("t1", "x").aplicar(DoServidor.Erro("t1", "x", "Nao consegui responder.", "Não consegui responder."))
    assertEquals("Não consegui responder.", c.turnos[0].falaDeErro)
  }
}
