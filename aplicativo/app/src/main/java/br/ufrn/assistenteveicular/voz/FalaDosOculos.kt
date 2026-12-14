package br.ufrn.assistenteveicular.voz

import android.os.SystemClock
import android.util.Log
import br.ufrn.assistenteveicular.oculos.SessaoDosOculos
import com.meta.wearable.dat.speech.Speech
import com.meta.wearable.dat.speech.types.SpeechError
import com.meta.wearable.dat.speech.types.SpeechState
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.drop
import kotlinx.coroutines.flow.filterNotNull
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull

/**
 * EntradaDeVoz pelo Speech do DAT: o reconhecimento roda nos oculos e chega
 * texto, sem audio no telefone. A traducao para o Ouvinte fica no LeitorDaFala.
 *
 * Duas armadilhas do Speech, as duas de StateFlow:
 * - `transcriptions` guarda a ultima transcricao. Quem coleta de novo recebe
 *   na hora a final do turno anterior, e reenviaria a pergunta velha. Por
 *   isso cada coleta pula o valor atual (drop(1)).
 * - o estado pode ir para STOPPED por inatividade sem erro nenhum. STOPPED
 *   depois de ter comecado encerra a escuta pelo LeitorDaFala.parou().
 *
 * E uma do proprio Speech, medida no emulador com o MockDeviceKit (06/11): a
 * final nao encerra a escuta. O estado fica em STARTED, os oculos continuam
 * ouvindo, e um segundo start() volta INVALID_STATE. Entao cada escuta para o
 * Speech quando termina: o microfone dos oculos nao fica aberto enquanto o
 * assistente fala (a resposta nao vira pergunta), e a proxima espera STOPPED
 * antes de start().
 *
 * Idioma: o Speech segue o idioma do Meta AI e nao tem campo de locale
 * (discussao #209, 23/10 e 29/10). Com o Meta AI em ingles, portugues nao
 * passa por aqui: vai pelo telefone (ReconhecedorAndroid) ou pela perna HFP.
 */
class FalaDosOculos(
  private val sessao: SessaoDosOculos,
  private val escopo: CoroutineScope,
) : EntradaDeVoz {
  private var leitor: LeitorDaFala? = null
  private var fala: Speech? = null
  private val trabalhos = mutableListOf<Job>()

  override fun ouvir(ouvinte: EntradaDeVoz.Ouvinte) {
    encerrarColetas()
    // Terminou (reconheceu ou falhou): para o Speech, que sozinho seguiria ouvindo.
    val aoTerminar = object : EntradaDeVoz.Ouvinte by ouvinte {
      override fun reconheceu(texto: String, confianca: Float?) { fala?.stop(); ouvinte.reconheceu(texto, confianca) }
      override fun falhou(motivo: String) { fala?.stop(); ouvinte.falhou(motivo) }
    }
    val l = LeitorDaFala(aoTerminar) { SystemClock.elapsedRealtime() }
    leitor = l
    trabalhos += escopo.launch {
      val f = sessao.speech().getOrElse { l.falhou(it.message ?: FALHA); return@launch }
      if (l.terminou) return@launch
      fala = f
      if (f.state.value != SpeechState.STOPPED) {
        f.stop()
        withTimeoutOrNull(ESPERA_PARAR_MS) { f.state.first { it == SpeechState.STOPPED } }
      }
      if (l.terminou) return@launch
      trabalhos += launch { f.transcriptions.drop(1).filterNotNull().collect { l.transcricao(it.text, it.isFinal, it.confidence) } }
      trabalhos += launch {
        f.errors.drop(1).filterNotNull().collect {
          Log.w(TAG, "speech: erro ${it.name} no estado ${f.state.value}: ${f.errorDetails.value}")
          l.falhou(fraseDoSpeech(it))
        }
      }
      trabalhos += launch {
        var comecou = false
        f.state.collect { e ->
          when (e) {
            SpeechState.STARTING, SpeechState.STARTED -> comecou = true
            SpeechState.STOPPED -> if (comecou) l.parou()
            SpeechState.STOPPING -> {}
          }
        }
      }
      f.start().onFailure { erro, _ ->
        Log.w(TAG, "speech: start recusado, ${erro.name} no estado ${f.state.value}")
        l.falhou(fraseDoSpeech(erro))
      }
    }
  }

  override fun parar() {
    leitor?.pedirParada()
    fala?.stop()
  }

  override fun cancelar() {
    leitor?.cancelar()
    fala?.stop()
    encerrarColetas()
  }

  override fun fechar() {
    cancelar()
    fala = null
  }

  private fun encerrarColetas() {
    trabalhos.forEach { it.cancel() }
    trabalhos.clear()
  }

  private fun fraseDoSpeech(e: SpeechError) = when (e) {
    SpeechError.DEVICE_DISCONNECTED -> "Os óculos desconectaram. Confira o Bluetooth."
    SpeechError.ALREADY_LISTENING -> "Os óculos já estão ouvindo. Tente de novo."
    SpeechError.UNAVAILABLE -> "O reconhecimento de fala dos óculos não está disponível."
    SpeechError.INVALID_STATE, SpeechError.START_FAILED, SpeechError.UNEXPECTED_ERROR -> FALHA
  }

  private companion object {
    const val TAG = "FalaDosOculos"
    const val ESPERA_PARAR_MS = 3_000L
    const val FALHA = "O microfone dos óculos falhou. Toque e fale de novo."
  }
}
