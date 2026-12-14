package br.ufrn.assistenteveicular

import android.util.Log
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import br.ufrn.assistenteveicular.oculos.SessaoDosOculos
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test
import org.junit.runner.RunWith

/*
 * Lancamento por voz com o MockVoiceInvocationKit do DAT 1.0.1: um LaunchApp
 * vira um pedido de ouvir, e o Intent do mesmo lancamento, chegando logo
 * depois (#209: cerca de 50 ms), nao vira um segundo.
 */
@RunWith(AndroidJUnit4::class)
class InvocacaoPorVozTest {
  private val contexto = InstrumentationRegistry.getInstrumentation().targetContext
  private val escopo = CoroutineScope(SupervisorJob() + Dispatchers.Main)
  private val sessao = SessaoDosOculos(contexto, escopo, simulados = true)

  @After fun fechar() = runBlocking {
    withContext(Dispatchers.Main) { sessao.desligar() }
    escopo.cancel()
  }

  @Test fun launchAppEIntentDoMesmoLancamento_umPedidoSo() = runBlocking {
    var pedidos = 0
    withContext(Dispatchers.Main) {
      escopo.launch { sessao.lancamentos.collect { pedidos++ } }
      sessao.ligar()
    }
    val kit = sessao.oculosSimulados!!.services.voiceInvocation
    withTimeout(20_000) { while (!kit.hasConnectedApps()) delay(50) }
    Log.i("InvocacaoPorVozTest", "simulateLaunchAppAction: ${kit.simulateLaunchAppAction()}")
    withTimeout(10_000) { while (pedidos == 0) delay(20) }
    withContext(Dispatchers.Main) { sessao.lancadoPeloIntent() }
    delay(300)
    assertEquals(1, pedidos)
  }
}
