package br.ufrn.assistenteveicular.ui

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.os.Handler
import android.os.Looper
import android.view.PixelCopy
import androidx.activity.ComponentActivity
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.test.core.app.ApplicationProvider
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos
import br.ufrn.assistenteveicular.turno.Assistente
import java.io.File
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.Shadows.shadowOf
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * Desenha as telas do aplicativo na JVM e grava os PNG em build/telas, para
 * ver a UI sem aparelho. Nao confere pixel nenhum: e um instrumento para olhar.
 * So roda quando pedido (./gradlew testDebugUnitTest -Ptelas).
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(sdk = [35], qualifiers = "w412dp-h915dp-xxhdpi")
class TelasTest {
  @get:Rule val regra = createAndroidComposeRule<ComponentActivity>()

  private val app: Application get() = ApplicationProvider.getApplicationContext()

  @Before fun soQuandoPedido() {
    assumeTrue("telas: use -Ptelas", System.getProperty("telas") == "1")
    System.setProperty("robolectric.pixelCopyRenderMode", "hardware")
  }

  private fun gravar(nome: String, ms: Long = 4000) {
    // A cena da pista se monta em outra thread (rememberCena, Dispatchers.Default):
    // o relogio de teste anda sozinho e nao espera por ela. Alterna tempo real
    // e quadros, para a cena chegar antes da foto.
    repeat((ms / 100).toInt()) {
      Thread.sleep(100)
      shadowOf(Looper.getMainLooper()).idle()
      regra.mainClock.advanceTimeBy(100)
    }
    // A cena anda para sempre: a UI nunca fica ociosa, entao nada de
    // captureToImage (que espera o ocio). PixelCopy da janela, renderizada em
    // hardware: View.draw em bitmap e software e pula o desfoque (RenderEffect)
    // do vidro, que no aparelho existe.
    val janela = regra.activity.window
    val v = janela.decorView
    val img = Bitmap.createBitmap(v.width, v.height, Bitmap.Config.ARGB_8888)
    var copiou = -1
    PixelCopy.request(janela, img, { copiou = it }, Handler(Looper.getMainLooper()))
    shadowOf(Looper.getMainLooper()).idle()
    check(copiou == PixelCopy.SUCCESS) { "PixelCopy falhou: $copiou" }
    val pasta = File("build/telas").apply { mkdirs() }
    File(pasta, "$nome.png").outputStream().use { img.compress(Bitmap.CompressFormat.PNG, 100, it) }
  }

  private fun abrir(entrou: Boolean, conteudo: @androidx.compose.runtime.Composable (Assistente) -> Unit): Assistente {
    app.getSharedPreferences("ajustes", Context.MODE_PRIVATE).edit().clear()
      .apply { if (entrou) putBoolean("entrou", true).putString("endereco", "ws://192.168.0.20:8787") }.commit()
    val a = Assistente(app)
    regra.mainClock.autoAdvance = false
    regra.setContent { TemaAssistente { conteudo(a) } }
    return a
  }

  @Test fun entrada() {
    abrir(entrou = false) { TelaEntrar(it, abrirTutorial = {}) }
    gravar("entrada")
  }

  @Test fun entradaRecusada() {
    val a = abrir(entrou = false) { TelaEntrar(it, abrirTutorial = {}) }
    a.entrar("servidor sem esquema", "")
    gravar("entrada-recusada")
  }

  @Test fun principal() {
    abrir(entrou = true) { TelaPrincipal(it, pedirMicrofone = {}, abrirTutorial = {}) }
    gravar("principal")
  }

  // setContent so vale uma vez por teste: um teste por passo.
  private fun passo(n: Int) {
    abrir(entrou = false) { Tutorial(it, aoFechar = {}, passoInicial = n - 1) }
    gravar("tutorial-$n", ms = 1500)
  }
  @Test fun tutorial1() = passo(1)
  @Test fun tutorial3() = passo(3)
  @Test fun tutorial6() = passo(6)
  @Test fun tutorial8() = passo(8)

  // O painel com os oculos que o Robolectric nao tem: o estado vem pronto.
  @Test fun painelDosOculos() {
    abrir(entrou = true) {
      Box(Modifier.fillMaxSize().background(Cores.casco)) {
        PainelDosOculos(EstadoDosOculos.Conectados("Ray-Ban Meta 0A3F", microfone = true), metaAi = true, aoPassoAPasso = {})
      }
    }
    gravar("oculos-conectados", ms = 1000)
  }
}
