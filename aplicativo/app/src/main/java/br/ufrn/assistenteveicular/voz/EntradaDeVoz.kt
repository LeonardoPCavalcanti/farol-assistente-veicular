package br.ufrn.assistenteveicular.voz

import android.content.Context
import android.content.Intent
import android.os.Bundle
import android.os.SystemClock
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer

/**
 * Porta de entrada de voz. Hoje o microfone do telefone pelo reconhecedor do
 * Android; nos oculos, o Speech do DAT implementa esta mesma interface e o
 * resto do aplicativo nao muda.
 */
interface EntradaDeVoz {
  fun ouvir(ouvinte: Ouvinte)
  /** Para de ouvir e entrega o que entendeu. */
  fun parar()
  /** Para de ouvir e descarta: o motorista desistiu da pergunta. */
  fun cancelar()
  fun fechar()

  interface Ouvinte {
    /** Relogio monotonico (elapsedRealtime) de quando a fala comecou. */
    fun comecouAFalar(emMs: Long) {}
    fun nivel(rmsDb: Float) {}
    fun parcial(texto: String) {}
    fun terminouDeFalar(emMs: Long) {}
    fun reconheceu(texto: String, confianca: Float?) {}
    fun falhou(motivo: String) {}
  }
}

class ReconhecedorAndroid(private val contexto: Context) : EntradaDeVoz {
  private var reconhecedor: SpeechRecognizer? = null

  override fun ouvir(ouvinte: EntradaDeVoz.Ouvinte) {
    if (!SpeechRecognizer.isRecognitionAvailable(contexto)) {
      ouvinte.falhou("Este aparelho não tem reconhecimento de fala. Instale ou ative o app Google.")
      return
    }
    val r = reconhecedor ?: SpeechRecognizer.createSpeechRecognizer(contexto).also { reconhecedor = it }
    r.setRecognitionListener(object : RecognitionListener {
      override fun onReadyForSpeech(params: Bundle?) {}
      override fun onBeginningOfSpeech() = ouvinte.comecouAFalar(SystemClock.elapsedRealtime())
      override fun onRmsChanged(rmsdB: Float) = ouvinte.nivel(rmsdB)
      override fun onBufferReceived(buffer: ByteArray?) {}
      override fun onEndOfSpeech() = ouvinte.terminouDeFalar(SystemClock.elapsedRealtime())
      override fun onError(error: Int) = ouvinte.falhou(motivo(error))
      override fun onPartialResults(partialResults: Bundle?) {
        partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull()
          ?.takeIf { it.isNotBlank() }?.let(ouvinte::parcial)
      }
      override fun onResults(results: Bundle?) {
        val textos = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)
        val texto = textos?.firstOrNull()?.trim()
        if (texto.isNullOrEmpty()) { ouvinte.falhou(motivo(SpeechRecognizer.ERROR_NO_MATCH)); return }
        // A confianca so vem em alguns reconhecedores; -1 ou ausente vira nula.
        val conf = results.getFloatArray(SpeechRecognizer.CONFIDENCE_SCORES)?.firstOrNull()?.takeIf { it in 0f..1f }
        ouvinte.reconheceu(texto, conf)
      }
      override fun onEvent(eventType: Int, params: Bundle?) {}
    })
    r.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
      putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
      putExtra(RecognizerIntent.EXTRA_LANGUAGE, "pt-BR")
      putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
      putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
    })
  }

  override fun parar() { reconhecedor?.stopListening() }

  override fun cancelar() { reconhecedor?.cancel() }

  override fun fechar() {
    reconhecedor?.destroy()
    reconhecedor = null
  }

  // Frase para o motorista, nao codigo: a tela mostra e o TTS pode falar.
  private fun motivo(erro: Int) = when (erro) {
    SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> "Não ouvi nada. Toque e fale de novo."
    SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS -> "Preciso da permissão do microfone para ouvir."
    SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT -> "O reconhecimento de fala está sem internet."
    SpeechRecognizer.ERROR_RECOGNIZER_BUSY -> "O reconhecimento de fala está ocupado. Tente de novo."
    SpeechRecognizer.ERROR_AUDIO -> "O microfone não respondeu."
    else -> "O reconhecimento de fala falhou (código $erro). Tente de novo."
  }
}
