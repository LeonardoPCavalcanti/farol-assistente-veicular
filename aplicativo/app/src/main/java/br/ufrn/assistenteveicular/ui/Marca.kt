package br.ufrn.assistenteveicular.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser

/**
 * A marca: a luz-espia do farol baixo do painel, a lente acesa com quatro
 * fachos descendo para a pista, igual a das paginas web. Desenhada no espaco
 * 32x32 do SVG e escalada para o tamanho pedido.
 */
private val LENTE_DA_MARCA = PathParser()
  .parsePathString("M12.6 9.1c-4.6 0-7.5 3-7.5 6.9s2.9 6.9 7.5 6.9c.9 0 1.5-.6 1.5-1.5V10.6c0-.9-.6-1.5-1.5-1.5z")
  .toPath()
private val FACHOS_DA_MARCA = listOf(
  Offset(17.3f, 10.9f) to Offset(22.2f, 12.6f),
  Offset(17.3f, 14.3f) to Offset(25.4f, 17.1f),
  Offset(17.3f, 17.7f) to Offset(25.4f, 20.5f),
  Offset(17.3f, 21.1f) to Offset(22.2f, 22.8f),
)

@Composable
fun MarcaDoFarol(modifier: Modifier = Modifier) = Canvas(modifier) {
  scale(size.minDimension / 32f, pivot = Offset.Zero) {
    val canto = androidx.compose.ui.geometry.CornerRadius(9f)
    val lado = androidx.compose.ui.geometry.Size(32f, 32f)
    drawRoundRect(Brush.verticalGradient(listOf(Color(0xFF262E3B), Color(0xFF11161D)), 0f, 32f), size = lado, cornerRadius = canto)
    drawRoundRect(
      Brush.radialGradient(listOf(Color(0x42F5C76B), Color(0x00F5C76B)), center = Offset(11f, 16f), radius = 13f),
      size = lado, cornerRadius = canto,
    )
    drawRoundRect(
      Color.White.copy(alpha = 0.1f), Offset(0.3f, 0.3f), androidx.compose.ui.geometry.Size(31.4f, 31.4f),
      androidx.compose.ui.geometry.CornerRadius(8.7f), style = Stroke(0.6f),
    )
    drawPath(
      LENTE_DA_MARCA,
      Brush.linearGradient(
        0f to Color(0xFFFFE9B8), 0.5f to Color(0xFFF5C76B), 1f to Color(0xFFE3A03A),
        start = Offset(5f, 9f), end = Offset(15f, 23f),
      ),
    )
    drawPath(
      Path().apply { moveTo(11.2f, 12.1f); cubicTo(9.3f, 12.4f, 8.1f, 13.9f, 8f, 15.7f) },
      Color(0xCCFFFAEA), style = Stroke(1.1f, cap = StrokeCap.Round),
    )
    val facho = Brush.horizontalGradient(listOf(Color(0xFFFFDC94), Color(0xCCF0B24A)), 17f, 26f)
    for ((de, ate) in FACHOS_DA_MARCA) drawLine(facho, de, ate, 2.1f, StrokeCap.Round)
  }
}
