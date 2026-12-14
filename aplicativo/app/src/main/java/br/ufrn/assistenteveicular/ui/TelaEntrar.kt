package br.ufrn.assistenteveicular.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalFocusManager
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.rede.DICA_DO_CABO
import br.ufrn.assistenteveicular.turno.Assistente
import br.ufrn.assistenteveicular.turno.EstadoDaEntrada
import androidx.lifecycle.compose.collectAsStateWithLifecycle



/*
 * Tela de entrada (05/11/2026). Antes o aplicativo abria na conversa, ligado
 * a ws://localhost:8787, e quem usava pela rede so descobria o endereco errado
 * quando a primeira pergunta falhava, ja com o carro andando. Agora a primeira
 * tela pede o endereco e a chave, confere no /saude e so deixa seguir quando o
 * servidor respondeu.
 *
 * O desenho e o mesmo da entrada do servidor: a pista vista do banco do
 * motorista, com o farol aceso (ui/PistaNoturna.kt), e o painel de vidro por cima. O vidro e de verdade: atras do painel
 * se desenha a mesma pista, deslocada para a posicao dele e borrada, entao o
 * que se ve pelo vidro e o que esta atras. A cena so anda quando o Android
 * nao pede animacoes desligadas, e nenhuma informacao depende dela.
 */

private val VidroFundo = Color(0x99151A20)
private val VidroBorda = Color(0x1FFFFFFF)
private val VidroBrilho = Color(0x14FFFFFF)

@Composable
fun TelaEntrar(a: Assistente, abrirTutorial: () -> Unit) {
  val estado by a.estadoDaEntrada.collectAsStateWithLifecycle()
  val ajustes by a.ajustes.collectAsStateWithLifecycle()
  val calmo = animacoesDesligadas()

  var tela by remember { mutableStateOf(IntSize.Zero) }
  // O farol acende ao abrir e o carro sai devagar. Enquanto confere o
  // servidor, o farol alto fica aceso: olhando mais longe antes de seguir.
  val cena = rememberCena(tela)
  val quadro = rememberQuadro(animar = !calmo, alto = estado is EstadoDaEntrada.Conferindo)
  var posicaoDoPainel by remember { mutableStateOf(Offset.Zero) }

  // Chegada do painel: sobe 16 dp e aparece, uma vez.
  val chegada = remember { Animatable(if (calmo) 1f else 0f) }
  LaunchedEffect(Unit) { chegada.animateTo(1f, tween(650)) }

  Box(
    Modifier.fillMaxSize().background(Cores.fundo).onGloballyPositioned { tela = it.size },
  ) {
    PistaNoturna(cena, quadro, Modifier.fillMaxSize())

    Column(
      Modifier.fillMaxSize().safeDrawingPadding().imePadding().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 24.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
      verticalArrangement = Arrangement.Center,
    ) {
      val forma = RoundedCornerShape(28.dp)
      Box(
        Modifier
          .widthIn(max = 440.dp).fillMaxWidth()
          .graphicsLayer { alpha = chegada.value; translationY = (1f - chegada.value) * 16.dp.toPx() }
          .onGloballyPositioned { posicaoDoPainel = it.positionInRoot() }
          .clip(forma)
          .border(1.dp, VidroBorda, forma),
      ) {
        // O vidro: a mesma pista, na posicao da tela que fica atras do painel, borrada.
        Canvas(Modifier.matchParentSize().blur(28.dp, BlurredEdgeTreatment(forma))) {
          val c = cena
          if (c != null) {
            translate(-posicaoDoPainel.x, -posicaoDoPainel.y) { desenharCena(c, quadro.value) }
          }
        }
        Box(Modifier.matchParentSize().background(VidroFundo))
        Box(Modifier.fillMaxWidth().height(1.dp).background(VidroBrilho))
        Formulario(
          estado = estado,
          enderecoInicial = ajustes.endereco,
          aoEntrar = a::entrar,
          aoEditar = a::editouEntrada,
        )
      }
      Spacer(Modifier.height(18.dp))
      Text(
        "Sem Wi-Fi, pelo cabo: ws://localhost:8787 com $DICA_DO_CABO, e a chave vazia.",
        style = MaterialTheme.typography.bodySmall, color = Cores.tinta3,
        modifier = Modifier.widthIn(max = 400.dp),
      )
      Spacer(Modifier.height(6.dp))
      Text(
        "Primeira vez? Veja o passo a passo", style = MaterialTheme.typography.labelLarge, color = Cores.luzClara,
        modifier = Modifier.clip(RoundedCornerShape(12.dp)).clickable(role = Role.Button, onClick = abrirTutorial)
          .padding(horizontal = 10.dp, vertical = 12.dp),
      )
    }
  }
}

@Composable
private fun Formulario(estado: EstadoDaEntrada, enderecoInicial: String, aoEntrar: (String, String) -> Unit, aoEditar: () -> Unit) {
  var endereco by rememberSaveable { mutableStateOf(enderecoInicial) }
  var chave by rememberSaveable { mutableStateOf("") }
  var mostrar by rememberSaveable { mutableStateOf(false) }
  val foco = LocalFocusManager.current
  val conferindo = estado == EstadoDaEntrada.Conferindo
  val recusa = (estado as? EstadoDaEntrada.Recusada)?.motivo
  val enviar = { foco.clearFocus(); aoEntrar(endereco, chave) }

  val cores = OutlinedTextFieldDefaults.colors(
    focusedBorderColor = Cores.luz, unfocusedBorderColor = Cores.linha, errorBorderColor = Cores.vermelho,
    focusedLabelColor = Cores.luz, unfocusedLabelColor = Cores.tinta3, cursorColor = Cores.luz,
    focusedTextColor = Cores.tinta, unfocusedTextColor = Cores.tinta,
    focusedContainerColor = Color(0x8C080A0D), unfocusedContainerColor = Color(0x8C080A0D),
    focusedSupportingTextColor = Cores.tinta3, unfocusedSupportingTextColor = Cores.tinta3,
  )

  Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 28.dp)) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
      MarcaDoFarol(Modifier.size(32.dp))
      Text("Farol", style = MaterialTheme.typography.titleLarge, color = Cores.tinta)
    }
    Spacer(Modifier.height(26.dp))
    Text("Entrar no Farol", style = MaterialTheme.typography.headlineMedium, color = Cores.tinta)
    Spacer(Modifier.height(8.dp))
    Text(
      "Diga ao aplicativo onde está o servidor. Ele confere antes de seguir.",
      style = MaterialTheme.typography.bodyMedium, color = Cores.tinta2,
    )
    Spacer(Modifier.height(24.dp))

    OutlinedTextField(
      value = endereco, onValueChange = { endereco = it; aoEditar() }, label = { Text("Endereço do servidor") },
      singleLine = true, enabled = !conferindo, isError = recusa != null && endereco.isBlank(),
      modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), colors = cores,
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri, imeAction = ImeAction.Next, autoCorrectEnabled = false),
      placeholder = { Text("192.168.0.20:8787", color = Cores.tinta3) },
      supportingText = { Text("O servidor mostra o endereço da rede ao subir. O telefone precisa estar no mesmo Wi-Fi.") },
    )
    Spacer(Modifier.height(6.dp))
    OutlinedTextField(
      value = chave, onValueChange = { chave = it; aoEditar() }, label = { Text("Chave de acesso") },
      singleLine = true, enabled = !conferindo,
      modifier = Modifier.fillMaxWidth(), shape = RoundedCornerShape(14.dp), colors = cores,
      visualTransformation = if (mostrar) VisualTransformation.None else PasswordVisualTransformation(),
      keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Password, imeAction = ImeAction.Go, autoCorrectEnabled = false),
      keyboardActions = KeyboardActions(onGo = { enviar() }),
      trailingIcon = {
        IconButton(onClick = { mostrar = !mostrar }) {
          Icon(if (mostrar) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility,
            if (mostrar) "Esconder a chave" else "Mostrar a chave", tint = Cores.tinta3)
        }
      },
      supportingText = { Text("O API_TOKEN do servidor/.env. Só pelo cabo fica vazia.") },
    )

    AnimatedVisibility(recusa != null, enter = fadeIn() + expandVertically(), exit = fadeOut() + shrinkVertically()) {
      Row(
        Modifier.padding(top = 10.dp).fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(Cores.vermelhoFundo)
          .padding(12.dp).semantics { liveRegion = LiveRegionMode.Assertive },
        horizontalArrangement = Arrangement.spacedBy(10.dp),
      ) {
        Icon(Icons.Rounded.ErrorOutline, null, tint = Cores.vermelho, modifier = Modifier.size(20.dp))
        Text(recusa.orEmpty(), style = MaterialTheme.typography.bodyMedium, color = Color(0xFFFFD2D4))
      }
    }

    Spacer(Modifier.height(20.dp))
    Box(
      Modifier.fillMaxWidth().height(54.dp).clip(RoundedCornerShape(14.dp))
        .background(if (conferindo) Cores.luzClara else Cores.luz)
        .clickable(enabled = !conferindo, role = Role.Button, onClick = enviar),
      contentAlignment = Alignment.Center,
    ) {
      Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
        if (conferindo) CircularProgressIndicator(Modifier.size(18.dp), color = Cores.fundo, strokeWidth = 2.dp)
        Text(if (conferindo) "Conferindo o servidor" else "Entrar", style = MaterialTheme.typography.labelLarge, color = Cores.fundo)
      }
    }
  }
}
