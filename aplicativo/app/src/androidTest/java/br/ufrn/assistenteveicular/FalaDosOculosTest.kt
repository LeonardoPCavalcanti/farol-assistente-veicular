package br.ufrn.assistenteveicular

import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import br.ufrn.assistenteveicular.oculos.SessaoDosOculos
import br.ufrn.assistenteveicular.voz.EntradaDeVoz
import br.ufrn.assistenteveicular.voz.FalaDosOculos
import com.meta.wearable.dat.mockdevice.api.speech.MockSpeechKit
import com.meta.wearable.dat.mockdevice.api.speech.MockSpeechSource
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/*
 * O Speech do DAT de verdade (1.0.1), com o MockDeviceKit no lugar dos oculos
 * e as transcricoes injetadas. Prova o caminho sessao -> addSpeech -> start ->
 * transcricoes -> Ouvinte sem hardware (B2 do kanban). Roda no emulador:
 * ./gradlew connectedDebugAndroidTest.
 */
@RunWith(AndroidJUnit4::class)
class FalaDosOculosTest {
  private val contexto = InstrumentationRegistry.getInstrumentation().targetContext
  private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main)
  private val sessao = SessaoDosOculos(contexto, escopo, simulados = true)
  private val fala = FalaDosOculos(sessao, escopo)

  @After fun fechar() = runBlocking {
    withContext(Dispatchers.Main) { fala.fechar(); sessao.desligar() }
    escopo.cancel()
  }

  private suspend fun ouvirUmaVez(kit: () -> MockSpeechKit, falar: suspend (MockSpeechKit) -> Unit): String {
    val fim = CompletableDeferred<String>()
    withContext(Dispatchers.Main) {
      fala.ouvir(object : EntradaDeVoz.Ouvinte {
        override fun reconheceu(texto: String, confianca: Float?) { fim.complete("$texto:$confianca") }
        override fun falhou(motivo: String) { fim.complete("falhou:$motivo") }
      })
    }
    // Se o turno fechou antes de ouvir (a pergunta velha reenviada), o que
    // chegou vai para a assercao: falha por comparacao, nao por espera.
    withTimeout(20_000) { while (!kit().isListening && !fim.isCompleted) delay(50) }
    if (!fim.isCompleted) falar(kit())
    return withTimeout(10_000) { fim.await() }
  }

  @Test fun doisTurnosPeloSpeechDosOculosSimulados() = runBlocking {
    withContext(Dispatchers.Main) { sessao.ligar() }
    val kit = { sessao.oculosSimulados!!.services.speech }
    kit().setTranscriptionSource(MockSpeechSource.INJECTED)

    val primeiro = ouvirUmaVez(kit) {
      it.simulateTranscription("qual a pressão", false, -1f)
      it.simulateTranscription("qual a pressão dos pneus", true, 0.9f)
    }
    assertEquals("qual a pressão dos pneus:0.9", primeiro)

    // O StateFlow das transcricoes ainda guarda a final do primeiro turno:
    // o segundo nao pode receber a pergunta velha.
    val segundo = ouvirUmaVez(kit) { it.simulateTranscription("luz do óleo acesa", true, 0.8f) }
    assertEquals("luz do óleo acesa:0.8", segundo)
  }
}
