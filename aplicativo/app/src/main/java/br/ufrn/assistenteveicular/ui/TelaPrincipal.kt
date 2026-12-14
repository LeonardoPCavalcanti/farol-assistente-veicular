package br.ufrn.assistenteveicular.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.togetherWith
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.GraphicEq
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.turno.Assistente
import br.ufrn.assistenteveicular.turno.Turno
import br.ufrn.assistenteveicular.turno.Voz
import androidx.lifecycle.compose.collectAsStateWithLifecycle



@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TelaPrincipal(a: Assistente, pedirMicrofone: (() -> Unit) -> Unit, abrirTutorial: () -> Unit) {
  val conversa by a.conversa.collectAsStateWithLifecycle()
  val voz by a.voz.collectAsStateWithLifecycle()
  val conexao by a.conexao.collectAsStateWithLifecycle()
  val aviso by a.aviso.collectAsStateWithLifecycle()
  val marcos by a.marcos.collectAsStateWithLifecycle()
  val repetindo by a.repetindo.collectAsStateWithLifecycle()
  val oculos by a.oculos.estado.collectAsStateWithLifecycle()
  val metaAi by a.oculos.metaAiInstalado.collectAsStateWithLifecycle()
  var ajustesAbertos by rememberSaveable { mutableStateOf(false) }
  var oculosAbertos by rememberSaveable { mutableStateOf(false) }
  var modoVoz by rememberSaveable { mutableStateOf(false) }
  val lista = rememberLazyListState()
  val foco = remember { FocusRequester() }

  // A ultima mensagem fica sempre a vista enquanto a resposta cresce.
  val ultimo = conversa.turnos.lastOrNull()
  LaunchedEffect(conversa.turnos.size, ultimo?.textoVisivel?.length, ultimo?.fase) {
    if (conversa.turnos.isNotEmpty()) lista.animateScrollToItem(conversa.turnos.lastIndex)
  }

  // Abrir o modo voz ja comeca a ouvir: e para isso que se abre.
  val abrirModoVoz = {
    modoVoz = true
    if (voz == Voz.Pronto) pedirMicrofone(a::tocarAnel)
  }
  val tocarOrbe = { if (voz == Voz.Pronto) pedirMicrofone(a::tocarAnel) else a.tocarAnel() }

  Box(Modifier.fillMaxSize().background(Cores.fundo)) {
    Column(Modifier.fillMaxSize().statusBarsPadding().imePadding()) {
      Cabecalho(
        conexao, oculos,
        aoAjustes = { ajustesAbertos = true }, aoOculos = { oculosAbertos = true }, aoAjuda = abrirTutorial,
        aoNova = a::novaConversa, temConversa = conversa.turnos.isNotEmpty(),
      )

      Box(Modifier.weight(1f).fillMaxWidth()) {
        if (conversa.turnos.isEmpty()) {
          BoasVindas(aoOrbe = abrirModoVoz, aoExemplo = { a.perguntar(it) })
        } else {
          LazyColumn(
            state = lista,
            contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 12.dp, bottom = 20.dp),
            verticalArrangement = Arrangement.spacedBy(28.dp),
          ) {
            items(conversa.turnos, key = { it.id }) {
              // Turno novo aparece; os outros abrem espaco com mola, sem pular.
              Box(Modifier.animateItem(fadeInSpec = tween(380, easing = Sai), placementSpec = spring(stiffness = Spring.StiffnessMediumLow), fadeOutSpec = tween(200))) {
                CartaoTurno(it, marcos[it.id], repetindo = repetindo == it.id, aoOuvirDeNovo = { a.ouvirDeNovo(it.id) })
              }
            }
          }
        }
      }

      // O aviso abre e fecha deslizando; o texto fica ate a saida terminar.
      var ultimoAviso by remember { mutableStateOf("") }
      LaunchedEffect(aviso) { aviso?.let { ultimoAviso = it } }
      AnimatedVisibility(
        aviso != null,
        enter = fadeIn(tween(220)) + expandVertically(tween(300, easing = Sai)),
        exit = fadeOut(tween(180)) + shrinkVertically(tween(240)),
      ) {
        Aviso(aviso ?: ultimoAviso, a::dispensarAviso)
      }

      BarraDeEntrada(
        voz = voz, foco = foco,
        aoEnviar = { a.perguntar(it) },
        aoVoz = abrirModoVoz,
        aoInterromper = a::interromper,
      )
    }

    AnimatedVisibility(modoVoz, enter = fadeIn() + scaleIn(initialScale = 0.96f), exit = fadeOut() + scaleOut(targetScale = 0.96f)) {
      ModoVoz(
        voz = voz, ultimo = ultimo, conexao = conexao, oculos = oculos,
        aoOrbe = tocarOrbe, aoOculos = { oculosAbertos = true },
        aoTeclado = { modoVoz = false; a.interromper(); foco.requestFocus() },
        aoFechar = { modoVoz = false; a.interromper() },
      )
    }
  }
  BackHandler(enabled = modoVoz) { modoVoz = false; a.interromper() }

  if (ajustesAbertos) {
    val estado = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = { ajustesAbertos = false }, sheetState = estado, containerColor = Cores.casco) {
      TelaAjustes(a, conexao, aoFechar = { ajustesAbertos = false })
    }
  }

  if (oculosAbertos) {
    val estado = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = { oculosAbertos = false }, sheetState = estado, containerColor = Cores.casco) {
      PainelDosOculos(oculos, metaAi, aoPassoAPasso = { oculosAbertos = false; modoVoz = false; abrirTutorial() })
    }
  }
}

/**
 * A barra de baixo, como nos aplicativos de conversa: escrever, ou tocar no
 * microfone para o modo voz. Enquanto o assistente responde, o botao vira
 * parar, para interromper sem abrir nada.
 */
@Composable
private fun BarraDeEntrada(voz: Voz, foco: FocusRequester, aoEnviar: (String) -> Unit, aoVoz: () -> Unit, aoInterromper: () -> Unit) {
  var texto by rememberSaveable { mutableStateOf("") }
  val enviar = { if (texto.isNotBlank()) { aoEnviar(texto); texto = "" } }
  val respondendo = voz == Voz.Pensando || voz == Voz.Falando
  Row(
    Modifier
      .fillMaxWidth()
      .navigationBarsPadding()
      .padding(start = 14.dp, end = 14.dp, top = 6.dp, bottom = 10.dp)
      .background(Cores.casco2, RoundedCornerShape(28.dp))
      .padding(start = 20.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Box(Modifier.weight(1f).padding(vertical = 8.dp)) {
      if (texto.isEmpty()) Text("Pergunte sobre o carro", style = MaterialTheme.typography.bodyLarge, color = Cores.tinta3)
      BasicTextField(
        value = texto, onValueChange = { texto = it },
        modifier = Modifier.fillMaxWidth().focusRequester(foco),
        textStyle = MaterialTheme.typography.bodyLarge.copy(color = Cores.tinta),
        cursorBrush = SolidColor(Cores.luz), maxLines = 4,
        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Send), keyboardActions = KeyboardActions(onSend = { enviar() }),
      )
    }
    Spacer(Modifier.width(8.dp))
    // O botao troca de papel (enviar, parar, falar) encolhendo um e crescendo o outro.
    val papel = when { texto.isNotBlank() -> 0; respondendo -> 1; else -> 2 }
    AnimatedContent(
      papel,
      transitionSpec = {
        (fadeIn(tween(200)) + scaleIn(tween(260, easing = Sai), initialScale = 0.6f)) togetherWith
          (fadeOut(tween(120)) + scaleOut(tween(160), targetScale = 0.6f))
      },
      label = "botao da barra",
    ) { p ->
      when (p) {
        0 -> BotaoRedondo(Icons.AutoMirrored.Rounded.Send, "Enviar", principal = true, aoTocar = enviar)
        1 -> BotaoRedondo(Icons.Rounded.Stop, "Interromper a resposta", principal = false, aoTocar = aoInterromper)
        else -> BotaoRedondo(Icons.Rounded.GraphicEq, "Falar com o assistente", principal = true, aoTocar = aoVoz)
      }
    }
  }
}
