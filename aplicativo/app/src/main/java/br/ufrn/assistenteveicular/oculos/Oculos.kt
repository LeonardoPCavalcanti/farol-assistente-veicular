package br.ufrn.assistenteveicular.oculos

import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageManager
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow

/*
 * Os oculos vistos pelo telefone, sem o DAT (06/11/2026). O que da para saber
 * sem permissao nova: se o Bluetooth esta ligado e quais aparelhos Bluetooth o
 * Android oferece como rota de audio. Os Ray-Ban Meta aparecem como fone (A2DP,
 * a resposta sai por eles) e como headset de chamada (HFP/SCO, o microfone
 * deles). Isso prova a conexao Bluetooth, nao uma sessao do DAT: a tela diz
 * exatamente isso e nada alem.
 */

const val PACOTE_META_AI = "com.facebook.stella"

/** Uma rota de audio Bluetooth como o AudioManager mostra. */
data class Aparelho(val nome: String, val microfone: Boolean)

sealed interface EstadoDosOculos {
  data object BluetoothDesligado : EstadoDosOculos
  data object NaoConectados : EstadoDosOculos
  /** Ha um fone Bluetooth, mas pelo nome nao sao os oculos. */
  data class OutroFone(val nome: String) : EstadoDosOculos
  data class Conectados(val nome: String, val microfone: Boolean) : EstadoDosOculos
}

// Os nomes de fabrica: "Ray-Ban Meta 0A3F", "Oakley Meta HSTN". "meta" so vale
// como palavra inteira, senao "Metal Box" vira oculos.
private val NOME_DOS_OCULOS = Regex("""\b(ray[- ]?ban|meta|oakley)\b""", RegexOption.IGNORE_CASE)

fun pareceOculosDaMeta(nome: String) = NOME_DOS_OCULOS.containsMatchIn(nome)

/**
 * Decide o estado a partir do que o Android mostra. O mesmo aparelho vem em
 * varias rotas (A2DP para som, SCO de entrada e de saida): junta pelo nome.
 */
fun avaliar(bluetoothLigado: Boolean, aparelhos: List<Aparelho>): EstadoDosOculos {
  if (!bluetoothLigado) return EstadoDosOculos.BluetoothDesligado
  val porNome = aparelhos.groupBy { it.nome.trim().ifEmpty { "Aparelho Bluetooth" } }
  porNome.entries.firstOrNull { pareceOculosDaMeta(it.key) }?.let { (nome, rotas) ->
    return EstadoDosOculos.Conectados(nome, microfone = rotas.any { it.microfone })
  }
  return porNome.keys.firstOrNull()?.let { EstadoDosOculos.OutroFone(it) } ?: EstadoDosOculos.NaoConectados
}

private val TIPOS_BLUETOOTH = setOf(
  AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
  AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
  AudioDeviceInfo.TYPE_BLE_HEADSET,
  AudioDeviceInfo.TYPE_BLE_SPEAKER,
)

class DetectorDeOculos(private val contexto: Context) {
  private val audio = contexto.getSystemService(AudioManager::class.java)
  private val adaptador = contexto.getSystemService(BluetoothManager::class.java)?.adapter

  private val _estado = MutableStateFlow<EstadoDosOculos>(EstadoDosOculos.NaoConectados)
  val estado: StateFlow<EstadoDosOculos> = _estado
  private val _metaAi = MutableStateFlow(false)
  val metaAiInstalado: StateFlow<Boolean> = _metaAi

  private val aoMudarRota = object : AudioDeviceCallback() {
    override fun onAudioDevicesAdded(novos: Array<out AudioDeviceInfo>) = atualizar()
    override fun onAudioDevicesRemoved(saiu: Array<out AudioDeviceInfo>) = atualizar()
  }
  // Ligar o Bluetooth sem fone por perto nao muda rota nenhuma: so este aviso conta.
  private val aoMudarBluetooth = object : BroadcastReceiver() {
    override fun onReceive(c: Context, i: Intent) = atualizar()
  }

  fun ligar() {
    // O registro ja chama onAudioDevicesAdded com o que existe agora.
    audio.registerAudioDeviceCallback(aoMudarRota, Handler(Looper.getMainLooper()))
    ContextCompat.registerReceiver(
      contexto, aoMudarBluetooth, IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED), ContextCompat.RECEIVER_NOT_EXPORTED,
    )
    atualizar()
  }

  fun desligar() {
    audio.unregisterAudioDeviceCallback(aoMudarRota)
    contexto.unregisterReceiver(aoMudarBluetooth)
  }

  /** Le tudo de novo. A tela chama ao voltar de outro app (Ajustes, Meta AI). */
  fun atualizar() {
    val aparelhos = audio.getDevices(AudioManager.GET_DEVICES_ALL)
      .filter { it.type in TIPOS_BLUETOOTH }
      .map { Aparelho(it.productName?.toString().orEmpty(), microfone = it.isSource) }
    _estado.value = avaliar(bluetoothLigado(), aparelhos)
    _metaAi.value = instalado(PACOTE_META_AI)
  }

  // Sem adaptador (emulador) ou sem resposta, vale o que as rotas disserem.
  private fun bluetoothLigado() = try {
    adaptador?.isEnabled ?: true
  } catch (_: SecurityException) {
    true
  }

  private fun instalado(pacote: String) = try {
    contexto.packageManager.getPackageInfo(pacote, 0)
    true
  } catch (_: PackageManager.NameNotFoundException) {
    false
  }
}
