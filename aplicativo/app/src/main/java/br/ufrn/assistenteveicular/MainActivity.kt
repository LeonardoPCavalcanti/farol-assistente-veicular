package br.ufrn.assistenteveicular

import android.Manifest
import android.content.pm.PackageManager
import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.result.contract.ActivityResultContracts
import androidx.activity.viewModels
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import br.ufrn.assistenteveicular.voz.OrigemDaVoz
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.voiceinvocations.isVoiceInvocationsIntent
import kotlinx.coroutines.launch
import br.ufrn.assistenteveicular.turno.Assistente
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import br.ufrn.assistenteveicular.ui.TelaEntrar
import br.ufrn.assistenteveicular.ui.TelaPrincipal
import br.ufrn.assistenteveicular.ui.TemaAssistente
import br.ufrn.assistenteveicular.ui.Tutorial
import androidx.lifecycle.compose.collectAsStateWithLifecycle

class MainActivity : ComponentActivity() {
  private val assistente: Assistente by viewModels()
  private var depoisDaPermissao: (() -> Unit)? = null

  private val pedido = registerForActivityResult(ActivityResultContracts.RequestPermission()) { concedida ->
    // Negada, o toque nao pode terminar em silencio: o motorista ouve por que
    // nada foi ouvido.
    if (concedida) depoisDaPermissao?.invoke() else assistente.semMicrofone()
    depoisDaPermissao = null
  }

  // Oculos de verdade: Bluetooth antes do initialize do DAT (#92), e SCAN junto,
  // que sem ela a deteccao falha calada (#130).
  private val pedidoDoBluetooth = registerForActivityResult(ActivityResultContracts.RequestMultiplePermissions()) { r ->
    if (r.values.all { it }) depoisDoBluetooth() else {
      depoisDaPermissao = null
      assistente.avisarOculos("Sem a permissão de Bluetooth o app não acha os óculos.")
    }
  }
  // O microfone dos oculos e liberado no app Meta AI, nao no Android.
  private val pedidoDoMicrofoneDosOculos = registerForActivityResult(Wearables.RequestPermissionContract()) { r ->
    val acao = depoisDaPermissao
    depoisDaPermissao = null
    r.onSuccess { s -> if (s == PermissionStatus.Granted) acao?.invoke() else assistente.avisarOculos(MICROFONE_DOS_OCULOS) }
      .onFailure { _, _ -> assistente.avisarOculos(MICROFONE_DOS_OCULOS) }
  }

  override fun onCreate(savedInstanceState: Bundle?) {
    super.onCreate(savedInstanceState)
    // Fundo escuro: icones claros nas barras do sistema.
    enableEdgeToEdge(
      statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
      navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
    )
    // Lancamento por voz: a frio chega aqui, a quente em onNewIntent. O
    // validador e o do SDK; os extras do Intent nao sao lidos a mao.
    lifecycleScope.launch { assistente.pedidosDeOuvir.collect { comMicrofone { assistente.ouvirSePronto() } } }
    if (savedInstanceState == null && isVoiceInvocationsIntent(intent)) assistente.lancadoPorVoz()
    setContent {
      TemaAssistente {
        // Sem ter entrado, a primeira tela pede o servidor (TelaEntrar).
        val entrou by assistente.entrou.collectAsStateWithLifecycle()
        // Na primeira vez o passo a passo abre sozinho, por cima das duas telas.
        var tutorial by rememberSaveable { mutableStateOf(!assistente.tutorialVisto) }
        val abrirTutorial = { tutorial = true }
        Box {
          Crossfade(entrou, animationSpec = tween(450), label = "entrada") { dentro ->
            if (dentro) TelaPrincipal(assistente, pedirMicrofone = ::comMicrofone, abrirTutorial = abrirTutorial)
            else TelaEntrar(assistente, abrirTutorial = abrirTutorial)
          }
          AnimatedVisibility(tutorial, enter = fadeIn(tween(250)), exit = fadeOut(tween(200))) {
            Tutorial(assistente, aoFechar = { tutorial = false; assistente.marcarTutorialVisto() })
          }
        }
      }
    }
  }

  override fun onNewIntent(intent: Intent) {
    super.onNewIntent(intent)
    setIntent(intent)
    if (isVoiceInvocationsIntent(intent)) assistente.lancadoPorVoz()
  }

  // O microfone so e pedido no primeiro toque no microfone, quando o motivo e obvio.
  private fun comMicrofone(acao: () -> Unit) {
    if (assistente.ajustes.value.origemDaVoz == OrigemDaVoz.OCULOS) {
      depoisDaPermissao = acao
      val faltam = BLUETOOTH.filter { ContextCompat.checkSelfPermission(this, it) != PackageManager.PERMISSION_GRANTED }
      if (faltam.isEmpty()) depoisDoBluetooth() else pedidoDoBluetooth.launch(faltam.toTypedArray())
      return
    }
    if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
      acao()
    } else {
      depoisDaPermissao = acao
      pedido.launch(Manifest.permission.RECORD_AUDIO)
    }
  }

  private fun depoisDoBluetooth() {
    val sessao = assistente.sessaoDosOculos ?: return
    sessao.ligar()
    if (!sessao.registrado) {
      // Volta pelo farol:// quando o motorista conectar no Meta AI; o proximo
      // toque segue daqui.
      depoisDaPermissao = null
      sessao.registrar(this)
      return
    }
    lifecycleScope.launch {
      if (sessao.microfoneLiberado()) { depoisDaPermissao?.invoke(); depoisDaPermissao = null }
      else pedidoDoMicrofoneDosOculos.launch(Permission.MICROPHONE)
    }
  }

  private companion object {
    val BLUETOOTH = listOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN)
    const val MICROFONE_DOS_OCULOS = "O microfone dos óculos não foi liberado no app Meta AI."
  }
}
