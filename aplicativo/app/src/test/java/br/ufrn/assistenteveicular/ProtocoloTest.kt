package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.protocolo.DoServidor
import br.ufrn.assistenteveicular.protocolo.FALA_DE_ERRO
import br.ufrn.assistenteveicular.protocolo.Protocolo
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64

// Quadros copiados do que o servidor manda de verdade (README, protocolo v1,
// e o /monitor numa conversa real de 29/10).
class ProtocoloTest {
  private fun ler(s: String) = Protocolo.ler(s) { Base64.getDecoder().decode(it) }

  @Test fun parcialRespostaEFim() {
    assertEquals(DoServidor.Parcial("t1", 2, "Calibre a frio."), ler("""{"tipo":"parcial","id_turno":"t1","seq":2,"texto":"Calibre a frio."}"""))
    val r = ler("""{"tipo":"resposta","id_turno":"t1","texto":"A","fonte":"manual, pagina 129","dominio":"simbolos","confianca":0.81,"id_sessao":"s"}""") as DoServidor.Resposta
    assertEquals("manual, pagina 129", r.fonte)
    assertEquals("simbolos", r.dominio)
    assertEquals(0.81, r.confianca!!, 1e-9)
    val f = ler("""{"tipo":"fim","id_turno":"t1","interrompido":false,"telemetria":{"ttfa_artigo_ms":342.5,"asr_ms":null,"roteador_ms":5}}""") as DoServidor.Fim
    assertFalse(f.interrompido)
    assertEquals(342.5, f.tempos.ttfaArtigoMs!!, 1e-9)
    assertNull(f.tempos.asrMs)
    assertEquals(5.0, f.tempos.roteadorMs!!, 1e-9)
  }

  @Test fun textoFaladoVaiParaAVozETextoFicaNaTela() {
    // Quadros como o servidor manda desde 85b4f94.
    val p = ler("""{"tipo":"parcial","id_turno":"t1","seq":1,"texto":"Nao encontrei.","texto_falado":"Não encontrei."}""") as DoServidor.Parcial
    assertEquals("Nao encontrei.", p.texto)
    assertEquals("Não encontrei.", p.falado)
    val a = ler("""{"tipo":"alerta","id_turno":"t1","texto":"Nao prosseguir.","texto_falado":"Não prosseguir."}""") as DoServidor.Alerta
    assertEquals("Não prosseguir.", a.falado)
    val e = ler("""{"tipo":"erro","id_turno":"t1","erro":"x","fala":"Nao consegui.","texto_falado":"Não consegui."}""") as DoServidor.Erro
    assertEquals("Nao consegui.", e.fala)
    assertEquals("Não consegui.", e.falado)
    // Sem o campo (servidor antigo, ou nada a trocar), a voz le o texto.
    assertEquals("Calibre a frio.", (ler("""{"tipo":"parcial","id_turno":"t1","seq":2,"texto":"Calibre a frio."}""") as DoServidor.Parcial).falado)
  }

  @Test fun rotuloOpcionalNaResposta() {
    val r = ler("""{"tipo":"resposta","id_turno":"t1","texto":"A","fonte":"f","dominio":"simbolos","rotulo":"Luz do painel","confianca":1}""") as DoServidor.Resposta
    assertEquals("Luz do painel", r.rotulo)
    assertNull((ler("""{"tipo":"resposta","id_turno":"t1","texto":"A","dominio":"simbolos"}""") as DoServidor.Resposta).rotulo)
  }

  @Test fun respostaInterrompidaTemCamposNulos() {
    val r = ler("""{"tipo":"resposta","id_turno":"t1","texto":"","fonte":null,"dominio":null,"confianca":null}""") as DoServidor.Resposta
    assertNull(r.fonte); assertNull(r.dominio); assertNull(r.confianca)
  }

  @Test fun audioPcmDecodificado() {
    val dados = Base64.getEncoder().encodeToString(byteArrayOf(1, 0, -1, 127))
    val a = ler("""{"tipo":"audio","id_turno":"t1","seq":1,"formato":{"codificacao":"pcm_s16le","taxa":22050,"canais":1},"dados":"$dados"}""") as DoServidor.Audio
    assertEquals(22050, a.taxa)
    assertEquals(4, a.pcm.size)
  }

  @Test fun audioDeOutroFormatoNaoToca() {
    assertTrue(ler("""{"tipo":"audio","id_turno":"t1","seq":1,"formato":{"codificacao":"mp3"},"dados":""}""") is DoServidor.Desconhecida)
  }

  @Test fun erroSemFalaUsaAFrasePadrao() {
    assertEquals(DoServidor.Erro(null, "json invalido", FALA_DE_ERRO), ler("""{"tipo":"erro","erro":"json invalido"}"""))
  }

  @Test fun quadroQuebradoOuDesconhecidoNaoDerruba() {
    assertTrue(ler("nao e json") is DoServidor.Desconhecida)
    assertEquals(DoServidor.Desconhecida("novo_tipo"), ler("""{"tipo":"novo_tipo"}"""))
    // Mensagem de turno sem id_turno nao e de turno nenhum.
    assertTrue(ler("""{"tipo":"parcial","seq":1,"texto":"x"}""") is DoServidor.Desconhecida)
  }

  @Test fun perguntaSoLevaCamposQueOServidorAceita() {
    val j = JSONObject(Protocolo.pergunta("oi", "app-1", null, "aplicativo", confiancaAsr = 1.5f, inicioDeFalaMs = -3, voz = true, fimDeFalaMs = -1))
    assertEquals("pergunta", j.getString("tipo"))
    assertEquals("aplicativo", j.getString("origem"))
    assertTrue(j.getBoolean("voz"))
    assertFalse(j.has("id_sessao"))
    assertFalse(j.has("confianca_asr"))
    assertFalse(j.has("inicio_de_fala_ms"))
    assertFalse(j.has("fim_de_fala_ms"))
    val ok = JSONObject(Protocolo.pergunta("oi", "app-1", "s1", "aplicativo", 0.9f, 1200, false, fimDeFalaMs = 350))
    assertEquals("s1", ok.getString("id_sessao"))
    assertEquals(1200, ok.getLong("inicio_de_fala_ms"))
    assertEquals(350L, ok.optLong("fim_de_fala_ms", -1))
    assertEquals(0.9, ok.getDouble("confianca_asr"), 1e-6)
  }

  @Test fun telemetriaRespeitaOTetoDe20Marcos() {
    val marcos = (1..25).associate { "m$it" to it.toLong() }
    val j = JSONObject(Protocolo.telemetria("t1", "s1", marcos))
    assertEquals(20, j.getJSONObject("marcos").length())
  }

  @Test fun respostaTrazOTextoComAcentoQuandoOServidorManda() {
    val r = ler("""{"tipo":"resposta","id_turno":"t1","texto":"Nao encontrei.","texto_falado":"Não encontrei."}""") as DoServidor.Resposta
    assertEquals("Nao encontrei.", r.texto)
    assertEquals("Não encontrei.", r.falado)
    val antigo = ler("""{"tipo":"resposta","id_turno":"t1","texto":"Nao encontrei."}""") as DoServidor.Resposta
    assertEquals("Nao encontrei.", antigo.falado)
  }
}
