package br.ufrn.assistenteveicular.ui

import android.provider.Settings
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.CubicBezierEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.interaction.InteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp

/*
 * Vocabulario de movimento do aplicativo, o mesmo da web (servidor/web/farol.css):
 * entrar sobe 10 a 16 dp e aparece com a curva "sai"; responder ao toque e uma
 * mola curta. So transformacao e opacidade, nunca tamanho de layout, e nada
 * anima quando o Android esta com as animacoes desligadas (acessibilidade ou
 * opcoes do desenvolvedor). Nenhuma informacao depende de animacao.
 */

/** A curva de entrada da web: cubic-bezier(.2,.7,.2,1). */
val Sai = CubicBezierEasing(0.2f, 0.7f, 0.2f, 1f)

/** true quando o Android pede animacoes desligadas. */
@Composable
fun animacoesDesligadas(): Boolean {
  val contexto = LocalContext.current
  return remember {
    Settings.Global.getFloat(contexto.contentResolver, Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f
  }
}

/** Encolhe um pouco enquanto o dedo aperta e volta com mola. */
fun Modifier.pressionavel(interacao: InteractionSource): Modifier = composed {
  val apertado by interacao.collectIsPressedAsState()
  val escala by animateFloatAsState(
    if (apertado) 0.95f else 1f,
    spring(dampingRatio = Spring.DampingRatioMediumBouncy, stiffness = Spring.StiffnessMedium),
    label = "pressao",
  )
  graphicsLayer { scaleX = escala; scaleY = escala }
}

/**
 * Entra uma vez, quando aparece pela primeira vez: sobe `deslocamento` e
 * aparece, depois de `atrasoMs`. Para escalonar uma lista, atraso = i x 45 ms.
 */
fun Modifier.surgir(atrasoMs: Int = 0, deslocamento: Float = 14f, duracaoMs: Int = 520): Modifier = composed {
  val calmo = animacoesDesligadas()
  val p = remember { Animatable(if (calmo) 1f else 0f) }
  LaunchedEffect(Unit) { if (!calmo) p.animateTo(1f, tween(duracaoMs, delayMillis = atrasoMs, easing = Sai)) }
  graphicsLayer {
    alpha = p.value
    translationY = (1f - p.value) * deslocamento.dp.toPx()
  }
}
