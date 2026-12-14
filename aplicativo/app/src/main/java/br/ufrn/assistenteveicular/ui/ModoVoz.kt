package br.ufrn.assistenteveicular.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.tween
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos
import br.ufrn.assistenteveicular.rede.Conexao
import br.ufrn.assistenteveicular.turno.Turno
import br.ufrn.assistenteveicular.turno.Voz

/**
 * Modo voz, a tela para o carro: o orbe grande no meio, o que foi entendido e a
 * resposta em letra grande, e tres botoes no alcance do polegar. Tocar no orbe
 * faz a coisa obvia em cada estado: falar, enviar ou interromper.
 */
@Composable
internal fun ModoVoz(
  voz: Voz, ultimo: Turno?, conexao: Conexao, oculos: EstadoDosOculos,
  aoOrbe: () -> Unit, aoOculos: () -> Unit, aoTeclado: () -> Unit, aoFechar: () -> Unit,
) {
  Box(
    Modifier
      .fillMaxSize()
      .background(Cores.fundo)
      .background(Brush.radialGradient(listOf(Cores.luzFundo, Cores.fundo), radius = 1400f))
      // Toque fora dos botoes nao atravessa para a conversa embaixo.
      .clickable(remember { MutableInteractionSource() }, indication = null) {},
  ) {
    Column(
      Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(horizontal = 24.dp),
      horizontalAlignment = Alignment.CenterHorizontally,
    ) {
      // A luz de nao prosseguir fica no topo enquanto o turno dela estiver na tela.
      val alerta = ultimo?.alertaVisivel
      if (alerta != null) {
        Row(
          Modifier.padding(top = 16.dp).surgir(deslocamento = -12f, duracaoMs = 420).fillMaxWidth()
            .background(Cores.vermelhoForte, RoundedCornerShape(18.dp)).padding(14.dp),
          verticalAlignment = Alignment.CenterVertically,
        ) {
          Icon(Icons.Rounded.Warning, null, tint = Cores.tinta, modifier = Modifier.size(28.dp))
          Spacer(Modifier.width(12.dp))
          Column {
            Text("Luz de não prosseguir", style = MaterialTheme.typography.titleMedium, color = Cores.tinta)
            Text(alerta, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta)
          }
        }
      } else {
        // Sem alerta, o topo diz por onde a resposta vai sair.
        PilulaDosOculos(oculos, aoOculos, Modifier.padding(top = 16.dp))
      }

      Spacer(Modifier.weight(0.8f))
      Orbe(voz, 260.dp, aoTocar = aoOrbe)
      Spacer(Modifier.size(18.dp))
      val estadoDaVoz = when (voz) {
        Voz.Pronto -> if (conexao is Conexao.Ligada) "Toque no orbe para falar" else "Sem conexão com o servidor"
        is Voz.Ouvindo -> "Ouvindo"
        Voz.Pensando -> "Procurando a resposta"
        Voz.Falando -> "Falando"
      }
      // O estado novo sobe e o antigo sai por cima.
      AnimatedContent(
        estadoDaVoz,
        transitionSpec = {
          (fadeIn(tween(260)) + slideInVertically(tween(300, easing = Sai)) { it / 2 }) togetherWith
            (fadeOut(tween(150)) + slideOutVertically(tween(200)) { -it / 2 })
        },
        label = "estado da voz",
      ) {
        Text(it, style = MaterialTheme.typography.labelLarge, color = if (voz == Voz.Pronto) Cores.tinta3 else Cores.luzClara)
      }
      Spacer(Modifier.size(18.dp))
      // O que aparece embaixo do orbe: a fala sendo entendida, ou a resposta.
      Column(Modifier.weight(1f).fillMaxWidth().verticalScroll(rememberScrollState()), horizontalAlignment = Alignment.CenterHorizontally) {
        when {
          voz is Voz.Ouvindo -> Text(voz.parcial.ifEmpty { " " }, style = MaterialTheme.typography.headlineSmall, color = Cores.tinta, textAlign = TextAlign.Center)
          ultimo != null -> {
            Text(ultimo.pergunta, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta3, textAlign = TextAlign.Center)
            Spacer(Modifier.size(10.dp))
            val resposta = ultimo.textoVisivel.ifBlank { ultimo.falaDeErro ?: "" }
            if (resposta.isNotBlank()) Text(resposta, style = MaterialTheme.typography.titleLarge, color = Cores.tinta, textAlign = TextAlign.Center)
          }
        }
      }

      Row(
        Modifier.fillMaxWidth().padding(bottom = 18.dp, top = 8.dp),
        horizontalArrangement = Arrangement.SpaceEvenly, verticalAlignment = Alignment.CenterVertically,
      ) {
        BotaoRedondo(Icons.Rounded.Keyboard, "Escrever a pergunta", principal = false, tamanho = 56.dp, aoTocar = aoTeclado)
        BotaoRedondo(
          when (voz) { Voz.Pronto -> Icons.Rounded.Mic; is Voz.Ouvindo -> Icons.AutoMirrored.Rounded.Send; else -> Icons.Rounded.Stop },
          when (voz) { Voz.Pronto -> "Falar"; is Voz.Ouvindo -> "Enviar o que falei"; else -> "Interromper" },
          principal = true, tamanho = 76.dp, aoTocar = aoOrbe,
        )
        BotaoRedondo(Icons.Rounded.Close, "Sair do modo voz", principal = false, tamanho = 56.dp, aoTocar = aoFechar)
      }
    }
  }
}
