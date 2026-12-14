package br.ufrn.assistenteveicular.ui

import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.provider.Settings
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.oculos.EstadoDosOculos

/** Cor, frase curta (cabecalho, modo voz) e explicacao (painel) de cada estado. */
internal data class Leitura(val cor: Color, val curto: String, val longo: String, val ok: Boolean)

internal fun ler(e: EstadoDosOculos) = when (e) {
  is EstadoDosOculos.Conectados -> Leitura(
    Cores.luz, "Óculos conectados",
    "Os ${e.nome} estão conectados a este telefone. A resposta do Farol sai por eles.", ok = true,
  )
  is EstadoDosOculos.OutroFone -> Leitura(
    Cores.aviso, "Outro fone conectado",
    "O telefone está ligado a ${e.nome}, que não parece ser os óculos. A resposta vai sair por ele.", ok = false,
  )
  EstadoDosOculos.NaoConectados -> Leitura(
    Cores.tinta3, "Óculos desconectados",
    "Nenhum óculos conectado. O Farol funciona assim mesmo, pelo alto-falante do telefone.", ok = false,
  )
  EstadoDosOculos.BluetoothDesligado -> Leitura(
    Cores.vermelho, "Bluetooth desligado",
    "Com o Bluetooth desligado os óculos não chegam ao telefone. Ligue e eles aparecem aqui.", ok = false,
  )
}

/** Abre outra tela do sistema; sem quem atenda (aparelho capado), nao faz nada. */
internal fun Context.abrir(intent: Intent) = try {
  startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
  true
} catch (_: ActivityNotFoundException) {
  false
}

internal fun Context.abrirBluetooth() = abrir(Intent(Settings.ACTION_BLUETOOTH_SETTINGS))

/**
 * Oculos de armacao quadrada, no espaco 24x24, so com traco: a lente se
 * desenha com a cor do estado.
 */
@Composable
internal fun DesenhoDosOculos(cor: Color, modifier: Modifier = Modifier) = Canvas(modifier) {
  scale(size.minDimension / 24f, pivot = Offset.Zero) {
    val traco = Stroke(1.7f, cap = StrokeCap.Round, join = StrokeJoin.Round)
    fun lente(x: Float) = Path().apply {
      moveTo(x, 9f); lineTo(x + 8f, 9f); lineTo(x + 7.4f, 14f)
      quadraticTo(x + 7.1f, 16.2f, x + 5f, 16.2f); lineTo(x + 3f, 16.2f)
      quadraticTo(x + 0.9f, 16.2f, x + 0.6f, 14f); close()
    }
    drawPath(lente(2f), cor, style = traco)
    drawPath(lente(14f), cor, style = traco)
    drawPath(Path().apply { moveTo(10f, 10.6f); quadraticTo(12f, 9.2f, 14f, 10.6f) }, cor, style = traco)
    drawLine(cor, Offset(1f, 9f), Offset(2f, 9f), 1.7f, StrokeCap.Round)
    drawLine(cor, Offset(22f, 9f), Offset(23f, 9f), 1.7f, StrokeCap.Round)
  }
}

/** O botao do cabecalho: os oculos, e um ponto com a cor do estado. */
@Composable
internal fun BotaoDosOculos(estado: EstadoDosOculos, aoTocar: () -> Unit) {
  val l = ler(estado)
  val cor by animateColorAsState(l.cor, tween(400), label = "cor dos oculos")
  // O leitor de tela fala o estado, e fala de novo quando ele muda.
  IconButton(onClick = aoTocar, modifier = Modifier.semantics { contentDescription = l.curto; liveRegion = LiveRegionMode.Polite }) {
    Box {
      DesenhoDosOculos(if (l.ok) Cores.tinta else Cores.tinta2, Modifier.size(24.dp))
      Box(
        Modifier.align(Alignment.BottomEnd).offset(x = 2.dp, y = 1.dp).size(9.dp)
          .border(2.dp, Cores.fundo, CircleShape).padding(2.dp).background(cor, CircleShape),
      )
    }
  }
}

/** No modo voz: por onde a resposta vai sair, num relance. */
@Composable
internal fun PilulaDosOculos(estado: EstadoDosOculos, aoTocar: () -> Unit, modifier: Modifier = Modifier) {
  val l = ler(estado)
  val texto = when (estado) {
    is EstadoDosOculos.Conectados -> "Óculos conectados"
    is EstadoDosOculos.OutroFone -> "Respondendo por ${estado.nome}"
    else -> "${l.curto}: resposta pelo telefone"
  }
  Row(
    modifier.clip(CircleShape).background(Cores.casco.copy(alpha = 0.9f)).border(1.dp, Cores.linha, CircleShape)
      .clickable(role = Role.Button, onClick = aoTocar).padding(horizontal = 14.dp, vertical = 8.dp),
    verticalAlignment = Alignment.CenterVertically,
  ) {
    DesenhoDosOculos(l.cor, Modifier.size(18.dp))
    Spacer(Modifier.width(8.dp))
    Text(texto, style = MaterialTheme.typography.labelLarge, color = if (l.ok) Cores.tinta else Cores.tinta2, maxLines = 1)
  }
}

/** Uma conferencia: feita (marca acesa) ou por fazer (circulo vazio). */
@Composable
internal fun Conferido(ok: Boolean, titulo: String, detalhe: String) {
  Row(verticalAlignment = Alignment.Top) {
    Icon(
      if (ok) Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null,
      tint = if (ok) Cores.luz else Cores.tinta3, modifier = Modifier.size(22.dp),
    )
    Spacer(Modifier.width(12.dp))
    Column(Modifier.weight(1f)) {
      Text(titulo, style = MaterialTheme.typography.titleSmall, color = if (ok) Cores.tinta else Cores.tinta2)
      Text(detalhe, style = MaterialTheme.typography.bodySmall, color = Cores.tinta3)
    }
  }
}

/** O painel que abre do botao dos oculos: o que o telefone ve, item por item. */
@Composable
internal fun PainelDosOculos(estado: EstadoDosOculos, metaAi: Boolean, aoPassoAPasso: () -> Unit) {
  val contexto = LocalContext.current
  val l = ler(estado)
  val conectados = estado as? EstadoDosOculos.Conectados
  Column(Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, bottom = 28.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
    Row(verticalAlignment = Alignment.CenterVertically) {
      DesenhoDosOculos(l.cor, Modifier.size(28.dp))
      Spacer(Modifier.width(12.dp))
      Text(l.curto, style = MaterialTheme.typography.titleLarge, color = Cores.tinta)
    }
    Text(
      l.longo, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta2,
      modifier = Modifier.semantics { liveRegion = LiveRegionMode.Polite },
    )
    Column(
      Modifier.fillMaxWidth().background(Cores.casco2, RoundedCornerShape(16.dp)).padding(16.dp),
      verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
      val bluetooth = estado != EstadoDosOculos.BluetoothDesligado
      Conferido(bluetooth, "Bluetooth do telefone", if (bluetooth) "Ligado" else "Desligado")
      Conferido(conectados != null, "Óculos conectados", conectados?.nome ?: "Não encontrados entre os aparelhos de áudio")
      Conferido(
        conectados?.microfone == true, "Microfone dos óculos",
        if (conectados?.microfone == true) "Disponível pelo perfil de chamada (HFP)" else "Não apareceu",
      )
      Conferido(metaAi, "App Meta AI", if (metaAi) "Instalado" else "Não encontrado neste telefone")
    }
    // O que a tela pode afirmar: a conexao Bluetooth. O microfone dos oculos
    // so entra com o kit da Meta (DAT), que ainda nao esta no aplicativo.
    Text(
      "Hoje a resposta sai pelos óculos e a sua pergunta é ouvida pelo microfone do telefone. O microfone dos óculos chega com a integração do kit da Meta.",
      style = MaterialTheme.typography.bodySmall, color = Cores.tinta3,
    )
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
      Botao("Ver o passo a passo", principal = true, aoTocar = aoPassoAPasso)
      if (conectados == null) Botao("Abrir o Bluetooth", principal = false) { contexto.abrirBluetooth() }
    }
  }
}
