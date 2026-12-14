package br.ufrn.assistenteveicular.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.material3.ripple
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Route
import androidx.compose.material.icons.rounded.StopCircle
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.turno.Fase
import br.ufrn.assistenteveicular.turno.MarcosDoApp
import br.ufrn.assistenteveicular.turno.Turno

private const val ORCAMENTO_MS = 2000.0

// Um turno e duas mensagens, como nas conversas de chat: a pergunta num balao
// a direita, a resposta solta a esquerda, sem caixa, porque e o que se le.
@Composable
fun CartaoTurno(t: Turno, marcos: MarcosDoApp?, repetindo: Boolean, aoOuvirDeNovo: () -> Unit) {
  Column(Modifier.fillMaxWidth(), verticalArrangement = Arrangement.spacedBy(18.dp)) {
    Pergunta(t)
    Resposta(t, marcos, repetindo, aoOuvirDeNovo)
  }
}

@Composable
private fun Pergunta(t: Turno) {
  Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.End) {
    Box(
      Modifier
        .widthIn(max = 300.dp)
        .background(Cores.casco2, RoundedCornerShape(22.dp, 22.dp, 6.dp, 22.dp))
        .padding(horizontal = 16.dp, vertical = 11.dp),
    ) { Text(t.pergunta, style = MaterialTheme.typography.bodyLarge, color = Cores.tinta) }
    Row(Modifier.padding(top = 5.dp, end = 6.dp), verticalAlignment = Alignment.CenterVertically) {
      val falada = t.falaMs != null
      Icon(if (falada) Icons.Rounded.Mic else Icons.Rounded.Keyboard, null, tint = Cores.tinta3, modifier = Modifier.size(13.dp))
      Spacer(Modifier.width(4.dp))
      Text(
        when {
          !falada -> "digitada"
          t.confiancaAsr != null -> "falada, ${(t.confiancaAsr * 100).toInt()}% de certeza"
          else -> "falada"
        },
        style = MaterialTheme.typography.bodySmall, color = Cores.tinta3,
      )
    }
  }
}

@Composable
private fun Resposta(t: Turno, marcos: MarcosDoApp?, repetindo: Boolean, aoOuvirDeNovo: () -> Unit) {
  Row(Modifier.fillMaxWidth()) {
    Box(Modifier.padding(top = 1.dp)) { OrbePequeno(ativo = t.vivo) }
    Spacer(Modifier.width(12.dp))
    Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
      t.alertaVisivel?.let { Alerta(it) }
      val texto = t.textoVisivel
      if (texto.isNotBlank()) Text(texto, style = MaterialTheme.typography.bodyLarge, color = Cores.tinta)
      when (t.fase) {
        Fase.PENSANDO -> Pensando()
        Fase.INTERROMPIDO -> Text("Você interrompeu esta resposta.", style = MaterialTheme.typography.bodyMedium, color = Cores.tinta3)
        Fase.FALHOU -> Text(t.falaDeErro ?: "", style = MaterialTheme.typography.bodyLarge, color = Cores.aviso)
        else -> {}
      }
      if (!t.vivo) {
        Fonte(t)
        Acoes(t, marcos, repetindo, aoOuvirDeNovo)
      }
    }
  }
}

@Composable
private fun Alerta(texto: String) {
  val forma = RoundedCornerShape(16.dp)
  Row(
    Modifier
      .fillMaxWidth()
      .background(Cores.vermelhoFundo, forma)
      .border(1.dp, Cores.vermelhoForte, forma)
      .padding(14.dp),
    verticalAlignment = Alignment.Top,
  ) {
    Box(Modifier.size(34.dp).background(Cores.vermelhoForte, CircleShape), contentAlignment = Alignment.Center) {
      Icon(Icons.Rounded.Warning, null, tint = Cores.tinta, modifier = Modifier.size(20.dp))
    }
    Spacer(Modifier.width(12.dp))
    Column {
      // O texto do servidor ja diz o que fazer; o titulo diz o que e.
      Text("Luz de não prosseguir", style = MaterialTheme.typography.titleMedium, color = Cores.vermelho)
      Text(texto, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta)
    }
  }
}

@Composable
private fun Pensando() {
  val t = rememberInfiniteTransition(label = "pensando")
  val a by t.animateFloat(0.45f, 1f, infiniteRepeatable(tween(700), RepeatMode.Reverse), label = "brilho")
  Text("Procurando a resposta", style = MaterialTheme.typography.bodyLarge, color = Cores.tinta2, modifier = Modifier.alpha(a))
}

/**
 * A fonte vem do servidor em ASCII ("manual, pagina 204") porque e registro de
 * auditoria e e comparada assim na analise. Na tela ela ganha so o acento.
 */
private val ACENTOS_DA_FONTE = listOf("descricao" to "descrição", "advertencia" to "advertência")

internal fun fonteParaLer(fonte: String): String =
  ACENTOS_DA_FONTE.fold(Regex("\\bpagina(s?)\\b").replace(fonte) { "página" + it.groupValues[1] }) { texto, (de, para) ->
    Regex("\\b$de\\b").replace(texto, para)
  }

/** De onde veio: o rotulo do servidor e a fonte, como texto; o aplicativo nao interpreta. */
@Composable
private fun Fonte(t: Turno) {
  val rotulo = t.rotulo ?: t.dominio
  if (t.fonte == null && rotulo == null) return
  Row(
    Modifier.background(Cores.casco, RoundedCornerShape(12.dp)).border(1.dp, Cores.linha, RoundedCornerShape(12.dp))
      .padding(horizontal = 12.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Icon(Icons.AutoMirrored.Rounded.MenuBook, null, tint = Cores.luz, modifier = Modifier.size(17.dp))
    Spacer(Modifier.width(8.dp))
    Text(
      buildAnnotatedString {
        if (rotulo != null) withStyle(SpanStyle(color = Cores.tinta, fontWeight = FontWeight.SemiBold)) { append(rotulo) }
        if (rotulo != null && t.fonte != null) append("   ")
        t.fonte?.let { withStyle(SpanStyle(color = Cores.tinta2)) { append(fonteParaLer(it)) } }
      },
      style = MaterialTheme.typography.labelMedium,
    )
  }
}

@Composable
private fun Acoes(t: Turno, marcos: MarcosDoApp?, repetindo: Boolean, aoOuvirDeNovo: () -> Unit) {
  var aberto by rememberSaveable(t.id) { mutableStateOf(false) }
  val temFala = t.parciais.isNotEmpty() || t.falaDeErro != null || t.alerta != null
  Column {
    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
      if (temFala) Acao(
        if (repetindo) Icons.Rounded.StopCircle else Icons.AutoMirrored.Rounded.VolumeUp,
        if (repetindo) "Parar" else "Ouvir de novo", destaque = repetindo, aoTocar = aoOuvirDeNovo,
      )
      if (t.fase == Fase.CONCLUIDO) Acao(
        Icons.Rounded.Route, "Como cheguei", destaque = aberto,
        fim = Icons.Rounded.ExpandMore, girarFim = aberto,
      ) { aberto = !aberto }
    }
    AnimatedVisibility(
      aberto,
      enter = expandVertically(tween(320, easing = Sai)) + fadeIn(tween(260, delayMillis = 60)),
      exit = shrinkVertically(tween(240, easing = Sai)) + fadeOut(tween(160)),
    ) {
      ComoCheguei(t, marcos)
    }
  }
}

@Composable
private fun Acao(icone: ImageVector, texto: String, destaque: Boolean, fim: ImageVector? = null, girarFim: Boolean = false, aoTocar: () -> Unit) {
  val toque = remember { MutableInteractionSource() }
  val fundo by animateColorAsState(if (destaque) Cores.luzFundo else Cores.casco, tween(250), label = "fundo da acao")
  val giro by animateFloatAsState(if (girarFim) 180f else 0f, tween(300, easing = Sai), label = "seta")
  Row(
    Modifier
      .pressionavel(toque)
      .clip(RoundedCornerShape(999.dp))
      .background(fundo)
      .clickable(toque, indication = ripple(color = Cores.luz), role = Role.Button, onClick = aoTocar)
      .padding(start = 12.dp, end = 14.dp, top = 9.dp, bottom = 9.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    Icon(icone, null, tint = if (destaque) Cores.luzClara else Cores.tinta2, modifier = Modifier.size(18.dp))
    Spacer(Modifier.width(7.dp))
    Text(texto, style = MaterialTheme.typography.labelMedium, color = if (destaque) Cores.luzClara else Cores.tinta2)
    fim?.let {
      Spacer(Modifier.width(2.dp))
      Icon(it, null, tint = if (destaque) Cores.luzClara else Cores.tinta3, modifier = Modifier.size(18.dp).graphicsLayer { rotationZ = giro })
    }
  }
}

/** Uma etapa do caminho da pergunta, com quanto tempo levou. */
private data class Etapa(val titulo: String, val detalhe: String, val ms: Double?, val semTempo: String? = null)

private fun etapas(t: Turno, marcos: MarcosDoApp?): List<Etapa> {
  val tp = t.tempos
  val ouvir = when {
    // Pergunta digitada nao tem etapa de ouvir: nao ha tempo a medir.
    t.falaMs == null -> Etapa("Recebi a pergunta", "Você digitou a pergunta, então não houve reconhecimento de fala.", null, semTempo = "digitada")
    t.confiancaAsr != null -> Etapa("Ouvi a pergunta", "Você falou por ${tempo(t.falaMs.toDouble())} e o reconhecedor teve ${(t.confiancaAsr * 100).toInt()}% de certeza.", tp?.asrMs)
    else -> Etapa("Ouvi a pergunta", "Você falou por ${tempo(t.falaMs.toDouble())}.", tp?.asrMs)
  }
  val escolher = Etapa(
    "Escolhi onde procurar",
    (t.rotulo ?: t.dominio)?.let { "A pergunta foi para \"$it\"." } ?: "Nenhuma fonte servia para esta pergunta, então preferi não arriscar.",
    tp?.roteadorMs,
  )
  val achar = Etapa(
    "Achei a resposta",
    listOfNotNull(t.fonte?.let { "Fonte: ${fonteParaLer(it)}." }, t.confianca?.let { "Confiança da busca: ${"%.2f".format(it).replace('.', ',')}." })
      .joinToString(" ").ifEmpty { "Sem fonte registrada." },
    tp?.dominioMs,
  )
  // Falada, vale o fim da fala: e quando o motorista comeca a esperar.
  val doFim = marcos?.ttfaFimDaFalaMs?.toDouble()
  val doEnvio = marcos?.ttfaEnvioMs?.toDouble()
  val doReconhecido = marcos?.ttfaReconhecidoMs?.toDouble()
  val servidor = tp?.ttfaPercebidoMs ?: tp?.ttfaArtigoMs ?: tp?.primeiraFraseMs
  val primeira = doFim ?: doEnvio ?: servidor
  val falar = Etapa(
    "Comecei a responder",
    when {
      doFim != null -> "A primeira palavra saiu ${tempo(doFim)} depois de você parar de falar" +
        (doReconhecido?.let { ", e ${tempo(it)} depois de a fala virar texto." } ?: ".")
      doEnvio != null -> "A primeira palavra saiu ${tempo(doEnvio)} depois de você enviar."
      servidor != null -> "A primeira frase ficou pronta no servidor em ${tempo(servidor)}."
      else -> "Tempo não medido."
    } + if (primeira != null) { if (primeira <= ORCAMENTO_MS) " Dentro da meta de 2 s." else " Acima da meta de 2 s." } else "",
    primeira,
  )
  return listOf(ouvir, escolher, achar, falar)
}

@Composable
private fun ComoCheguei(t: Turno, marcos: MarcosDoApp?) {
  val lista = etapas(t, marcos)
  val maior = lista.mapNotNull { it.ms }.maxOrNull()?.coerceAtLeast(1.0) ?: 1.0
  Column(
    Modifier
      .padding(top = 10.dp)
      .fillMaxWidth()
      .background(Cores.casco, RoundedCornerShape(18.dp))
      .border(1.dp, Cores.linha, RoundedCornerShape(18.dp))
      .padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(16.dp),
  ) {
    Text("O caminho desta pergunta", style = MaterialTheme.typography.titleMedium, color = Cores.tinta)
    lista.forEachIndexed { i, e ->
      Box(Modifier.surgir(80 + i * 60, deslocamento = 10f, duracaoMs = 420)) { PassoDoCaminho(i + 1, e, maior, ultimo = i == lista.lastIndex, ordem = i) }
    }
  }
}

@Composable
private fun PassoDoCaminho(n: Int, e: Etapa, maior: Double, ultimo: Boolean, ordem: Int) {
  Row {
    Box(
      Modifier.size(26.dp).background(if (ultimo) Cores.luz else Cores.luzFundo, CircleShape),
      contentAlignment = Alignment.Center,
    ) {
      Text("$n", style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.Bold,
        color = if (ultimo) Cores.fundo else Cores.luzClara)
    }
    Spacer(Modifier.width(12.dp))
    Column(Modifier.weight(1f)) {
      Row(verticalAlignment = Alignment.CenterVertically) {
        Text(e.titulo, style = MaterialTheme.typography.titleMedium, color = Cores.tinta, modifier = Modifier.weight(1f))
        Text(e.semTempo ?: tempo(e.ms), style = MaterialTheme.typography.labelLarge,
          color = if (ultimo && (e.ms ?: 0.0) > ORCAMENTO_MS) Cores.vermelho else if (ultimo) Cores.luzClara else Cores.tinta2)
      }
      Text(e.detalhe, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta2)
      if (e.ms != null) {
        Box(Modifier.padding(top = 7.dp).fillMaxWidth().height(5.dp).background(Cores.casco2, RoundedCornerShape(3.dp))) {
          // A barra cresce da esquerda (escala, nao largura): o tamanho final e o dado.
          val calmo = animacoesDesligadas()
          val cresce = remember { Animatable(if (calmo) 1f else 0f) }
          LaunchedEffect(Unit) { if (!calmo) cresce.animateTo(1f, tween(700, delayMillis = 180 + ordem * 60, easing = Sai)) }
          Box(Modifier.fillMaxWidth((e.ms / maior).toFloat().coerceIn(0.02f, 1f)).height(5.dp)
            .graphicsLayer { scaleX = cresce.value; transformOrigin = TransformOrigin(0f, 0.5f) }
            .background(if (ultimo) Cores.luz else Cores.luz.copy(alpha = 0.45f), RoundedCornerShape(3.dp)))
        }
      }
    }
  }
}
