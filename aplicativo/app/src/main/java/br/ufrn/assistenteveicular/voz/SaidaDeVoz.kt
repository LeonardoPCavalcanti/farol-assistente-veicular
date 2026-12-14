package br.ufrn.assistenteveicular.voz

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTimestamp
import android.media.AudioTrack
import android.os.SystemClock
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.util.Log
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.delay
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.launch
import kotlinx.coroutines.withTimeoutOrNull
import java.util.Locale
import java.util.concurrent.ConcurrentHashMap

private const val TAG = "Farol/voz"
private const val TETO_DA_FRASE_MS = 30_000L
// Alem da duracao do audio escrito, quanto esperar a trilha terminar de tocar.
private const val FOLGA_DO_ESVAZIAR_MS = 1500

/**
 * Porta de saida de voz. Frases do TTS do aparelho e audio PCM do servidor
 * entram na mesma fila e tocam em ordem: uma frase nunca atropela a outra,
 * venha de onde vier. Nos oculos, o audio sai pelo Bluetooth sem mudar isto.
 */
interface SaidaDeVoz {
  fun falar(idTurno: String, texto: String)
  fun tocar(idTurno: String, pcm: ByteArray, taxa: Int)
  /** Para tudo agora: o motorista interrompeu ou comecou a falar. */
  fun calar()
  fun fechar()

  interface Ouvinte {
    /** Primeira amostra audivel do turno, no relogio monotonico. */
    fun comecouASoar(idTurno: String, emMs: Long) {}
    fun ficouEmSilencio(idTurno: String, emMs: Long) {}
    /** O aparelho nao tem TTS: as frases sem audio do servidor nao vao soar. */
    fun vozIndisponivel() {}
  }
}

/**
 * Quando o audio de cada turno comecou a sair de uma trilha PCM. Escrever no
 * AudioTrack nao e soar: o write so enche o buffer, e o primeiro quadro sai
 * depois. Cada turno guarda o quadro em que o audio dele comeca na trilha;
 * quando a posicao tocada passa dele, o instante do primeiro quadro e
 * recontado para tras a partir da leitura (posicao e instante da mesma
 * leitura), entao nao depende de quando a fila conferiu.
 */
class EsperaDoSom(private val taxa: Int) {
  private class Espera(val idTurno: String, val quadro: Long, val escritoEm: Long)
  private val esperas = ArrayDeque<Espera>()

  /** O audio do turno comeca no quadro [quadro] da trilha, escrito em [emMs]. */
  fun esperar(idTurno: String, quadro: Long, emMs: Long) {
    if (esperas.none { it.idTurno == idTurno }) esperas.addLast(Espera(idTurno, quadro, emMs))
  }

  /**
   * [quadroTocado] saiu em [emMs]. Devolve os turnos que ja soaram e quando.
   * Nunca antes do write: a recontagem nao inventa som antes de haver audio.
   */
  fun conferir(quadroTocado: Long, emMs: Long): List<Pair<String, Long>> {
    val soaram = mutableListOf<Pair<String, Long>>()
    while (esperas.isNotEmpty() && quadroTocado > esperas.first().quadro) {
      val e = esperas.removeFirst()
      val inicio = emMs - (quadroTocado - e.quadro) * 1000 / taxa
      soaram += e.idTurno to maxOf(inicio, e.escritoEm)
    }
    return soaram
  }
}

class Locutor(contexto: Context, private val escopo: CoroutineScope, private val ouvinte: SaidaDeVoz.Ouvinte) : SaidaDeVoz {
  private sealed interface Item { val idTurno: String }
  private data class Texto(override val idTurno: String, val texto: String) : Item
  private class Pcm(override val idTurno: String, val dados: ByteArray, val taxa: Int) : Item

  /**
   * A trilha do AudioTrack e de UMA coroutine da fila so: so ela escreve e so
   * ela libera, no finally. Liberar de outra thread com um write em curso
   * derruba o processo ("Unable to retrieve AudioTrack pointer for write()").
   */
  private class Trilha(val taxa: Int) {
    val faixa: AudioTrack = AudioTrack.Builder()
      .setAudioAttributes(AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANT)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
      .setAudioFormat(AudioFormat.Builder()
        .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
        .setSampleRate(taxa)
        .setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
      .setBufferSizeInBytes(AudioTrack.getMinBufferSize(taxa, AudioFormat.CHANNEL_OUT_MONO,
        AudioFormat.ENCODING_PCM_16BIT) * 4)
      .setTransferMode(AudioTrack.MODE_STREAM)
      .build()
      .also { it.play() }
    var quadrosEscritos = 0L
    val espera = EsperaDoSom(taxa)
    private val carimbo = AudioTimestamp()

    /**
     * Ultimo quadro tocado e quando, no relogio de elapsedRealtime. O
     * AudioTimestamp e o instante em que o quadro chegou ao hardware de
     * saida; enquanto ele nao estabiliza (o comeco da trilha), vale a posicao
     * de reproducao no instante da leitura, que e o quadro que o mixer ja
     * consumiu, uns ms antes do alto-falante.
     */
    fun tocado(): Pair<Long, Long> {
      val agora = SystemClock.elapsedRealtime()
      if (faixa.getTimestamp(carimbo) && carimbo.framePosition > 0) {
        // nanoTime do carimbo e CLOCK_MONOTONIC (System.nanoTime): leva para
        // elapsedRealtime pela distancia ate agora.
        return carimbo.framePosition to agora - (System.nanoTime() - carimbo.nanoTime) / 1_000_000
      }
      return (faixa.playbackHeadPosition.toLong() and 0xffffffffL) to agora
    }

    fun liberar() {
      runCatching { faixa.pause(); faixa.flush() }
      faixa.release()
    }
  }

  private var fila = Channel<Item>(Channel.UNLIMITED)
  private var trabalho: Job? = null
  // Marcado da fila e da thread do TTS (onStart): acesso sincronizado.
  private val jaSoou = mutableSetOf<String>()
  // Fala do TTS -> turno, para o onStart saber de quem e o primeiro som.
  private val turnoDaFala = ConcurrentHashMap<String, String>()
  @Volatile private var avisouSemVoz = false

  private val ttsPronto = CompletableDeferred<Boolean>()
  // Escrito pela fila, pela thread do TTS (acabou) e pela principal (calar).
  private val pendentes = ConcurrentHashMap<String, CompletableDeferred<Unit>>()

  // O ouvinte (o ViewModel) so e chamado na thread principal: a fila PCM roda
  // em Dispatchers.Default e o TTS na thread do motor.
  private fun avisar(aviso: SaidaDeVoz.Ouvinte.() -> Unit) {
    escopo.launch(Dispatchers.Main.immediate) { ouvinte.aviso() }
  }
  private val tts: TextToSpeech = TextToSpeech(contexto) { status ->
    ttsPronto.complete(status == TextToSpeech.SUCCESS)
  }.apply {
    setOnUtteranceProgressListener(object : UtteranceProgressListener() {
      // O onStart vem quando a reproducao da fala comeca no motor, depois da
      // fila do TTS e da sintese do comeco: e o marco mais perto do som que a
      // API da. O speak so poe a frase na fila.
      override fun onStart(utteranceId: String) {
        // O instante e lido aqui, na thread do motor, antes de qualquer fila.
        val agora = SystemClock.elapsedRealtime()
        turnoDaFala.remove(utteranceId)?.let { id -> marcarSom(id, agora) }
      }
      override fun onDone(utteranceId: String) { acabou(utteranceId) }
      // API antiga, mas alguns motores de TTS ainda so chamam esta.
      @Suppress("OVERRIDE_DEPRECATION")
      override fun onError(utteranceId: String) { acabou(utteranceId) }
      override fun onError(utteranceId: String, errorCode: Int) { acabou(utteranceId) }
    })
  }

  init { iniciar() }

  override fun falar(idTurno: String, texto: String) { if (texto.isNotBlank()) fila.trySend(Texto(idTurno, texto)) }
  override fun tocar(idTurno: String, pcm: ByteArray, taxa: Int) { if (pcm.isNotEmpty()) fila.trySend(Pcm(idTurno, pcm, taxa)) }

  override fun calar() {
    trabalho?.cancel()
    fila.close()
    tts.stop()
    turnoDaFala.clear()
    pendentes.values.forEach { it.complete(Unit) }
    pendentes.clear()
    // A coroutine cancelada para o som e libera a trilha dela; a fila nova
    // abre trilha nova quando chegar audio. Trilha nova em vez de flush: a
    // posicao de reproducao nao volta a zero em todo aparelho, e a conta de
    // "terminou de tocar" depende dela.
    iniciar()
  }

  override fun fechar() {
    trabalho?.cancel()
    tts.shutdown()
  }

  // isEmpty do Channel e marcado experimental, mas e exatamente a pergunta
  // certa aqui: ha mais frase na fila agora?
  @OptIn(kotlinx.coroutines.ExperimentalCoroutinesApi::class)
  private fun iniciar() {
    fila = Channel(Channel.UNLIMITED)
    val minha = fila
    trabalho = escopo.launch(Dispatchers.Default) {
      var trilha: Trilha? = null
      try {
        for (item in minha) {
          when (item) {
            is Pcm -> trilha = escrever(trilha, item)
            is Texto -> { esvaziar(trilha); dizer(item) }
          }
          // Fila vazia: espera o ultimo audio sair do alto-falante para dizer
          // que ficou em silencio (o microfone pode abrir depois disso).
          if (minha.isEmpty) {
            esvaziar(trilha)
            val agora = SystemClock.elapsedRealtime()
            avisar { ficouEmSilencio(item.idTurno, agora) }
          }
        }
      } finally {
        trilha?.liberar()
      }
    }
  }

  private fun acabou(utteranceId: String) {
    turnoDaFala.remove(utteranceId)
    pendentes.remove(utteranceId)?.complete(Unit)
  }

  private fun jaSoou(idTurno: String) = synchronized(jaSoou) { idTurno in jaSoou }

  private fun marcarSom(idTurno: String, emMs: Long) {
    if (synchronized(jaSoou) { jaSoou.add(idTurno) }) avisar { comecouASoar(idTurno, emMs) }
  }

  /** Marca os turnos cujo audio ja saiu da trilha. */
  private fun conferirSom(t: Trilha) {
    val (quadro, emMs) = t.tocado()
    t.espera.conferir(quadro, emMs).forEach { (id, quando) -> marcarSom(id, quando) }
  }

  private suspend fun dizer(item: Texto) {
    if (!ttsPronto.await()) {
      if (!avisouSemVoz) { avisouSemVoz = true; avisar { vozIndisponivel() } }
      return
    }
    tts.language = Locale.forLanguageTag("pt-BR")
    val id = "${item.idTurno}-${SystemClock.elapsedRealtimeNanos()}"
    val feito = CompletableDeferred<Unit>().also { pendentes[id] = it }
    if (!jaSoou(item.idTurno)) turnoDaFala[id] = item.idTurno
    // O calar() pode ter rodado entre o await e aqui: frase depois do
    // interromper e pior que frase perdida.
    currentCoroutineContext().ensureActive()
    tts.speak(item.texto, TextToSpeech.QUEUE_ADD, null, id)
    // Uma frase longa leva uns 10 s; motor travado nao prende a fila.
    if (withTimeoutOrNull(TETO_DA_FRASE_MS) { feito.await() } == null) Log.w(TAG, "TTS nao terminou a frase em ${TETO_DA_FRASE_MS / 1000} s")
  }

  /**
   * Escreve em pedacos sem bloquear: um write bloqueante nao ve o
   * cancelamento, e o calar ficaria esperando o buffer esvaziar.
   */
  private suspend fun escrever(atual: Trilha?, item: Pcm): Trilha {
    val t = if (atual == null || atual.taxa != item.taxa) {
      atual?.let { conferirSom(it); it.liberar() }
      Trilha(item.taxa)
    } else atual
    if (!jaSoou(item.idTurno)) t.espera.esperar(item.idTurno, t.quadrosEscritos, SystemClock.elapsedRealtime())
    val total = item.dados.size and 1.inv()
    var feito = 0
    while (feito < total) {
      val n = t.faixa.write(item.dados, feito, total - feito, AudioTrack.WRITE_NON_BLOCKING)
      if (n < 0) { Log.w(TAG, "AudioTrack.write devolveu $n"); break } // perde a frase, nao o aplicativo
      feito += n
      if (n == 0) delay(10)
      conferirSom(t)
    }
    t.quadrosEscritos += feito / 2
    return t
  }

  /** Espera o que ja foi escrito na trilha terminar de tocar. */
  private suspend fun esvaziar(t: Trilha?) {
    if (t == null || t.quadrosEscritos == 0L) return
    val alvo = t.quadrosEscritos
    val teto = SystemClock.elapsedRealtime() + alvo * 1000 / t.taxa + FOLGA_DO_ESVAZIAR_MS
    while (t.faixa.playbackHeadPosition.toLong() and 0xffffffffL < alvo && SystemClock.elapsedRealtime() < teto) {
      conferirSom(t)
      delay(20)
    }
    conferirSom(t)
  }
}
