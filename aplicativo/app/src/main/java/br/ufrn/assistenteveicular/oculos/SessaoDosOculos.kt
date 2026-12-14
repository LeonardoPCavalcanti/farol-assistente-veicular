package br.ufrn.assistenteveicular.oculos

import android.app.Activity
import android.content.Context
import android.os.SystemClock
import android.util.Log
import com.meta.wearable.dat.core.Wearables
import com.meta.wearable.dat.core.selectors.AutoDeviceSelector
import com.meta.wearable.dat.core.session.DeviceSession
import com.meta.wearable.dat.core.session.DeviceSessionState
import com.meta.wearable.dat.core.types.Permission
import com.meta.wearable.dat.core.types.PermissionStatus
import com.meta.wearable.dat.core.types.RegistrationState
import com.meta.wearable.dat.core.voiceinvocations.VoiceInvocationsStream
import com.meta.wearable.dat.core.voiceinvocations.startVoiceInvocationsStream
import com.meta.wearable.dat.core.voiceinvocations.types.actions.LaunchApp
import com.meta.wearable.dat.mockdevice.MockDeviceKit
import com.meta.wearable.dat.mockdevice.api.GlassesModel
import com.meta.wearable.dat.mockdevice.api.MockDeviceKitConfig
import com.meta.wearable.dat.mockdevice.api.MockGlasses
import com.meta.wearable.dat.mockdevice.api.speech.MockSpeechSource
import com.meta.wearable.dat.speech.Speech
import com.meta.wearable.dat.speech.SpeechConfiguration
import com.meta.wearable.dat.speech.addSpeech
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/*
 * A sessao do DAT com os oculos (06/11/2026), na ordem que a documentacao e a
 * discussao #176 pedem: initialize depois da permissao de Bluetooth; registro
 * concluido; coletores de estado e erro antes de start(); capacidade (Speech)
 * so com a sessao em STARTED; e sessao nova depois de STOPPED, que e terminal.
 *
 * Simulados: o MockDeviceKit do proprio DAT faz o papel dos oculos (registro,
 * aparelho vestido, permissoes), e o Speech dele usa o reconhecedor do
 * telefone como se fosse o dos oculos. O caminho do codigo e o mesmo; o que
 * muda e quem transcreve. B2 do kanban: o turno inteiro sem hardware.
 */

/** Uma frase para o motorista, nunca o nome do enum (feedback: sempre dizer algo). */
sealed interface EstadoDaSessao {
  data object Desligada : EstadoDaSessao
  data object SemRegistro : EstadoDaSessao
  data object Conectando : EstadoDaSessao
  data object Pronta : EstadoDaSessao
  data class Falhou(val motivo: String) : EstadoDaSessao
}

private const val TAG = "SessaoDosOculos"
// #176: 15 s para a sessao responder ao start(); depois disso e falha.
private const val ESPERA_DA_SESSAO_MS = 15_000L

class SessaoDosOculos(
  private val contexto: Context,
  private val escopo: CoroutineScope,
  val simulados: Boolean,
) {
  private val _estado = MutableStateFlow<EstadoDaSessao>(EstadoDaSessao.Desligada)
  val estado: StateFlow<EstadoDaSessao> = _estado

  private var sessao: DeviceSession? = null
  private var fala: Speech? = null
  private var trabalhos = mutableListOf<Job>()
  private var mock: MockGlasses? = null
  private var ligada = false
  private var invocacoes: VoiceInvocationsStream? = null
  private val portao = PortaoDoLancamento({ SystemClock.elapsedRealtime() })
  private val _lancamentos = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
  /** "Hey Meta, open the Car Mentor app": um aviso por lancamento, ja sem o duplicado. */
  val lancamentos: SharedFlow<Unit> = _lancamentos

  /** O Intent que abriu ou trouxe a atividade era de invocacao por voz. */
  fun lancadoPeloIntent() { if (portao.chegou()) _lancamentos.tryEmit(Unit) }

  /** Liga o SDK uma vez. Nos oculos de verdade, so depois de BLUETOOTH_CONNECT concedida (#92). */
  fun ligar() {
    if (ligada) return
    ligada = true
    if (simulados) {
      val kit = MockDeviceKit.getInstance(contexto)
      // Ja registrado e com as permissoes do DAT: o mock nao tem o app Meta AI.
      if (!kit.isEnabled) kit.enable(MockDeviceKitConfig(initiallyRegistered = true, initialPermissionsGranted = true))
      val oculos = kit.pairedDevices.filterIsInstance<MockGlasses>().firstOrNull()
        ?: kit.pairGlasses(GlassesModel.RAYBAN_META).getOrNull()
      if (oculos == null) {
        _estado.value = EstadoDaSessao.Falhou("Os óculos simulados não puderam ser criados.")
        return
      }
      oculos.powerOn(); oculos.unfold(); oculos.don()
      oculos.services.speech.setLocale("pt-BR")
      oculos.services.speech.setTranscriptionSource(MockSpeechSource.LIVE_DEVICE_ASR)
      mock = oculos
    } else {
      Wearables.initialize(contexto).onFailure { erro, _ ->
        Log.w(TAG, "initialize: ${erro.description}")
      }
    }
    ouvirInvocacoes()
    trabalhos += escopo.launch {
      Wearables.registrationState.collect { r ->
        if (r != RegistrationState.REGISTERED && sessao == null) _estado.value = EstadoDaSessao.SemRegistro
        else if (r == RegistrationState.REGISTERED && _estado.value == EstadoDaSessao.SemRegistro) _estado.value = EstadoDaSessao.Desligada
      }
    }
  }

  /*
   * A stream e do Wearables, nao da sessao: nao precisa de sessao aberta e
   * comeca sozinha ao ser criada. Toda invocacao entregue e respondida uma vez
   * so, mesmo a duplicada; sem resposta, o Meta AI fica esperando e pode
   * mostrar a tela de reserva.
   */
  private fun ouvirInvocacoes() {
    val s = Wearables.startVoiceInvocationsStream(AutoDeviceSelector())
    invocacoes = s
    trabalhos += escopo.launch {
      s.invocations.collect { inv ->
        when (inv) {
          is LaunchApp -> {
            if (portao.chegou()) _lancamentos.tryEmit(Unit)
            val entregue = inv.responseHandle.sendSuccess(null)
            if (!entregue) Log.w(TAG, "invocacao: a resposta ao LaunchApp nao chegou ao Meta AI")
          }
          else -> Log.w(TAG, "invocacao de tipo desconhecido: ${inv::class.simpleName}")
        }
      }
    }
    trabalhos += escopo.launch { s.errors.collect { Log.w(TAG, "invocacao: ${it.name} ${it.description}") } }
  }

  /** Abre o app Meta AI para o motorista ligar este app aos oculos. */
  fun registrar(atividade: Activity) = Wearables.startRegistration(atividade)

  val registrado: Boolean get() = Wearables.registrationState.value == RegistrationState.REGISTERED

  /** O microfone dos oculos ja foi liberado no app Meta AI? Simulados: sempre. */
  suspend fun microfoneLiberado(): Boolean =
    Wearables.checkPermissionStatus(Permission.MICROPHONE).fold({ it == PermissionStatus.Granted }, { _, _ -> false })

  /** Os oculos simulados, para o teste injetar transcricoes. */
  val oculosSimulados: MockGlasses? get() = mock

  /**
   * O Speech pronto para ouvir: abre a sessao se preciso e espera STARTED.
   * Devolve a frase do problema quando nao der.
   */
  suspend fun speech(): Result<Speech> {
    fala?.let { if (sessao?.state?.value == DeviceSessionState.STARTED) return Result.success(it) }
    if (!registrado) return Result.failure(Problema("Conecte os óculos a este app no Meta AI (Ajustes)."))
    val s = sessao?.takeIf { it.state.value != DeviceSessionState.STOPPED } ?: abrirSessao().getOrElse { return Result.failure(it) }
    val estado = withTimeoutOrNull(ESPERA_DA_SESSAO_MS) {
      s.state.first { it == DeviceSessionState.STARTED || it == DeviceSessionState.STOPPED }
    }
    if (estado != DeviceSessionState.STARTED) {
      _estado.value = EstadoDaSessao.Falhou("Os óculos não responderam. Confira se estão no rosto e conectados.")
      return Result.failure(Problema("Os óculos não responderam. Confira se estão no rosto e conectados."))
    }
    return s.addSpeech(SpeechConfiguration()).fold(
      { f -> fala = f; _estado.value = EstadoDaSessao.Pronta; Result.success(f) },
      { erro, _ -> Result.failure(Problema("O microfone dos óculos não abriu (${erro.description}).")) },
    )
  }

  private fun abrirSessao(): Result<DeviceSession> = Wearables.createSession(AutoDeviceSelector()).fold(
    { s ->
      sessao = s
      fala = null
      _estado.value = EstadoDaSessao.Conectando
      // Coletores antes de start(): a transicao que acontecer antes nao se perde.
      trabalhos += escopo.launch {
        s.state.collect { e ->
          if (e == DeviceSessionState.STOPPED && sessao === s) {
            sessao = null
            fala = null
            if (_estado.value !is EstadoDaSessao.Falhou) _estado.value = EstadoDaSessao.Desligada
          }
        }
      }
      trabalhos += escopo.launch {
        s.errors.collect { erro ->
          Log.w(TAG, "sessao: ${erro.name} ${erro.description}")
          _estado.value = EstadoDaSessao.Falhou(fraseDoErro(erro.name))
        }
      }
      s.start()
      Result.success(s)
    },
    { erro, _ -> Result.failure(Problema(fraseDoErro(erro.name))) },
  )

  fun desligar() {
    trabalhos.forEach { it.cancel() }
    trabalhos.clear()
    // close() e terminal: coletores cancelados antes, como a documentacao pede.
    invocacoes?.close()
    invocacoes = null
    sessao?.stop()
    sessao = null
    fala = null
    if (simulados) MockDeviceKit.getInstance(contexto).disable()
    mock = null
    ligada = false
    _estado.value = EstadoDaSessao.Desligada
  }
}

class Problema(mensagem: String) : Exception(mensagem)

/**
 * O enum da sessao nao distingue causas (#130): oculos dobrados, permissao,
 * rota de audio e falha de plataforma dao a mesma frase. A frase diz o que o
 * motorista pode conferir, sem fingir que sabe qual foi.
 */
fun fraseDoErro(nome: String): String = when (nome) {
  "NO_ELIGIBLE_DEVICE", "DEVICE_DISCONNECTED", "SESSION_ENDED_BY_DEVICE" ->
    "Os óculos não estão disponíveis. Confira se estão ligados, no rosto e conectados ao telefone."
  "THERMAL_CRITICAL", "THERMAL_EMERGENCY" -> "Os óculos estão quentes demais. Espere esfriarem."
  "BATTERY_CRITICAL", "PEAK_POWER_SHUTDOWN" -> "A bateria dos óculos está no fim."
  "DAT_APP_ON_THE_GLASSES_UPDATE_REQUIRED", "INSUFFICIENT_SDK_VERSION" -> "Os óculos ou o app Meta AI precisam de atualização."
  "CAPABILITY_DENIED" -> "O microfone dos óculos não foi liberado no app Meta AI."
  else -> "Os óculos não responderam. Tente de novo."
}
