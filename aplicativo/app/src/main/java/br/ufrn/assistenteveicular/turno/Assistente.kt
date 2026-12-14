package br.ufrn.assistenteveicular.turno

import android.Manifest
import android.app.Application
import android.content.Context
import android.content.pm.PackageManager
import android.os.SystemClock
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import br.ufrn.assistenteveicular.oculos.DetectorDeOculos
import br.ufrn.assistenteveicular.oculos.SessaoDosOculos
import br.ufrn.assistenteveicular.protocolo.DoServidor
import br.ufrn.assistenteveicular.protocolo.FALA_DE_ERRO
import br.ufrn.assistenteveicular.protocolo.Protocolo
import br.ufrn.assistenteveicular.rede.ClienteDialogo
import br.ufrn.assistenteveicular.rede.Conexao
import br.ufrn.assistenteveicular.voz.EntradaDeVoz
import br.ufrn.assistenteveicular.voz.FalaDosOculos
import br.ufrn.assistenteveicular.voz.Locutor
import br.ufrn.assistenteveicular.voz.OrigemDaVoz
import br.ufrn.assistenteveicular.voz.ReconhecedorAndroid
import br.ufrn.assistenteveicular.voz.SaidaDeVoz
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import java.util.UUID

/** O anel da tela: o que o assistente esta fazendo agora. */
sealed interface Voz {
  data object Pronto : Voz
  data class Ouvindo(val parcial: String = "", val nivel: Float = 0f) : Voz
  data object Pensando : Voz
  data object Falando : Voz
}

data class Ajustes(
  /**
   * Comeca vazio: o caminho principal e o Wi-Fi, e o endereco da rede so o
   * servidor sabe (ele o imprime ao subir). Ate 06/11 vinha ws://localhost:8787,
   * que so serve pelo cabo, com `adb reverse tcp:8787 tcp:8787`.
   */
  val endereco: String = "",
  val token: String = "",
  /** Pede o audio do servidor (Piper); sem ele, o TTS do aparelho fala. */
  val vozDoServidor: Boolean = true,
  val falarRespostas: Boolean = true,
  /** Quem ouve a pergunta: o telefone, o Speech dos oculos, ou os oculos simulados. */
  val origemDaVoz: OrigemDaVoz = OrigemDaVoz.TELEFONE,
)

/**
 * Marcos do relogio do aplicativo, em ms desde a base do turno (inicio da
 * fala, ou o envio quando digitada). O TTFA tem tres origens (ADR 7b), todas
 * ate o primeiro som, e cada uma serve a uma coisa.
 */
/**
 * A telemetria de um turno so sai quando ele acabou e a fala pedida para ele
 * ja silenciou. Sem LLM a resposta termina em poucos ms, antes de o TTS
 * comecar: quem olhasse so "esta falando agora" mandaria os marcos sem o
 * primeiro som (achado no aparelho em 26/11).
 */
fun telemetriaPronta(vivo: Boolean, enviada: Boolean, falaPedida: Boolean, marcos: Map<String, Long>): Boolean =
  !vivo && !enviada && (!falaPedida || "silencio_ms" in marcos)

data class MarcosDoApp(val falado: Boolean, val marcos: Map<String, Long>) {
  private fun ate(origem: String): Long? {
    val o = marcos[origem] ?: return null
    val som = marcos["primeiro_som_ms"] ?: return null
    return som - o
  }
  /** Do fim da fala: o que o motorista sente, o numero de produto. */
  val ttfaFimDaFalaMs: Long? get() = ate("fim_de_fala_ms")
  /** Do comando reconhecido: a origem do Glasses2Car, o numero de comparacao. */
  val ttfaReconhecidoMs: Long? get() = ate("comando_reconhecido_ms")
  /** Do envio pelo socket: diagnostico, e o unico que a pergunta digitada tem. */
  val ttfaEnvioMs: Long? get() = ate("pergunta_enviada_ms")
}

// Id da fila de voz para a repeticao: nao e turno, entao nao tem base nem
// telemetria.
private const val PREFIXO_REPETICAO = "repetir-"
private const val TURNOS_COM_AUDIO = 12

class Assistente(app: Application) : AndroidViewModel(app) {
  private val prefs = app.getSharedPreferences("ajustes", Context.MODE_PRIVATE)

  private val _ajustes = MutableStateFlow(lerAjustes())
  val ajustes: StateFlow<Ajustes> = _ajustes
  private val _conversa = MutableStateFlow(Conversa())
  val conversa: StateFlow<Conversa> = _conversa
  private val _voz = MutableStateFlow<Voz>(Voz.Pronto)
  val voz: StateFlow<Voz> = _voz
  private val _aviso = MutableStateFlow<String?>(null)
  val aviso: StateFlow<String?> = _aviso
  private val _marcos = MutableStateFlow<Map<String, MarcosDoApp>>(emptyMap())
  val marcos: StateFlow<Map<String, MarcosDoApp>> = _marcos
  /** Turno que esta sendo ouvido de novo, para a tela trocar o botao por parar. */
  private val _repetindo = MutableStateFlow<String?>(null)
  val repetindo: StateFlow<String?> = _repetindo

  private val cliente = ClienteDialogo(viewModelScope)
  val conexao: StateFlow<Conexao> = cliente.conexao

  val oculos = DetectorDeOculos(app).also { it.ligar() }

  /** O passo a passo abre sozinho so na primeira vez. */
  val tutorialVisto: Boolean get() = prefs.getBoolean("tutorialVisto", false)
  fun marcarTutorialVisto() = prefs.edit().putBoolean("tutorialVisto", true).apply()

  /** Passou pela tela de entrada: o servidor respondeu com este endereco e chave. */
  private val _entrou = MutableStateFlow(jaEntrou(
    if (prefs.contains("entrou")) prefs.getBoolean("entrou", false) else null, prefs.contains("endereco")))
  val entrou: StateFlow<Boolean> = _entrou
  private val _estadoDaEntrada = MutableStateFlow<EstadoDaEntrada>(EstadoDaEntrada.Parada)
  val estadoDaEntrada: StateFlow<EstadoDaEntrada> = _estadoDaEntrada

  /** A sessao do DAT, quando a voz vem dos oculos (de verdade ou simulados). */
  var sessaoDosOculos: SessaoDosOculos? = null
    private set
  private var entrada: EntradaDeVoz = criarEntrada(_ajustes.value.origemDaVoz)
  // A origem de cada turno vai na telemetria: o TTFA dos oculos nao se compara
  // ao do telefone (LeitorDaFala), entao as duas nao podem se misturar no CSV.
  private val origemDoTurno = mutableMapOf<String, OrigemDaVoz>()
  // "Hey Meta, open the Car Mentor app": a atividade pede o microfone e ouve.
  private val _pedidosDeOuvir = MutableSharedFlow<Unit>(extraBufferCapacity = 1)
  val pedidosDeOuvir: SharedFlow<Unit> = _pedidosDeOuvir
  private var repasseDosLancamentos: Job? = null

  private fun criarEntrada(origem: OrigemDaVoz): EntradaDeVoz = when (origem) {
    OrigemDaVoz.TELEFONE -> ReconhecedorAndroid(getApplication())
    OrigemDaVoz.OCULOS, OrigemDaVoz.SIMULADOS -> {
      val s = SessaoDosOculos(getApplication(), viewModelScope, simulados = origem == OrigemDaVoz.SIMULADOS)
      sessaoDosOculos = s
      repasseDosLancamentos = viewModelScope.launch { s.lancamentos.collect { _pedidosDeOuvir.tryEmit(Unit) } }
      // Os simulados nao pedem permissao de Bluetooth. Os de verdade ligam ja
      // se ela foi dada antes: num lancamento a frio pela voz, a stream de
      // invocacoes tem de existir para responder ao LaunchApp. Sem ela, ligam
      // depois do pedido (MainActivity.comMicrofone).
      if (s.simulados || bluetoothConcedido()) s.ligar()
      FalaDosOculos(s, viewModelScope)
    }
  }

  private fun bluetoothConcedido() = listOf(Manifest.permission.BLUETOOTH_CONNECT, Manifest.permission.BLUETOOTH_SCAN)
    .all { getApplication<Application>().checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }

  /** A atividade abriu por um Intent de invocacao por voz (onCreate ou onNewIntent). */
  fun lancadoPorVoz() {
    sessaoDosOculos?.lancadoPeloIntent() ?: _pedidosDeOuvir.tryEmit(Unit)
  }

  /** Lancado pela voz: comeca a ouvir se nada estiver acontecendo. */
  fun ouvirSePronto() {
    if (_entrou.value && _voz.value == Voz.Pronto) ouvir()
  }

  private fun trocarEntrada(origem: OrigemDaVoz) {
    if (_voz.value is Voz.Ouvindo) _voz.value = Voz.Pronto
    entrada.fechar()
    repasseDosLancamentos?.cancel()
    sessaoDosOculos?.desligar()
    sessaoDosOculos = null
    entrada = criarEntrada(origem)
  }
  private val saida: SaidaDeVoz = Locutor(app, viewModelScope, object : SaidaDeVoz.Ouvinte {
    override fun comecouASoar(idTurno: String, emMs: Long) {
      // A repeticao nao tem base de turno: marcar ignora, e o TTFA do turno
      // original fica como foi medido.
      marcar(idTurno, "primeiro_som_ms", emMs)
      _voz.value = Voz.Falando
    }
    override fun ficouEmSilencio(idTurno: String, emMs: Long) {
      // A fila esvazia entre frases tambem: vale o ultimo silencio.
      marcar(idTurno, "silencio_ms", emMs, sobrescrever = true)
      if (idTurno.startsWith(PREFIXO_REPETICAO)) _repetindo.value = null
      if (_voz.value == Voz.Falando) _voz.value = if (_conversa.value.turnoVivo != null) Voz.Pensando else Voz.Pronto
      mandarTelemetriaSeAcabou(idTurno)
    }
    override fun vozIndisponivel() {
      // Sem TTS no aparelho nao ha com que falar o aviso: so resta a tela.
      _aviso.value = "A voz do aparelho não está disponível. Instale ou ative um mecanismo de voz nos ajustes do Android."
    }
  })
  private val avisos = Avisos(falar = ::falarSeLigado, mostrar = { _aviso.value = it })

  // Base de cada turno no relogio monotonico: inicio da fala, ou o envio
  // quando a pergunta foi digitada. Os marcos saem relativos a ela.
  private val bases = mutableMapOf<String, Long>()
  private val telemetriaEnviada = mutableSetOf<String>()
  // Turnos com fala na fila do locutor que ainda nao silenciou.
  private val falaPedida = mutableSetOf<String>()
  private val pediuVoz = mutableMapOf<String, Boolean>()
  private var inicioDaFala: Long? = null
  private var fimDaFala: Long? = null
  private var reconhecidoEm: Long? = null
  // Quando o aplicativo pediu ao reconhecedor para parar (hoje, o toque no
  // orbe). Dele ate o texto e o custo de o aplicativo decidir o fim da fala.
  private var pararPedidoEm: Long? = null
  private var fimDaVoz = FimDaVoz()
  // Audio do servidor de cada turno, por seq, para ouvir de novo sem pedir ao
  // servidor (que nao guarda audio). So os ultimos turnos: 10 s de PCM a
  // 22 kHz sao uns 440 kB.
  private val audios = object : LinkedHashMap<String, MutableMap<Int, Pair<ByteArray, Int>>>() {
    override fun removeEldestEntry(e: MutableMap.MutableEntry<String, MutableMap<Int, Pair<ByteArray, Int>>>) = size > TURNOS_COM_AUDIO
  }

  init {
    viewModelScope.launch { cliente.mensagens.collect(::receber) }
    viewModelScope.launch {
      cliente.quedas.collect {
        val vivo = _conversa.value.turnoVivo ?: return@collect
        _conversa.update { it.perderConexao(FALA_DE_ERRO) }
        falarSeLigado(vivo.id, FALA_DE_ERRO)
        if (_voz.value == Voz.Pensando) _voz.value = Voz.Pronto
      }
    }
    if (_entrou.value) cliente.ligar(_ajustes.value.endereco, _ajustes.value.token)
  }

  // ---- a entrada ----

  /** Confere endereco e chave no /saude; so salva e conecta se o servidor respondeu. */
  fun entrar(endereco: String, token: String) {
    if (_estadoDaEntrada.value == EstadoDaEntrada.Conferindo) return
    problemaNoEndereco(endereco)?.let { _estadoDaEntrada.value = EstadoDaEntrada.Recusada(it); return }
    _estadoDaEntrada.value = EstadoDaEntrada.Conferindo
    viewModelScope.launch {
      cliente.verificar(endereco, token).onSuccess {
        salvarAjustes(_ajustes.value.copy(endereco = endereco.trim(), token = token.trim()), forcarLigar = true)
        prefs.edit().putBoolean("entrou", true).apply()
        _estadoDaEntrada.value = EstadoDaEntrada.Parada
        _entrou.value = true
      }.onFailure {
        _estadoDaEntrada.value = EstadoDaEntrada.Recusada(it.message ?: "Não foi possível falar com o servidor.")
      }
    }
  }

  /** O usuario mexeu no endereco ou na chave: a recusa anterior sai da tela. */
  fun editouEntrada() = _estadoDaEntrada.update(::aoEditarCampo)

  /** Volta para a tela de entrada: desliga, e esquece a chave (o endereco fica). */
  fun sair() {
    // A sessao e a voz eram do servidor que ficou para tras.
    novaConversa()
    cliente.desligar()
    _ajustes.update { it.copy(token = "") }
    prefs.edit().putString("token", "").putBoolean("entrou", false).apply()
    _estadoDaEntrada.value = EstadoDaEntrada.Parada
    _entrou.value = false
  }

  // ---- o anel ----

  /** Um toque so: ouvir quando parado, parar de ouvir, ou interromper a resposta. */
  fun tocarAnel() {
    when (_voz.value) {
      Voz.Pronto -> ouvir()
      is Voz.Ouvindo -> {
        pararPedidoEm = SystemClock.elapsedRealtime()
        entrada.parar()
      }
      Voz.Pensando, Voz.Falando -> interromper()
    }
  }

  private fun ouvir() {
    saida.calar()
    // O mesmo de interromper: quem foi calado nao espera silencio.
    falaPedida.toList().also { falaPedida.clear() }.forEach(::mandarTelemetriaSeAcabou)
    inicioDaFala = null
    fimDaFala = null
    reconhecidoEm = null
    pararPedidoEm = null
    fimDaVoz = FimDaVoz()
    _aviso.value = null
    _voz.value = Voz.Ouvindo()
    entrada.ouvir(object : EntradaDeVoz.Ouvinte {
      override fun comecouAFalar(emMs: Long) { inicioDaFala = emMs }
      override fun nivel(rmsDb: Float) {
        fimDaVoz.ouvir(rmsDb, SystemClock.elapsedRealtime())
        _voz.update { if (it is Voz.Ouvindo) it.copy(nivel = rmsDb) else it }
      }
      override fun parcial(texto: String) { _voz.update { if (it is Voz.Ouvindo) it.copy(parcial = texto) else it } }
      override fun terminouDeFalar(emMs: Long) { fimDaFala = emMs }
      override fun reconheceu(texto: String, confianca: Float?) {
        if (_voz.value !is Voz.Ouvindo) return
        reconhecidoEm = SystemClock.elapsedRealtime()
        perguntar(texto, confianca, falada = true)
      }
      override fun falhou(motivo: String) {
        // Depois de cancelar, alguns reconhecedores ainda avisam erro: ja nao
        // e de ninguem.
        if (_voz.value !is Voz.Ouvindo) return
        _voz.value = Voz.Pronto
        avisos.reconhecedorFalhou(motivo)
      }
    })
  }

  // ---- perguntar e interromper ----

  fun perguntar(texto: String, confiancaAsr: Float? = null, falada: Boolean = false) {
    val limpo = texto.trim()
    if (limpo.isEmpty()) return
    if (conexao.value !is Conexao.Ligada) {
      _voz.value = Voz.Pronto
      avisos.semConexao()
      return
    }
    val id = "app-${UUID.randomUUID()}"
    val agora = SystemClock.elapsedRealtime()
    val inicio = if (falada) inicioDaFala else null
    val base = inicio ?: agora
    bases[id] = base
    // Pedir voz a um servidor sem voz faria o aparelho esperar a `resposta`
    // para falar tudo de uma vez: so pede quando ha voz do outro lado.
    val servidorTemVoz = (conexao.value as? Conexao.Ligada)?.servidor?.voz?.let { it != "nenhum" } == true
    val voz = _ajustes.value.vozDoServidor && _ajustes.value.falarRespostas && servidorTemVoz
    pediuVoz[id] = voz
    if (falada) origemDoTurno[id] = _ajustes.value.origemDaVoz
    _marcos.update { it + (id to MarcosDoApp(falado = inicio != null, marcos = emptyMap())) }
    val fim = fimDaFala?.takeIf { inicio != null }
    fim?.let { marcar(id, "fim_de_fala_ms", it) }
    reconhecidoEm?.takeIf { inicio != null }?.let { marcar(id, "comando_reconhecido_ms", it) }
    fimDaVoz.ultimaVoz?.takeIf { inicio != null }?.let { marcar(id, "ultima_voz_ms", it) }
    pararPedidoEm?.takeIf { inicio != null }?.let { marcar(id, "parar_pedido_ms", it) }
    marcar(id, "pergunta_enviada_ms", agora)
    _conversa.update { it.comecar(id, limpo, confiancaAsr, inicio?.let { i -> (fimDaFala ?: agora) - i }) }
    _voz.value = Voz.Pensando
    val enviada = cliente.enviar(Protocolo.pergunta(
      texto = limpo, idTurno = id, idSessao = _conversa.value.idSessao, origem = "aplicativo",
      confiancaAsr = confiancaAsr, inicioDeFalaMs = inicio?.let { agora - it }, voz = voz,
      fimDeFalaMs = fim?.let { agora - it },
    ))
    if (!enviada) {
      _conversa.update { it.aplicar(DoServidor.Erro(id, "nao enviada", FALA_DE_ERRO)) }
      _voz.value = Voz.Pronto
      avisos.naoEnviada(id)
    }
  }

  fun interromper() {
    // Sair do modo voz no meio da escuta descarta a fala, sem aviso de "nao
    // ouvi nada": quem saiu desistiu da pergunta.
    if (_voz.value is Voz.Ouvindo) entrada.cancelar()
    saida.calar()
    // Calar nao avisa silencio: a fala pendente deixa de segurar a telemetria,
    // e o turno que ja acabou manda os marcos que tem.
    val calados = falaPedida.toList()
    falaPedida.clear()
    _repetindo.value = null
    _conversa.value.turnoVivo?.let { cliente.enviar(Protocolo.interromper(it.id)) }
    _voz.value = Voz.Pronto
    calados.forEach(::mandarTelemetriaSeAcabou)
  }

  /**
   * Fala de novo uma resposta que ja terminou: o alerta, e cada frase com o
   * audio do servidor que chegou, ou pelo TTS quando nao chegou. Tocar de
   * novo no mesmo turno para.
   */
  fun ouvirDeNovo(idTurno: String) {
    if (_repetindo.value == idTurno) { saida.calar(); _repetindo.value = null; _voz.value = Voz.Pronto; return }
    val t = _conversa.value.turnos.lastOrNull { it.id == idTurno } ?: return
    if (t.vivo) return
    saida.calar()
    val id = PREFIXO_REPETICAO + idTurno
    _repetindo.value = idTurno
    t.alertaFalado?.let { saida.falar(id, it) }
    val guardados = audios[idTurno].orEmpty()
    val falas = t.faladas.ifEmpty { listOfNotNull(t.falaDeErro) }
    falas.forEachIndexed { i, falado ->
      val pcm = guardados[i + 1]
      if (pcm != null) saida.tocar(id, pcm.first, pcm.second) else saida.falar(id, falado)
    }
    if (t.alertaFalado == null && falas.isEmpty()) _repetindo.value = null
  }

  fun dispensarAviso() { _aviso.value = null }

  /** Um problema com os oculos que impediu de ouvir: tela e voz, nunca silencio. */
  fun avisarOculos(frase: String) = avisos.reconhecedorFalhou(frase)

  /** O motorista negou o microfone: a tela e a voz dizem por que nada foi ouvido. */
  fun semMicrofone() = avisos.semMicrofone()

  fun novaConversa() {
    interromper()
    // Sessao nova gerada aqui: sem id_sessao o servidor usaria o da conexao,
    // que e o da conversa anterior, com a pendencia dela.
    _conversa.value = Conversa.nova()
  }

  // ---- mensagens do servidor ----

  private fun receber(m: DoServidor) {
    val antes = _conversa.value
    _conversa.update { it.aplicar(m) }
    val depois = _conversa.value
    // So reage a mensagem que mudou um turno desta conversa (ou a sessao).
    if (antes == depois && m !is DoServidor.Erro) return
    when (m) {
      is DoServidor.Alerta -> m.idTurno?.let { falarSeLigado(it, m.falado) }
      is DoServidor.Parcial -> {
        if (m.seq == 1) marcar(m.idTurno, "primeira_parcial_ms", SystemClock.elapsedRealtime())
        // Sem pedido de voz, cada frase vai para o TTS assim que chega.
        if (pediuVoz[m.idTurno] != true) falarSeLigado(m.idTurno, m.falado)
      }
      is DoServidor.Audio -> {
        audios.getOrPut(m.idTurno) { mutableMapOf() }[m.seq] = m.pcm to m.taxa
        if (_ajustes.value.falarRespostas) {
          if (m.pcm.isNotEmpty()) falaPedida += m.idTurno
          saida.tocar(m.idTurno, m.pcm, m.taxa)
        }
      }
      is DoServidor.Resposta -> if (pediuVoz[m.idTurno] == true) {
        // O servidor manda a resposta depois do audio de toda frase que
        // sintetizou: o que ficou sem audio aqui, o aparelho fala.
        depois.turnos.lastOrNull { it.id == m.idTurno }?.let { t ->
          parciaisSemAudio(t).forEach { (_, texto) -> falarSeLigado(t.id, texto) }
        }
      }
      is DoServidor.Fim -> {
        if (_voz.value == Voz.Pensando) _voz.value = Voz.Pronto
        mandarTelemetriaSeAcabou(m.idTurno)
      }
      is DoServidor.Erro -> if (m.idTurno != null && antes != depois) {
        falarSeLigado(m.idTurno, m.falado)
        if (_voz.value == Voz.Pensando) _voz.value = Voz.Pronto
      } else if (m.idTurno == null) {
        _aviso.value = m.falado
      }
      else -> {}
    }
  }

  private fun falarSeLigado(idTurno: String, texto: String) {
    if (!_ajustes.value.falarRespostas) return
    if (texto.isNotBlank()) falaPedida += idTurno
    saida.falar(idTurno, texto)
  }

  // ---- telemetria do aplicativo ----

  private fun marcar(idTurno: String, nome: String, emMs: Long, sobrescrever: Boolean = false) {
    val base = bases[idTurno] ?: return
    _marcos.update { mapa ->
      val atual = mapa[idTurno] ?: return@update mapa
      // Por padrao vale o primeiro valor: primeiro_som e o primeiro, nao o ultimo.
      if (nome in atual.marcos && !sobrescrever) mapa else mapa + (idTurno to atual.copy(marcos = atual.marcos + (nome to (emMs - base))))
    }
  }

  /** Manda os marcos do app quando o turno acabou e a voz parou de tocar. */
  private fun mandarTelemetriaSeAcabou(idTurno: String) {
    val t = _conversa.value.turnos.lastOrNull { it.id == idTurno } ?: return
    val m = _marcos.value[idTurno] ?: return
    if (!telemetriaPronta(t.vivo, idTurno in telemetriaEnviada, idTurno in falaPedida, m.marcos)) return
    telemetriaEnviada += idTurno
    falaPedida -= idTurno
    val origem = origemDoTurno[idTurno]
    cliente.enviar(Protocolo.telemetria(idTurno, _conversa.value.idSessao,
      m.marcos + ("falado" to if (m.falado) 1L else 0L) +
        ("voz_dos_oculos" to if (origem == OrigemDaVoz.OCULOS || origem == OrigemDaVoz.SIMULADOS) 1L else 0L) +
        ("oculos_simulados" to if (origem == OrigemDaVoz.SIMULADOS) 1L else 0L)))
  }

  // ---- ajustes ----

  fun salvarAjustes(novos: Ajustes, forcarLigar: Boolean = false) {
    val mudouConexao = forcarLigar || novos.endereco != _ajustes.value.endereco || novos.token != _ajustes.value.token
    val mudouOrigem = novos.origemDaVoz != _ajustes.value.origemDaVoz
    _ajustes.value = novos
    if (mudouOrigem) trocarEntrada(novos.origemDaVoz)
    prefs.edit()
      .putString("endereco", novos.endereco).putString("token", novos.token)
      .putBoolean("vozDoServidor", novos.vozDoServidor).putBoolean("falarRespostas", novos.falarRespostas)
      .putString("origemDaVoz", novos.origemDaVoz.name)
      .apply()
    if (mudouConexao) cliente.ligar(novos.endereco, novos.token)
  }

  fun reconectar() = cliente.ligar(_ajustes.value.endereco, _ajustes.value.token)

  private fun lerAjustes() = Ajustes().let { p ->
    Ajustes(
      endereco = prefs.getString("endereco", p.endereco) ?: p.endereco,
      token = prefs.getString("token", p.token) ?: p.token,
      vozDoServidor = prefs.getBoolean("vozDoServidor", p.vozDoServidor),
      falarRespostas = prefs.getBoolean("falarRespostas", p.falarRespostas),
      origemDaVoz = OrigemDaVoz.entries.firstOrNull { it.name == prefs.getString("origemDaVoz", null) } ?: p.origemDaVoz,
    )
  }

  override fun onCleared() {
    oculos.desligar()
    cliente.desligar()
    entrada.fechar()
    sessaoDosOculos?.desligar()
    saida.fechar()
  }
}
