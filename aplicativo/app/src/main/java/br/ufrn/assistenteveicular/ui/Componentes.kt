package br.ufrn.assistenteveicular.ui

import androidx.compose.material3.ripple
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

@Composable
internal fun Aviso(texto: String, aoFechar: () -> Unit) {
  Row(
    Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 4.dp)
      .background(Cores.avisoFundo, RoundedCornerShape(14.dp)).padding(start = 14.dp, top = 2.dp, bottom = 2.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Text(texto, style = MaterialTheme.typography.bodyMedium, color = Cores.aviso, modifier = Modifier.weight(1f))
    IconButton(onClick = aoFechar) { Icon(Icons.Rounded.Close, "Fechar aviso", tint = Cores.aviso) }
  }
}

@Composable
internal fun BotaoRedondo(icone: ImageVector, descricao: String, principal: Boolean, tamanho: Dp = 46.dp, aoTocar: () -> Unit) {
  val toque = remember { MutableInteractionSource() }
  Box(
    Modifier
      .size(tamanho)
      .pressionavel(toque)
      .clip(CircleShape)
      .background(if (principal) Cores.luz else Cores.casco)
      .border(1.dp, if (principal) Color.Transparent else Cores.linha, CircleShape)
      .clickable(toque, indication = ripple(), role = Role.Button, onClickLabel = descricao, onClick = aoTocar),
    contentAlignment = Alignment.Center,
  ) {
    Icon(icone, descricao, tint = if (principal) Cores.fundo else Cores.tinta, modifier = Modifier.size(tamanho * 0.48f))
  }
}

@Composable
internal fun Botao(texto: String, principal: Boolean, aoTocar: () -> Unit) {
  Text(
    texto, style = MaterialTheme.typography.labelLarge, color = if (principal) Cores.fundo else Cores.luzClara,
    modifier = Modifier
      .clip(RoundedCornerShape(14.dp))
      .background(if (principal) Cores.luz else Cores.luzFundo)
      .clickable(role = Role.Button, onClick = aoTocar)
      .padding(horizontal = 18.dp, vertical = 12.dp),
  )
}
