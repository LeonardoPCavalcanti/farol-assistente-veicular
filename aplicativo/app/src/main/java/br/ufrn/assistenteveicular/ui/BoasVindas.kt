package br.ufrn.assistenteveicular.ui

import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.unit.IntSize
import androidx.compose.material3.ripple
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import br.ufrn.assistenteveicular.turno.Voz

// Perguntas de exemplo no jeito de falar do motorista. Sao so sugestao de
// fala: nada aqui decide para onde a pergunta vai (o servidor decide).
// Conferidas em 29/10 na configuracao da bancada (lexical, limiar 0,275): a
// pressao do pneu e o farol de neblina eram recusados, e "a luz da bateria",
// sem cor, respondia sobre a bateria do celular. Sugestao que falha ensina o
// motorista a desistir; as falhas continuam medidas no gabarito, nao aqui.
private val EXEMPLOS = listOf(
  "Acendeu uma luz amarela de pneu",
  "Onde fica o estepe?",
  "Como funciona o piloto automático?",
  "Acendeu uma luz vermelha de bateria",
)

@Composable
internal fun BoasVindas(aoOrbe: () -> Unit, aoExemplo: (String) -> Unit) = BoxWithConstraints(Modifier.fillMaxSize()) {
  // A mesma pista da entrada e da landing, apagada, para a tela vazia nao ser
  // um buraco escuro. Anda devagar e para com as animacoes desligadas.
  var tamanho by remember { mutableStateOf(IntSize.Zero) }
  val cena = rememberCena(tamanho)
  val quadro = rememberQuadro(animar = !animacoesDesligadas(), velocidadeMax = 5f, ignicao = false)
  PistaNoturna(cena, quadro, Modifier.fillMaxSize().onSizeChanged { tamanho = it }.graphicsLayer { alpha = 0.5f })
  // Centrado quando cabe, rolando quando nao cabe (telefone deitado, fonte grande).
  Column(
    Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).heightIn(min = maxHeight).padding(horizontal = 22.dp, vertical = 12.dp),
    horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
  ) {
    // Entrada em cascata: orbe, titulo, texto, sugestoes, caminho.
    Box(Modifier.surgir(deslocamento = 8f)) { Orbe(Voz.Pronto, 150.dp, aoTocar = aoOrbe) }
    Spacer(Modifier.size(14.dp))
    Text(
      "Pergunte como falaria no carro", style = MaterialTheme.typography.headlineSmall, color = Cores.tinta, textAlign = TextAlign.Center,
      modifier = Modifier.surgir(80),
    )
    Spacer(Modifier.size(8.dp))
    Text(
      "Toque no orbe e fale. Se acender uma luz no painel, diga a cor e o desenho: eu digo o que é e o que fazer.",
      style = MaterialTheme.typography.bodyMedium, color = Cores.tinta2, textAlign = TextAlign.Center,
      modifier = Modifier.surgir(140),
    )
    Spacer(Modifier.size(22.dp))
    FlowRow(
      Modifier.fillMaxWidth(),
      horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
      verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
      EXEMPLOS.forEachIndexed { i, ex ->
        val toque = remember { MutableInteractionSource() }
        Text(
          ex, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta,
          modifier = Modifier
            .surgir(200 + i * 45)
            .pressionavel(toque)
            .clip(RoundedCornerShape(14.dp))
            .background(Cores.casco.copy(alpha = 0.88f))
            .border(1.dp, Cores.linha, RoundedCornerShape(14.dp))
            .clickable(toque, indication = ripple(color = Cores.luz), role = Role.Button) { aoExemplo(ex) }
            .padding(horizontal = 14.dp, vertical = 10.dp),
        )
      }
    }
    Spacer(Modifier.size(26.dp))
    Box(Modifier.surgir(420)) { CaminhoDaPergunta() }
  }
}

// O que acontece entre falar e ouvir a resposta, para quem usa pela primeira
// vez. E uma sequencia de verdade, por isso os numeros.
@Composable
private fun CaminhoDaPergunta() {
  Column(
    Modifier.fillMaxWidth().background(Cores.casco, RoundedCornerShape(18.dp)).padding(16.dp),
    verticalArrangement = Arrangement.spacedBy(10.dp),
  ) {
    Text("O caminho de uma pergunta", style = MaterialTheme.typography.titleMedium, color = Cores.tinta)
    listOf(
      "Ouço o que você disse e transformo em texto.",
      "Escolho onde procurar a resposta.",
      "Busco a resposta e guardo de onde ela veio.",
      "Falo a resposta frase por frase, sem esperar terminar.",
    ).forEachIndexed { i, passo ->
      Row(verticalAlignment = Alignment.Top) {
        Box(Modifier.size(22.dp).background(Cores.luzFundo, CircleShape), contentAlignment = Alignment.Center) {
          Text("${i + 1}", style = MaterialTheme.typography.labelMedium, color = Cores.luzClara)
        }
        Spacer(Modifier.width(12.dp))
        Text(passo, style = MaterialTheme.typography.bodyMedium, color = Cores.tinta2, modifier = Modifier.padding(top = 1.dp))
      }
    }
    Text("Em cada resposta, \"Como cheguei\" mostra cada passo e quanto tempo levou.",
      style = MaterialTheme.typography.bodySmall, color = Cores.tinta3)
  }
}
