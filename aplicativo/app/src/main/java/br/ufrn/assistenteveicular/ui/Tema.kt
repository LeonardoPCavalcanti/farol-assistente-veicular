package br.ufrn.assistenteveicular.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import br.ufrn.assistenteveicular.R
import androidx.compose.ui.unit.sp

// Identidade do Farol: a luz de um farol de halogeno sobre o asfalto a noite.
// Escuro tambem serve ao carro: a tela no suporte nao ofusca a noite. Cor tem
// funcao, como no painel: a luz e o assistente; laranja e aviso e vermelho e
// luz de advertencia, nunca decoracao.
object Cores {
  val fundo = Color(0xFF101317)
  /** Superficie dos paineis e do detalhe da resposta. */
  val casco = Color(0xFF181C22)
  /** Balao do motorista e barra de digitar: um degrau acima do casco. */
  val casco2 = Color(0xFF232831)
  val linha = Color(0xFF30363F)
  val tinta = Color(0xFFF3F1EC)
  val tinta2 = Color(0xFFB8B4AB)
  val tinta3 = Color(0xFF85817A)
  val luz = Color(0xFFF5C76B)
  val luzClara = Color(0xFFFFE3A6)
  val luzFundo = Color(0xFF3A2F18)
  val aviso = Color(0xFFFF9A52)
  val avisoFundo = Color(0xFF3D2312)
  val vermelho = Color(0xFFFF6B70)
  val vermelhoForte = Color(0xFFD7263D)
  val vermelhoFundo = Color(0xFF3B0D16)
}

// Google Sans, a fonte da caixa de busca do Google, em todo o aplicativo e no
// servidor (web/farol.css): uma fonte so para o produto inteiro. Os arquivos
// sao recortados para latim (res/font, 54 kB cada); licenca OFL em
// aplicativo/LICENCA-GOOGLE-SANS-OFL.txt.
val GoogleSans = FontFamily(
  Font(R.font.google_sans_regular, FontWeight.Normal),
  Font(R.font.google_sans_medium, FontWeight.Medium),
  Font(R.font.google_sans_semibold, FontWeight.SemiBold),
  Font(R.font.google_sans_bold, FontWeight.Bold),
)

private val tipos = Typography(
  headlineMedium = TextStyle(fontFamily = GoogleSans, fontSize = 30.sp, lineHeight = 36.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.4).sp),
  headlineSmall = TextStyle(fontFamily = GoogleSans, fontSize = 24.sp, lineHeight = 30.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
  titleLarge = TextStyle(fontFamily = GoogleSans, fontSize = 20.sp, lineHeight = 26.sp, fontWeight = FontWeight.SemiBold),
  titleMedium = TextStyle(fontFamily = GoogleSans, fontSize = 16.sp, lineHeight = 22.sp, fontWeight = FontWeight.SemiBold),
  // O texto da resposta e o que mais se le: grande e com ar entre as linhas.
  bodyLarge = TextStyle(fontFamily = GoogleSans, fontSize = 18.sp, lineHeight = 27.sp),
  bodyMedium = TextStyle(fontFamily = GoogleSans, fontSize = 15.sp, lineHeight = 21.sp),
  bodySmall = TextStyle(fontFamily = GoogleSans, fontSize = 13.sp, lineHeight = 18.sp),
  labelLarge = TextStyle(fontFamily = GoogleSans, fontSize = 15.sp, lineHeight = 20.sp, fontWeight = FontWeight.SemiBold),
  labelMedium = TextStyle(fontFamily = GoogleSans, fontSize = 13.sp, lineHeight = 17.sp, fontWeight = FontWeight.Medium),
)

@Composable
fun TemaAssistente(conteudo: @Composable () -> Unit) {
  MaterialTheme(
    colorScheme = darkColorScheme(
      primary = Cores.luz, onPrimary = Cores.fundo,
      primaryContainer = Cores.luzFundo, onPrimaryContainer = Cores.luzClara,
      background = Cores.fundo, onBackground = Cores.tinta,
      surface = Cores.casco, onSurface = Cores.tinta,
      surfaceVariant = Cores.casco2, onSurfaceVariant = Cores.tinta2,
      surfaceContainerLow = Cores.casco, surfaceContainer = Cores.casco,
      surfaceContainerHigh = Cores.casco2, surfaceContainerHighest = Cores.casco2,
      outline = Cores.linha, outlineVariant = Cores.linha,
      error = Cores.vermelho, errorContainer = Cores.vermelhoFundo,
    ),
    typography = tipos,
    content = conteudo,
  )
}

/** "0,84 s" ou "340 ms", no formato brasileiro. */
fun tempo(ms: Double?): String = when {
  ms == null -> "não medido"
  ms < 1000 -> "${ms.toInt()} ms"
  else -> "%.2f s".format(ms / 1000).replace('.', ',')
}
