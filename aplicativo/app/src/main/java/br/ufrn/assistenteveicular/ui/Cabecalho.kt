package br.ufrn.assistenteveicular.ui

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.togetherWith
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.HelpOutline
import androidx.compose.material.icons.rounded.AddComment
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos
import br.ufrn.assistenteveicular.rede.Conexao

@Composable
internal fun Cabecalho(
  conexao: Conexao, oculos: EstadoDosOculos,
  aoAjustes: () -> Unit, aoOculos: () -> Unit, aoAjuda: () -> Unit, aoNova: () -> Unit, temConversa: Boolean,
) {
  Row(
    Modifier
      .fillMaxWidth()
      .drawBehind { drawLine(Cores.linha.copy(alpha = 0.6f), Offset(0f, size.height), Offset(size.width, size.height), 1f) }
      .padding(start = 18.dp, end = 6.dp, top = 6.dp, bottom = 6.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    MarcaDoFarol(Modifier.size(32.dp))
    Spacer(Modifier.width(10.dp))
    Column(Modifier.weight(1f)) {
      Text("Farol", style = MaterialTheme.typography.titleMedium, color = Cores.tinta, modifier = Modifier.semantics { heading() })
      SinalDaConexao(conexao, aoAjustes)
    }
    if (temConversa) IconButton(onClick = aoNova) { Icon(Icons.Rounded.AddComment, "Nova conversa", tint = Cores.tinta2) }
    BotaoDosOculos(oculos, aoOculos)
    IconButton(onClick = aoAjuda) { Icon(Icons.AutoMirrored.Rounded.HelpOutline, "Passo a passo", tint = Cores.tinta2) }
    IconButton(onClick = aoAjustes) { Icon(Icons.Rounded.Tune, "Ajustes do servidor", tint = Cores.tinta2) }
  }
}

@Composable
private fun SinalDaConexao(c: Conexao, aoTocar: () -> Unit) {
  val (cor, texto) = when (c) {
    is Conexao.Ligada -> Cores.luz to buildString {
      append("Conectado")
      c.servidor.llm?.let { append(", ${it.substringAfterLast('/')}") }
      if (c.servidor.voz != "nenhum") append(", voz ${c.servidor.voz}")
    }
    is Conexao.Conectando -> Cores.aviso to if (c.tentativa == 1) "Conectando ao servidor" else "Conectando, tentativa ${c.tentativa}"
    is Conexao.Falhou -> Cores.vermelho to "Sem servidor. Toque para ver por quê"
    Conexao.Desligada -> Cores.tinta3 to "Desligado"
  }
  // A cor do ponto muda devagar; enquanto conecta, o ponto pulsa.
  val corViva by animateColorAsState(cor, tween(400), label = "cor da conexao")
  val pulsando = c is Conexao.Conectando && !animacoesDesligadas()
  val pulso = if (pulsando) {
    rememberInfiniteTransition(label = "pulso").animateFloat(
      1f, 0.45f, infiniteRepeatable(tween(700, easing = Sai), RepeatMode.Reverse), label = "pulso",
    ).value
  } else 1f
  Row(Modifier.clickable(role = Role.Button, onClick = aoTocar).padding(vertical = 1.dp), verticalAlignment = Alignment.CenterVertically) {
    Box(
      Modifier.size(7.dp)
        .graphicsLayer { alpha = pulso; scaleX = 0.7f + 0.3f * pulso; scaleY = 0.7f + 0.3f * pulso }
        .background(corViva, CircleShape),
    )
    Spacer(Modifier.width(6.dp))
    AnimatedContent(texto, transitionSpec = { fadeIn(tween(250)) togetherWith fadeOut(tween(150)) }, label = "texto da conexao") {
      Text(it, style = MaterialTheme.typography.bodySmall, color = Cores.tinta3, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
  }
}
