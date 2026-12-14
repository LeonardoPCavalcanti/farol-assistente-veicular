package br.ufrn.assistenteveicular.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.turno.Voz
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/**
 * O orbe de voz. E o alvo grande do modo voz, para tocar sem olhar, e o desenho
 * diz o estado de longe sem texto: parado respira devagar, ouvindo cresce com a
 * voz do motorista, procurando tem um arco girando em volta, falando ondula.
 */
@Composable
fun Orbe(voz: Voz, tamanho: Dp, modifier: Modifier = Modifier, aoTocar: (() -> Unit)? = null) {
  val t = rememberInfiniteTransition(label = "orbe")
  val giro by t.animateFloat(0f, 360f, infiniteRepeatable(tween(1600, easing = LinearEasing)), label = "giro")
  val fase by t.animateFloat(0f, (2 * PI).toFloat(), infiniteRepeatable(tween(1300, easing = LinearEasing)), label = "fase")
  val respiro by t.animateFloat(0f, 1f, infiniteRepeatable(tween(2200), RepeatMode.Reverse), label = "respiro")
  // RMS do reconhecedor vai de uns -2 dB (silencio) a 10 dB (fala alta).
  val nivelAlvo = if (voz is Voz.Ouvindo) ((voz.nivel + 2f) / 12f).coerceIn(0f, 1f) else 0f
  val nivel by animateFloatAsState(nivelAlvo, tween(110), label = "nivel")

  val descricao = when (voz) {
    Voz.Pronto -> "Falar com o assistente"
    is Voz.Ouvindo -> "Ouvindo. Toque para enviar"
    Voz.Pensando -> "Procurando a resposta. Toque para interromper"
    Voz.Falando -> "Falando. Toque para interromper"
  }
  val toque = if (aoTocar != null) {
    Modifier
      .clickable(remember { MutableInteractionSource() }, indication = null, role = Role.Button, onClick = aoTocar)
      .semantics { contentDescription = descricao }
  } else Modifier

  Box(modifier.size(tamanho).then(toque), contentAlignment = Alignment.Center) {
    Canvas(Modifier.size(tamanho)) {
      val r = size.minDimension / 2
      val escala = when (voz) {
        Voz.Pronto -> 0.62f + 0.03f * respiro
        is Voz.Ouvindo -> 0.62f + 0.16f * nivel
        Voz.Pensando -> 0.56f + 0.02f * respiro
        Voz.Falando -> 0.64f
      }
      // Halo: o brilho em volta, mais forte quando o assistente esta ativo.
      val halo = when (voz) {
        Voz.Pronto -> 0.18f
        is Voz.Ouvindo -> 0.28f + 0.35f * nivel
        Voz.Pensando -> 0.22f
        Voz.Falando -> 0.38f
      }
      drawCircle(
        Brush.radialGradient(listOf(Cores.luz.copy(alpha = halo), Color.Transparent), center, r),
        r,
      )
      val raio = r * escala
      if (voz == Voz.Falando) esfera(ondulada(raio, fase), raio) else esfera(null, raio)
      if (voz == Voz.Pensando) {
        rotate(giro) {
          drawArc(
            Brush.sweepGradient(listOf(Color.Transparent, Cores.luzClara, Color.Transparent), center),
            0f, 300f, false,
            topLeft = Offset(center.x - raio * 1.22f, center.y - raio * 1.22f),
            size = androidx.compose.ui.geometry.Size(raio * 2.44f, raio * 2.44f),
            style = Stroke(r * 0.035f, cap = StrokeCap.Round),
          )
        }
      }
    }
  }
}

/** Contorno com tres ondas somadas: parece voz, e nao uma senoide so. */
private fun DrawScope.ondulada(raio: Float, fase: Float): Path = Path().apply {
  val n = 96
  for (i in 0..n) {
    val a = (i.toFloat() / n) * 2f * PI.toFloat()
    val d = raio * (1f + 0.045f * sin(3 * a + fase * 2) + 0.03f * sin(5 * a - fase * 3) + 0.02f * sin(7 * a + fase))
    val x = center.x + d * cos(a)
    val y = center.y + d * sin(a)
    if (i == 0) moveTo(x, y) else lineTo(x, y)
  }
  close()
}

// A esfera: luz de cima e a esquerda, quase branca no centro como o filamento,
// esquentando para o ambar e escurecendo na borda, como a lente de um farol.
private fun DrawScope.esfera(contorno: Path?, raio: Float) {
  val luz = Offset(center.x - raio * 0.35f, center.y - raio * 0.4f)
  val pincel = Brush.radialGradient(
    0f to Color(0xFFFFF7E3), 0.35f to Cores.luzClara, 0.75f to Cores.luz, 1f to Color(0xFF8A5A14),
    center = luz, radius = raio * 1.55f,
  )
  if (contorno != null) drawPath(contorno, pincel) else drawCircle(pincel, raio)
}

/** O mesmo orbe em miniatura, como avatar do assistente na conversa. */
@Composable
fun OrbePequeno(ativo: Boolean, tamanho: Dp = 28.dp) {
  Orbe(if (ativo) Voz.Pensando else Voz.Pronto, tamanho)
}
