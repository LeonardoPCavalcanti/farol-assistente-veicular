package br.ufrn.assistenteveicular.rede

import android.util.Base64
import android.util.Log
import br.ufrn.assistenteveicular.protocolo.DoServidor
import br.ufrn.assistenteveicular.protocolo.Protocolo
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit

/** Estado do WebSocket como a tela precisa: ligado, tentando, ou por que caiu. */
sealed interface Conexao {
  data object Desligada : Conexao
  data class Conectando(val tentativa: Int) : Conexao
  data class Ligada(val servidor: InfoServidor) : Conexao
  data class Falhou(val motivo: String, val novaTentativaEmS: Int) : Conexao
}

/** O que GET /saude diz do servidor, para a tela de ajustes e o cabecalho. */
data class InfoServidor(val protocolo: Int, val llm: String?, val voz: String, val busca: String?)

/**
 * Cliente do /ws/dialogo. Confere o protocolo em GET /saude antes de abrir o
 * WebSocket e religa sozinho com espera crescente: no carro a rede cai e volta,
 * e o motorista nao vai abrir os ajustes para reconectar.
 */
class ClienteDialogo(private val escopo: CoroutineScope) {
  private val http = OkHttpClient.Builder()
    .connectTimeout(5, TimeUnit.SECONDS)
    .readTimeout(0, TimeUnit.SECONDS)
    // Ping mantem o NAT do roteador aberto e descobre conexao morta em 20 s.
    .pingInterval(20, TimeUnit.SECONDS)
    .build()
  // Sem teto de leitura, um servidor que aceita e nao responde prenderia a
  // tela de entrada em "Conferindo" para sempre.
  private val httpDaSaude = http.newBuilder()
    .readTimeout(5, TimeUnit.SECONDS)
    .callTimeout(8, TimeUnit.SECONDS)
    .build()

  private val _conexao = MutableStateFlow<Conexao>(Conexao.Desligada)
  val conexao: StateFlow<Conexao> = _conexao
  private val _mensagens = MutableSharedFlow<DoServidor>(extraBufferCapacity = 256)
  val mensagens: SharedFlow<DoServidor> = _mensagens
  /** Avisa quem tem turno vivo que a conexao caiu no meio dele. */
  private val _quedas = MutableSharedFlow<Unit>(extraBufferCapacity = 4)
  val quedas: SharedFlow<Unit> = _quedas

  // Escritos pelas threads do OkHttp e lidos na principal.
  @Volatile private var ws: WebSocket? = null
  @Volatile private var motivoDaQueda: String? = null
  private var laco: Job? = null
  private var endereco = ""
  private var token: String? = null

  fun ligar(endereco: String, token: String?) {
    this.endereco = normalizar(endereco)
    this.token = limparToken(token)
    laco?.cancel()
    ws?.close(1000, null)
    laco = escopo.launch { manterLigado() }
  }

  fun desligar() {
    laco?.cancel()
    ws?.close(1000, null)
    ws = null
    _conexao.value = Conexao.Desligada
  }

  /** Manda um quadro; devolve falso se nao ha conexao (a tela avisa). */
  fun enviar(quadro: String): Boolean = ws?.send(quadro) ?: false

  private suspend fun manterLigado() {
    var tentativa = 0
    while (true) {
      tentativa++
      _conexao.value = Conexao.Conectando(tentativa)
      // Cancelado por ligar() ou desligar(), o laco velho nao pode escrever
      // Falhou por cima do estado novo.
      val info = try { consultarSaude(base(), token) } catch (e: CancellationException) { throw e } catch (e: Exception) {
        null.also { motivoDaQueda = descrever(e) }
      }
      if (info != null && info.protocolo != Protocolo.VERSAO) {
        // Protocolo diferente nao se resolve tentando de novo: para aqui.
        _conexao.value = Conexao.Falhou(protocoloDiferente(info), 0)
        return
      }
      if (info != null) {
        val fechou = abrirEEsperar(info)
        if (fechou) tentativa = 0
      }
      val espera = minOf(ESPERA_MAXIMA_S, 1 shl minOf(tentativa, 5))
      _conexao.value = Conexao.Falhou(motivoDaQueda ?: "Conexão perdida.", espera)
      delay(espera * 1000L)
    }
  }

  /** Abre o WebSocket e suspende ate ele fechar. Devolve se chegou a abrir. */
  private suspend fun abrirEEsperar(info: InfoServidor): Boolean {
    val fim = CompletableDeferred<Boolean>()
    var abriu = false
    val pedido = Request.Builder().url(urlWs()).apply {
      token?.let { header("Authorization", "Bearer $it") }
    }.build()
    ws = http.newWebSocket(pedido, object : WebSocketListener() {
      // Depois de um ligar() novo, o socket antigo ainda pode avisar: so o atual fala.
      override fun onOpen(webSocket: WebSocket, response: Response) {
        if (webSocket !== ws) return
        abriu = true
        motivoDaQueda = null
        _conexao.value = Conexao.Ligada(info)
      }
      override fun onMessage(webSocket: WebSocket, text: String) {
        if (webSocket !== ws) return
        if (!_mensagens.tryEmit(Protocolo.ler(text) { Base64.decode(it, Base64.DEFAULT) })) {
          Log.w(TAG, "fila de mensagens cheia, quadro descartado")
        }
      }
      override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
        motivoDaQueda = "O servidor fechou a conexão."
        fim.complete(abriu)
      }
      override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
        motivoDaQueda = when (response?.code) {
          401 -> "O servidor recusou o token. Confira o API_TOKEN nos ajustes."
          403 -> "O servidor recusou esta origem."
          else -> descrever(t)
        }
        fim.complete(abriu)
      }
    })
    val abriuMesmo = fim.await()
    ws = null
    if (abriuMesmo) _quedas.tryEmit(Unit)
    return abriuMesmo
  }

  /**
   * Confere um endereco e uma chave sem mexer na conexao viva: e o que a tela
   * de entrada usa antes de salvar. Erro sai como a frase que a tela mostra.
   */
  suspend fun verificar(endereco: String, token: String?): Result<InfoServidor> {
    val base = baseDoEndereco(normalizar(endereco))
    return try {
      val info = consultarSaude(base, limparToken(token))
      if (info.protocolo != Protocolo.VERSAO) Result.failure(IllegalStateException(protocoloDiferente(info)))
      else Result.success(info)
    } catch (e: CancellationException) {
      throw e
    } catch (e: Exception) {
      Result.failure(IllegalStateException(descrever(e, base)))
    }
  }

  /** GET /saude: confere o protocolo e traz LLM e voz para a tela. */
  private suspend fun consultarSaude(base: String, token: String?): InfoServidor = withContext(Dispatchers.IO) {
    val pedido = Request.Builder().url("$base/saude").apply {
      token?.let { header("Authorization", "Bearer $it") }
    }.build()
    httpDaSaude.newCall(pedido).execute().use { r ->
      if (r.code == 401) throw IllegalStateException("O servidor recusou a chave de acesso. Confira o API_TOKEN do servidor.")
      if (!r.isSuccessful) throw IllegalStateException("O servidor respondeu ${r.code} em /saude.")
      val j = JSONObject(r.body?.string() ?: "{}")
      InfoServidor(
        protocolo = j.optInt("protocolo", -1),
        llm = if (j.isNull("llm")) null else j.optString("llm"),
        voz = j.optString("voz", "nenhum"),
        busca = j.optString("busca").takeIf { it.isNotEmpty() },
      )
    }
  }

  private fun base() = baseDoEndereco(endereco)
  private fun urlWs() = base().replaceFirst("http", "ws") + "/ws/dialogo"

  private fun protocoloDiferente(info: InfoServidor) =
    "O servidor fala o protocolo ${info.protocolo} e este aplicativo, o ${Protocolo.VERSAO}."

  private fun descrever(e: Throwable, base: String = base()): String = when (e) {
    is java.net.ConnectException -> "Servidor fora do ar em $base. Ele está rodando? Pelo cabo, rode $DICA_DO_CABO."
    is java.net.SocketTimeoutException -> "O servidor não respondeu a tempo em $base."
    is java.net.UnknownHostException -> "Endereço desconhecido: $base."
    is IllegalArgumentException -> "Esse endereço não é válido: $base."
    is IllegalStateException -> e.message ?: "Falha ao falar com o servidor."
    else -> "Falha ao falar com o servidor: ${e.message ?: e.javaClass.simpleName}."
  }
}

private const val TAG = "Farol/rede"
private const val ESPERA_MAXIMA_S = 30

/** Pelo cabo, o servidor do computador vira o localhost do telefone. */
const val DICA_DO_CABO = "adb reverse tcp:8787 tcp:8787"

private fun normalizar(endereco: String) = endereco.trim().trimEnd('/')
private fun limparToken(token: String?) = token?.trim()?.takeIf { it.isNotEmpty() }

// O usuario digita o endereco como achar mais facil: com ou sem ws://, com ou
// sem /ws/dialogo. Daqui sai a base http(s) que o cliente usa.
fun baseDoEndereco(endereco: String): String {
  val semCaminho = endereco.removeSuffix("/ws/dialogo")
  return when {
    semCaminho.startsWith("ws://") -> "http://" + semCaminho.removePrefix("ws://")
    semCaminho.startsWith("wss://") -> "https://" + semCaminho.removePrefix("wss://")
    semCaminho.startsWith("http://") || semCaminho.startsWith("https://") -> semCaminho
    else -> "http://$semCaminho"
  }
}
