package br.ufrn.assistenteveicular.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos
import br.ufrn.assistenteveicular.oculos.PACOTE_META_AI
import br.ufrn.assistenteveicular.rede.Conexao
import br.ufrn.assistenteveicular.turno.Assistente
import androidx.lifecycle.compose.collectAsStateWithLifecycle

/*
 * Passo a passo da primeira vez (06/11/2026): do telefone de fabrica ate a
 * primeira resposta saindo pelos oculos. A ordem importa: sem o modo
 * desenvolvedor nao ha depuracao USB, sem ela o computador nao instala o app,
 * e o canal de teste do Meta AI pede os oculos ja pareados.
 *
 * Desde 06/11 a conversa vai pela rede Wi-Fi; o cabo instala o app e, sem
 * Wi-Fi, e a alternativa (adb reverse). E o canal Beta do Developer Center
 * substitui o modo desenvolvedor do Meta AI, que precisa ficar desligado.
 *
 * Onde o telefone sabe responder, o passo confere sozinho (Settings.Global,
 * rotas de audio, conexao com o servidor). As chaves do Meta AI ficam dentro do
 * app da Meta e nao sao visiveis daqui: esse passo so pede para conferir.
 */

private enum class Conferencia { MODO_DESENVOLVEDOR, DEPURACAO_USB, META_AI, OCULOS, SERVIDOR }

private enum class Atalho { SOBRE_O_TELEFONE, OPCOES_DO_DESENVOLVEDOR, META_AI, BLUETOOTH }

private data class Item(val texto: String, val comando: String? = null)

private data class Passo(
  val titulo: String,
  val convite: String,
  val itens: List<Item>,
  val conferencias: List<Conferencia> = emptyList(),
  val atalho: Atalho? = null,
  val nota: String? = null,
)

private val PASSOS = listOf(
  Passo(
    "Vamos preparar tudo",
    "O Farol é um protótipo de TCC. Ele funciona só com este telefone e o servidor no computador; os óculos são opcionais e ficaram como trabalho futuro. Siga na ordem: o aplicativo confere com você sempre que puder.",
    listOf(
      Item("Este telefone Android, com bateria."),
      Item("Um computador com a pasta do Farol, onde roda o servidor, na mesma rede Wi-Fi do telefone."),
      Item("Um cabo USB que passe dados, para instalar o Farol. Sem Wi-Fi, ele também leva a conversa."),
      Item("Os óculos Ray-Ban Meta, só se quiser testar o caminho dos óculos."),
    ),
    nota = "Sem óculos? Depois da depuração USB, toque em Próximo nos passos do app da Meta e dos óculos, até chegar ao servidor.",
  ),
  Passo(
    "Ligue o modo desenvolvedor do telefone",
    "É um menu escondido do Android. Parece coisa de outro mundo, mas são só sete toques.",
    listOf(
      Item("Abra Configurações > Sobre o telefone."),
      Item("Toque 7 vezes em \"Número da versão\". No Xiaomi, toque na versão do HyperOS (ou do MIUI)."),
      Item("Se o telefone pedir, digite o seu PIN."),
      Item("Pronto quando aparecer \"Você agora é um desenvolvedor\"."),
    ),
    conferencias = listOf(Conferencia.MODO_DESENVOLVEDOR),
    atalho = Atalho.SOBRE_O_TELEFONE,
  ),
  Passo(
    "Libere a depuração USB",
    "É ela que deixa o computador instalar o Farol no telefone.",
    listOf(
      Item("Abra as Opções do desenvolvedor. Em alguns aparelhos ficam em Configurações > Sistema."),
      Item("Ligue \"Depuração USB\". No Xiaomi, ligue também \"Instalar via USB\"."),
      Item("Ligue o cabo e, no aviso do telefone, marque \"Sempre permitir deste computador\"."),
      Item("No computador, este comando deve listar o telefone:", comando = "adb devices"),
    ),
    conferencias = listOf(Conferencia.DEPURACAO_USB),
    atalho = Atalho.OPCOES_DO_DESENVOLVEDOR,
  ),
  Passo(
    "Prepare o app Meta AI",
    "Os óculos se configuram pelo app da Meta. Com tudo atualizado, metade do caminho está feita.",
    listOf(
      Item("Instale o Meta AI pela Play Store e entre com a sua conta."),
      Item("Pareie os óculos seguindo as telas do app."),
      Item("Atualize o app e o software dos óculos. A versão dos óculos fica em Dispositivos > engrenagem > Geral > Sobre."),
    ),
    conferencias = listOf(Conferencia.META_AI),
    atalho = Atalho.META_AI,
  ),
  Passo(
    "Entre no canal de teste do Farol",
    "Este é o passo que abre os óculos para o Farol, inclusive pelo \"Hey Meta\". Falta pouco!",
    listOf(
      Item("Aceite o convite do Farol em wearables.meta.com/invites, com a mesma conta do Meta AI."),
      Item("Com os óculos ligados e conectados, abra o Meta AI e vá no menu dos óculos > Configurações > Release Channel > Confirm."),
      Item("Deixe o modo desenvolvedor do Meta AI desligado: com ele ligado, o canal de teste não vale."),
      Item("Ligue \"Launch with 'Hey Meta'\"."),
    ),
    atalho = Atalho.META_AI,
    nota = "Essas chaves moram dentro do Meta AI e o Farol não consegue enxergá-las daqui. Confira no app.",
  ),
  Passo(
    "Conecte os óculos a este telefone",
    "Quase lá! A resposta chega até você pelo Bluetooth, então os óculos precisam estar ligados a este telefone.",
    listOf(
      Item("Ligue o Bluetooth do telefone."),
      Item("Ligue os óculos e deixe-os perto do telefone."),
      Item("Se não aparecerem, abra o Bluetooth e confira se estão conectados, não só pareados."),
    ),
    conferencias = listOf(Conferencia.OCULOS),
    atalho = Atalho.BLUETOOTH,
  ),
  Passo(
    "Ligue o servidor",
    "O Farol pensa no computador. Com o servidor no ar, as respostas começam a chegar.",
    listOf(
      Item("No computador, dentro da pasta servidor, rode:", comando = "npm start"),
      Item("Na entrada do Farol, use o endereço da rede que o servidor mostra ao subir (por exemplo 192.168.0.20:8787) e a chave API_TOKEN do servidor/.env."),
      Item("Sem Wi-Fi, pelo cabo: rode este comando e entre com ws://localhost:8787 e a chave vazia:", comando = "adb reverse tcp:8787 tcp:8787"),
    ),
    conferencias = listOf(Conferencia.SERVIDOR),
  ),
  Passo(
    "Faça o primeiro teste",
    "Tudo pronto. Agora é com você!",
    listOf(
      Item("Toque no orbe e pergunte: \"Onde fica o estepe?\""),
      Item("A resposta sai pelos óculos, frase por frase, sem esperar o fim."),
      Item("Na resposta, \"Como cheguei\" mostra cada passo e quanto tempo levou."),
    ),
    conferencias = listOf(Conferencia.OCULOS, Conferencia.SERVIDOR),
    nota = "O toque no orbe sempre começa a conversa. Com o canal de teste confirmado, \"Hey Meta, open the Car Mentor app\", em inglês, também abre o Farol já ouvindo.",
  ),
)

private fun ligadoNoSistema(c: Context, chave: String) = Settings.Global.getInt(c.contentResolver, chave, 0) == 1

@Composable
fun Tutorial(a: Assistente, aoFechar: () -> Unit, passoInicial: Int = 0) {
  val contexto = LocalContext.current
  val oculos by a.oculos.estado.collectAsStateWithLifecycle()
  val metaAi by a.oculos.metaAiInstalado.collectAsStateWithLifecycle()
  val conexao by a.conexao.collectAsStateWithLifecycle()
  var passo by rememberSaveable { mutableIntStateOf(passoInicial) }
  // As chaves do Android mudam fora daqui: le de novo ao voltar dos Ajustes.
  var desenvolvedor by remember { mutableStateOf(false) }
  var depuracao by remember { mutableStateOf(false) }
  LifecycleResumeEffect(Unit) {
    desenvolvedor = ligadoNoSistema(contexto, Settings.Global.DEVELOPMENT_SETTINGS_ENABLED)
    depuracao = ligadoNoSistema(contexto, Settings.Global.ADB_ENABLED)
    a.oculos.atualizar()
    onPauseOrDispose {}
  }
  BackHandler { if (passo > 0) passo-- else aoFechar() }

  val ultimo = passo == PASSOS.lastIndex
  Column(
    Modifier.fillMaxSize().background(Cores.fundo)
      // Toque fora dos botoes nao atravessa para a tela de baixo.
      .clickable(remember { MutableInteractionSource() }, indication = null) {}
      .statusBarsPadding().navigationBarsPadding(),
  ) {
    Row(Modifier.fillMaxWidth().padding(start = 22.dp, end = 6.dp, top = 6.dp), verticalAlignment = Alignment.CenterVertically) {
      Text("Passo ${passo + 1} de ${PASSOS.size}", style = MaterialTheme.typography.labelLarge, color = Cores.tinta3, modifier = Modifier.weight(1f))
      IconButton(onClick = aoFechar) { Icon(Icons.Rounded.Close, "Fechar o passo a passo", tint = Cores.tinta2) }
    }
    Progresso(passo, PASSOS.size, Modifier.padding(horizontal = 22.dp))

    // Avancar entra pela direita, voltar pela esquerda.
    AnimatedContent(
      passo,
      transitionSpec = {
        val ida = if (targetState > initialState) 1 else -1
        (fadeIn(tween(260)) + slideInHorizontally(tween(320, easing = Sai)) { it / 6 * ida }) togetherWith
          (fadeOut(tween(140)) + slideOutHorizontally(tween(200)) { -it / 6 * ida })
      },
      modifier = Modifier.weight(1f),
      label = "passo",
    ) { i ->
      val p = PASSOS[i]
      Column(
        Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 22.dp, vertical = 24.dp),
        verticalArrangement = Arrangement.spacedBy(18.dp),
      ) {
        Text(p.titulo, style = MaterialTheme.typography.headlineSmall, color = Cores.tinta, modifier = Modifier.semantics { heading() })
        Text(p.convite, style = MaterialTheme.typography.bodyLarge, color = Cores.tinta2)
        Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
          p.itens.forEachIndexed { n, item -> LinhaDoPasso(n + 1, item) }
        }
        if (p.conferencias.isNotEmpty()) {
          Column(
            Modifier.fillMaxWidth().background(Cores.casco, RoundedCornerShape(16.dp)).border(1.dp, Cores.linha, RoundedCornerShape(16.dp)).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp),
          ) {
            p.conferencias.forEach { c ->
              when (c) {
                Conferencia.MODO_DESENVOLVEDOR -> Conferido(
                  desenvolvedor, "Modo desenvolvedor",
                  if (desenvolvedor) "Ligado. Muito bem!" else "Ainda desligado. Faça os sete toques e volte aqui.",
                )
                Conferencia.DEPURACAO_USB -> Conferido(
                  depuracao, "Depuração USB",
                  if (depuracao) "Ligada. O computador já pode falar com o telefone." else "Ainda desligada.",
                )
                Conferencia.META_AI -> Conferido(
                  metaAi, "App Meta AI",
                  if (metaAi) "Instalado neste telefone." else "Ainda não encontrado neste telefone.",
                )
                Conferencia.OCULOS -> {
                  val l = ler(oculos)
                  Conferido(l.ok, l.curto, if (l.ok) (oculos as EstadoDosOculos.Conectados).nome else l.longo)
                }
                Conferencia.SERVIDOR -> ConferenciaDoServidor(conexao)
              }
            }
          }
        }
        p.nota?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = Cores.tinta3) }
        p.atalho?.let { BotaoDoAtalho(it, metaAi, contexto) }
      }
    }

    Row(
      Modifier.fillMaxWidth().padding(horizontal = 22.dp, vertical = 14.dp),
      horizontalArrangement = Arrangement.spacedBy(10.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
      if (passo > 0) Botao("Voltar", principal = false) { passo-- }
      Spacer(Modifier.weight(1f))
      Botao(if (ultimo) "Começar a usar" else if (passo == 0) "Vamos lá" else "Próximo", principal = true) {
        if (ultimo) aoFechar() else passo++
      }
    }
  }
}

@Composable
private fun Progresso(atual: Int, total: Int, modifier: Modifier = Modifier) {
  Row(modifier.fillMaxWidth().padding(top = 6.dp), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
    repeat(total) { i ->
      val cor by animateColorAsState(if (i <= atual) Cores.luz else Cores.casco2, tween(300), label = "progresso")
      Box(Modifier.weight(1f).height(4.dp).background(cor, CircleShape))
    }
  }
}

@Composable
private fun LinhaDoPasso(n: Int, item: Item) {
  Row(verticalAlignment = Alignment.Top) {
    Box(Modifier.size(24.dp).background(Cores.luzFundo, CircleShape), contentAlignment = Alignment.Center) {
      Text("$n", style = MaterialTheme.typography.labelMedium, color = Cores.luzClara, textAlign = TextAlign.Center)
    }
    Spacer(Modifier.width(12.dp))
    Column(Modifier.weight(1f).padding(top = 2.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
      Text(item.texto, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta)
      item.comando?.let {
        Text(
          it, style = MaterialTheme.typography.bodyMedium.copy(fontFamily = FontFamily.Monospace), color = Cores.luzClara,
          modifier = Modifier.fillMaxWidth().background(Cores.casco2, RoundedCornerShape(10.dp)).padding(horizontal = 12.dp, vertical = 10.dp),
        )
      }
    }
  }
}

@Composable
private fun ConferenciaDoServidor(c: Conexao) = when (c) {
  is Conexao.Ligada -> Conferido(true, "Servidor conectado", "As respostas já podem chegar.")
  is Conexao.Conectando -> Conferido(false, "Procurando o servidor", "Tentativa ${c.tentativa}. Confira se ele está rodando.")
  is Conexao.Falhou -> Conferido(false, "Ainda sem servidor", c.motivo)
  Conexao.Desligada -> Conferido(false, "Servidor ainda não informado", "Ao fechar o passo a passo, a tela de entrada pede o endereço.")
}

@Composable
private fun BotaoDoAtalho(atalho: Atalho, metaAi: Boolean, contexto: Context) {
  val (texto, abrir) = when (atalho) {
    Atalho.SOBRE_O_TELEFONE -> "Abrir Sobre o telefone" to { contexto.abrir(Intent(Settings.ACTION_DEVICE_INFO_SETTINGS)) }
    Atalho.OPCOES_DO_DESENVOLVEDOR -> "Abrir as Opções do desenvolvedor" to { contexto.abrir(Intent(Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS)) }
    Atalho.BLUETOOTH -> "Abrir o Bluetooth" to { contexto.abrirBluetooth() }
    Atalho.META_AI -> if (metaAi) {
      "Abrir o Meta AI" to { contexto.packageManager.getLaunchIntentForPackage(PACOTE_META_AI)?.let(contexto::abrir) ?: false }
    } else {
      "Instalar o Meta AI" to {
        contexto.abrir(Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=$PACOTE_META_AI"))) ||
          contexto.abrir(Intent(Intent.ACTION_VIEW, Uri.parse("https://play.google.com/store/apps/details?id=$PACOTE_META_AI")))
      }
    }
  }
  Botao(texto, principal = false) { abrir() }
}
