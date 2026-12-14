package br.ufrn.assistenteveicular.ui

import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RadialGradient
import android.graphics.Shader
import android.graphics.Typeface
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asAndroidPath
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.IntSize
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.Random
import kotlin.math.abs
import kotlin.math.atan2
import kotlin.math.ceil
import kotlin.math.exp
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.math.sin
import kotlin.math.tan

/*
 * A pista vista do banco do motorista, de noite, com o farol baixo aceso,
 * desenhada como ilustracao e nao como jogo: formas chapadas, contorno de
 * tinta que engrossa perto e afina longe, a luz do farol em quatro faixas de
 * cor com borda nitida e brilhos em aneis. E a mesma cena da entrada do
 * servidor (servidor/web/entrar.html), com a mesma conta: cada ponto do chao
 * vira distancia z e posicao lateral X (metros), e a luz vem dos dois fachos,
 * com o recorte do farol baixo (o lado direito alcanca mais longe, para nao
 * ofuscar quem vem na outra mao).
 *
 * As faixas de luz sao contornos vetoriais calculados uma vez por tamanho de
 * tela, fora da linha principal, e se fundem umas nas outras como luz de
 * verdade (a forma vem das faixas, a borda e macia). Nuvens de tufos com borda
 * macia andam devagar; a lua tem halo continuo e o crescente com sombra macia.
 * O quadro so desenha o que anda.
 */

private const val CAM_H = 1.25f
private const val CAM_X = 1.8f
private const val BORDA = 3.6f
private const val ACOSTAMENTO = 4.7f
private const val Z_PERTO = 3.2f
private const val Z_LONGE = 420f
private val LAMPADAS = floatArrayOf(CAM_X - 0.78f, CAM_X + 0.78f)

private val NIVEIS = floatArrayOf(0.14f, 0.34f, 0.6f, 0.92f)
private val TINTA = Color(0xFF060A13)
private val TOM_PISTA = listOf(Color(0xFF232733), Color(0xFF3B3834), Color(0xFF66583E), Color(0xFFA38A5A))
private val TOM_ACOST = listOf(Color(0xFF25262D), Color(0xFF3B3732), Color(0xFF5F5240), Color(0xFF937C58))
private val TOM_MATO = listOf(Color(0xFF141E1E), Color(0xFF202A20), Color(0xFF343E27), Color(0xFF4F5732))
private val BASE_PISTA = Color(0xFF141B29)
private val BASE_ACOST = Color(0xFF171C26)
private val BASE_MATO = Color(0xFF0C1419)
private val AMBAR = listOf(Color(0xFF4A3C1F), Color(0xFF9C7A30), Color(0xFFE8B746), Color(0xFFFFD77A))
private val BRANCO = listOf(Color(0xFF2B3140), Color(0xFF6D6C68), Color(0xFFC9C3B5), Color(0xFFF6F0E2))

/** Luz do farol baixo no chao, em (X, z) metros. 0 e escuro; ~1,4 no centro quente. */
internal fun luzBaixa(x: Float, z: Float): Float {
  if (z < 0.6f) return 0f
  var t = 0f
  for (l in LAMPADAS) {
    val ang = atan2(x - l, z)
    // Recorte: a borda esquerda cai rapido, a direita abre mais.
    val abre = if (ang < 0) exp(-(ang / 0.27f).pow(2)) else exp(-(ang / 0.42f).pow(2))
    val alcance = 30f + 48f * (ang * 2.6f + 0.25f).coerceIn(0f, 1f)
    // Perto do capo a luz ainda nao bateu no chao; o centro quente fica a 10-25 m.
    val sobe = min(1f, z / 11f).pow(1.9f)
    val queda = exp(-(z / alcance).pow(2.4f))
    t += abre * sobe * queda / (1f + z / 55f)
  }
  return t
}

/** O que o farol alto soma ao baixo: estreito e longo. */
internal fun luzAlta(x: Float, z: Float): Float {
  if (z < 0.6f) return 0f
  var t = 0f
  for (l in LAMPADAS) {
    val ang = atan2(x - l, z)
    t += exp(-(ang / 0.2f).pow(2)) * exp(-(z / 170f).pow(2.4f)) / (1f + z / 70f)
  }
  return t * 0.55f
}

private fun faixaDe(i: Float): Int { var n = -1; for (k in NIVEIS.indices) if (i >= NIVEIS[k]) n = k; return n }

/** Tudo o que depende so do tamanho da tela. */
class Cena internal constructor(
  val w: Float, val h: Float, val d: Float,
  val y0: Float, val cx: Float, val fy: Float, val fx: Float,
  internal val luzBaixaPronta: ImageBitmap, internal val luzAltaPronta: ImageBitmap,
  internal val pista: Path, internal val acostamento: Path, internal val chao: Path,
  internal val serras: List<Triple<Path, Color, Color>>, internal val nuvens: List<Nuvem>,
  internal val lua: ImageBitmap, internal val luaCentro: Offset, internal val luaRaio: Float,
  internal val estrelas: FloatArray, internal val poeira: FloatArray,
  internal val capo: Path, internal val capoCorpo: Path,
) {
  internal val caminho = Path()
  internal val tinta = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = Typeface.DEFAULT_BOLD; textAlign = Paint.Align.CENTER }
  fun px(x: Float, z: Float) = cx + fx * (x - CAM_X) / z
  fun py(y: Float, z: Float) = y0 + fy * (CAM_H - y) / z
}

/** Uma nuvem pronta: a imagem, onde comeca, a altura no ceu e o passo (px/s). */
class Nuvem internal constructor(val img: ImageBitmap, val x: Float, val y: Float, val v: Float, val a: Float)

/** Um instante da cena: quanto o carro andou, quanto o farol acendeu, o alto. */
data class Quadro(val percorrido: Float, val luz: Float, val alto: Float, val t: Float)

fun montarCena(w: Float, h: Float, d: Float): Cena {
  val y0 = (h * 0.47f).roundToInt().toFloat()
  val cx = w / 2f
  val fy = (h - y0) * Z_PERTO / CAM_H
  val fx = fy * (w / (h * 1.5f)).coerceIn(0.62f, 1f)
  fun px(x: Float, z: Float) = cx + fx * (x - CAM_X) / z
  fun py(z: Float) = y0 + fy * CAM_H / z

  // Contorno de cada nivel de luz: em cada direcao a partir do motorista,
  // onde a luz entra e sai daquele nivel (bisseccao para a borda ficar lisa).
  fun contornos(campo: (Float, Float) -> Float): List<Path> = NIVEIS.map { nivel ->
    val trechos = ArrayList<ArrayList<FloatArray>>()
    var atual: ArrayList<FloatArray>? = null
    var th = -1.15f
    while (th <= 1.15f) {
      val tg = tan(th)
      var zin = -1f
      var zout = -1f
      var antes = 1.2f
      var z = 1.2f
      fun refinar(a0: Float, b0: Float, entrando: Boolean): Float {
        var a = a0; var b = b0
        repeat(7) { val m = (a + b) / 2; if ((campo(CAM_X + m * tg, m) >= nivel) == entrando) b = m else a = m }
        return (a + b) / 2
      }
      while (z < 300f) {
        val dentro = campo(CAM_X + z * tg, z) >= nivel
        if (dentro && zin < 0) zin = refinar(antes, z, true)
        if (!dentro && zin >= 0) { zout = refinar(antes, z, false); break }
        antes = z
        z *= 1.035f
      }
      if (zin >= 0 && zout < 0) zout = 300f
      if (zin >= 0) {
        if (atual == null) { atual = ArrayList(); trechos.add(atual) }
        atual.add(floatArrayOf(th, zin, zout))
      } else atual = null
      th += 0.006f
    }
    Path().apply {
      for (t in trechos) {
        if (t.size < 2) continue
        t.forEachIndexed { i, a -> val x = px(CAM_X + a[2] * tan(a[0]), a[2]); val y = py(a[2]); if (i == 0) moveTo(x, y) else lineTo(x, y) }
        for (i in t.indices.reversed()) { val a = t[i]; val zn = max(a[1], 1.3f); lineTo(px(CAM_X + zn * tan(a[0]), zn), py(zn)) }
        close()
      }
    }
  }
  fun faixa(x1: Float, x2: Float) = Path().apply {
    val zp = Z_PERTO * 0.5f
    moveTo(px(x1, zp), py(zp)); lineTo(px(x2, zp), py(zp)); lineTo(px(x2, 5000f), py(5000f)); lineTo(px(x1, 5000f), py(5000f)); close()
  }
  val acost = Path().apply { addPath(faixa(-ACOSTAMENTO, -BORDA)); addPath(faixa(BORDA, ACOSTAMENTO)) }
  val chao = Path().apply { addRect(Rect(-50f, y0, w + 50f, h + 10f)) }

  fun serra(alt: Float, freq: Float, semente: Long, arvores: Boolean) = Path().apply {
    val r = Random(semente)
    val f1 = r.nextFloat() * 6; val f2 = r.nextFloat() * 6; val f3 = r.nextFloat() * 6
    moveTo(-4f, y0 + 2)
    var x = -4f
    while (x <= w + 4) {
      var a = alt * (0.55f + 0.28f * sin(x * freq + f1) + 0.12f * sin(x * freq * 2.7f + f2) + 0.05f * sin(x * freq * 7 + f3))
      if (arvores) a += 5 * d * max(0f, sin(x * 0.21f / d + f3)) * (0.4f + 0.6f * sin(x * 0.029f / d + f1))
      // A estrada passa num vale suave, nunca num corte em V.
      val dd = abs(x - cx) / max(w * 0.09f, 110 * d)
      a *= min(1f, 0.55f + dd * dd * 0.45f)
      lineTo(x, y0 - a)
      x += 3 * d
    }
    lineTo(w + 4, y0 + 2); close()
  }
  // Nuvem de tufos redondos, iluminada por cima pela lua, com borda macia.
  fun nuvem(larg: Float, semente: Long): ImageBitmap {
    val r = Random(semente)
    val alt = larg * 0.3f
    val m = larg * 0.12f
    val bmp = Bitmap.createBitmap(ceil(larg + m * 2).toInt(), ceil(alt + m * 2).toInt(), Bitmap.Config.ARGB_8888)
    val cv = android.graphics.Canvas(bmp)
    val base = m + alt * 0.78f
    val tinta = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = LinearGradient(
        0f, m, 0f, base + alt * 0.1f,
        intArrayOf(0x9E5C6E98.toInt(), 0x99263456.toInt(), 0x80141E36.toInt()), floatArrayOf(0f, 0.55f, 1f), Shader.TileMode.CLAMP,
      )
      maskFilter = BlurMaskFilter(max(3 * d, larg * 0.018f), BlurMaskFilter.Blur.NORMAL)
    }
    val tufos = 9 + (r.nextFloat() * 4).roundToInt()
    for (i in 0 until tufos) {
      val u = i / (tufos - 1f)
      val raio = alt * (0.22f + 0.32f * sin(Math.PI.toFloat() * u) * (0.7f + r.nextFloat() * 0.5f))
      cv.drawCircle(m + larg * (0.06f + u * 0.88f), base - raio * 0.55f, raio, tinta)
    }
    cv.drawOval(m, base - alt * 0.14f, m + larg, base + alt * 0.14f, tinta)
    return bmp.asImageBitmap()
  }

  // Lua crescente: disco com luz de lado, mares de leve e a sombra do
  // crescente com a borda macia (o terminador nao e uma linha).
  val luaRaio = max(16 * d, min(w, h) * 0.028f)
  fun lua(): ImageBitmap {
    val r = luaRaio
    val m = ceil(r * 1.6f)
    val bmp = Bitmap.createBitmap((m * 2).toInt(), (m * 2).toInt(), Bitmap.Config.ARGB_8888)
    val cv = android.graphics.Canvas(bmp)
    val disco = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      shader = RadialGradient(m - r * 0.35f, m - r * 0.3f, r, 0xFFFBF1D6.toInt(), 0xFFE6D4A8.toInt(), Shader.TileMode.CLAMP)
    }
    cv.drawCircle(m, m, r, disco)
    val mar = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = 0x2EAA966E }
    cv.drawCircle(m - 0.35f * r, m - 0.2f * r, 0.22f * r, mar)
    cv.drawCircle(m - 0.1f * r, m + 0.32f * r, 0.16f * r, mar)
    cv.drawCircle(m - 0.5f * r, m + 0.25f * r, 0.12f * r, mar)
    val sombra = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = android.graphics.Color.BLACK
      xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_OUT)
      maskFilter = BlurMaskFilter(max(1.5f * d, r * 0.09f), BlurMaskFilter.Blur.NORMAL)
    }
    cv.drawCircle(m + r * 0.46f, m - r * 0.16f, r * 0.9f, sombra)
    return bmp.asImageBitmap()
  }

  val sorte = Random(11)
  val n = (w * y0 / (6500f * d * d)).roundToInt()
  val estrelas = FloatArray(n * 5)
  for (e in 0 until n) {
    estrelas[e * 5] = sorte.nextFloat() * w
    estrelas[e * 5 + 1] = sorte.nextFloat().pow(1.5f) * (y0 - 40 * d)
    estrelas[e * 5 + 2] = (0.5f + sorte.nextFloat() * 1.1f) * d
    estrelas[e * 5 + 3] = 0.35f + sorte.nextFloat() * 0.6f
    estrelas[e * 5 + 4] = if (sorte.nextFloat() < 0.09f) sorte.nextFloat() * 6.28f + 1f else 0f
  }
  val sp = Random(7)
  val poeira = FloatArray(30 * 4)
  for (p in 0 until 30) {
    poeira[p * 4] = CAM_X + (sp.nextFloat() - 0.5f) * 6f
    poeira[p * 4 + 1] = 0.2f + sp.nextFloat() * 1.3f
    poeira[p * 4 + 2] = sp.nextFloat() * 36f
    poeira[p * 4 + 3] = sp.nextFloat() * 6.28f
  }
  val topo = h - max(46 * d, h * 0.085f)
  val capo = Path().apply {
    moveTo(-10f, topo + h * 0.05f)
    cubicTo(w * 0.22f, topo + 4 * d, w * 0.36f, topo, cx, topo)
    cubicTo(w * 0.64f, topo, w * 0.78f, topo + 4 * d, w + 10, topo + h * 0.05f)
  }
  val corpo = Path().apply { addPath(capo); lineTo(w + 10, h + 4); lineTo(-10f, h + 4); close() }
  val pista = faixa(-BORDA, BORDA)

  // A luz do farol: as faixas ainda dao a forma, mas se fundem umas nas outras.
  fun luzMacia(niveis: List<Path>): ImageBitmap {
    val esc = 0.5f
    val bmp = Bitmap.createBitmap(ceil(w * esc).toInt(), ceil(h * esc).toInt(), Bitmap.Config.ARGB_8888)
    val cv = android.graphics.Canvas(bmp)
    cv.scale(esc, esc)
    val macia = Paint(Paint.ANTI_ALIAS_FLAG).apply { maskFilter = BlurMaskFilter(max(8 * d, h * 0.022f) * esc, BlurMaskFilter.Blur.NORMAL) }
    val nitida = Paint(Paint.ANTI_ALIAS_FLAG)
    for ((recorte, tons) in listOf(chao to TOM_MATO, acost to TOM_ACOST, pista to TOM_PISTA)) {
      cv.save()
      cv.clipPath(recorte.asAndroidPath())
      niveis.forEachIndexed { n, p -> macia.color = tons[n].toArgb(); cv.drawPath(p.asAndroidPath(), macia) }
      niveis.forEachIndexed { n, p -> nitida.color = tons[n].copy(alpha = 0.22f).toArgb(); cv.drawPath(p.asAndroidPath(), nitida) }
      cv.restore()
    }
    return bmp.asImageBitmap()
  }

  return Cena(
    w, h, d, y0, cx, fy, fx,
    luzMacia(contornos(::luzBaixa)), luzMacia(contornos { x, z -> luzBaixa(x, z) + luzAlta(x, z) }),
    pista, acost, chao,
    listOf(
      Triple(serra(78 * d, 0.005f / d, 3, false), Color(0xFF1A2641), Color(0xFF2C3C60)),
      Triple(serra(48 * d, 0.010f / d, 5, false), Color(0xFF121C32), Color(0xFF25345A)),
      Triple(serra(22 * d, 0.022f / d, 9, true), Color(0xFF0A1120), TINTA),
    ),
    listOf(
      Nuvem(nuvem(w * 0.36f, 7), w * 0.08f, y0 * 0.3f, 4.2f * d, 1f),
      Nuvem(nuvem(w * 0.28f, 5), w * 0.56f, y0 * 0.52f, 6.5f * d, 1f),
      Nuvem(nuvem(w * 0.2f, 13), w * 0.3f, y0 * 0.68f, 9f * d, 0.7f),
    ),
    lua(), Offset(w * 0.8f, h * 0.13f), luaRaio,
    estrelas, poeira, capo, corpo,
  )
}

/** Monta a cena fora da linha principal quando o tamanho muda; null enquanto calcula. */
@Composable
fun rememberCena(tamanho: IntSize): Cena? {
  val d = LocalDensity.current.density
  val cena by produceState<Cena?>(null, tamanho, d) {
    value = if (tamanho.width > 0 && tamanho.height > 0) {
      withContext(Dispatchers.Default) { montarCena(tamanho.width.toFloat(), tamanho.height.toFloat(), d) }
    } else null
  }
  return cena
}

private fun luzDaIgnicao(t: Float): Float = when {
  t < 0.25f -> 0f
  t < 0.36f -> 0.35f
  t < 0.44f -> 0.06f
  else -> { val u = min(1f, (t - 0.44f) / 0.75f); 1f - (1f - u).pow(3) }
}

private fun suave(u: Float): Float { val v = u.coerceIn(0f, 1f); return v * v * (3 - 2 * v) }

/**
 * O relogio da cena. Com `ignicao`, o farol acende com um tremor curto e o
 * carro sai devagar; sem, ja comeca aceso. `alto` liga o farol alto.
 */
@Composable
fun rememberQuadro(animar: Boolean, alto: Boolean = false, velocidadeMax: Float = 13f, ignicao: Boolean = true): State<Quadro> {
  val estado = remember { mutableStateOf(Quadro(0f, if (animar && ignicao) 0f else 1f, 0f, 0f)) }
  val altoAgora by rememberUpdatedState(alto)
  LaunchedEffect(animar) {
    if (!animar) { estado.value = Quadro(0f, 1f, 0f, 0f); return@LaunchedEffect }
    var inicio = -1L
    var ultimo = 0L
    var s = 0f
    var a = 0f
    while (true) {
      withFrameNanos { agora ->
        if (inicio < 0) { inicio = agora; ultimo = agora }
        val t = (agora - inicio) / 1e9f
        val dt = min(0.05f, (agora - ultimo) / 1e9f)
        ultimo = agora
        val luz = if (ignicao) luzDaIgnicao(t) else 1f
        val v = velocidadeMax * suave((t - if (ignicao) 1.1f else 0f) / 3.2f)
        a += ((if (altoAgora) 1f else 0f) - a) * min(1f, dt * 14f)
        s += v * dt
        estado.value = Quadro(s, luz, a, t)
      }
    }
  }
  return estado
}

/** A cena inteira num Canvas. O quadro e lido so no desenho, sem recompor. */
@Composable
fun PistaNoturna(cena: Cena?, quadro: State<Quadro>, modifier: Modifier = Modifier) = Canvas(modifier) {
  cena?.let { desenharCena(it, quadro.value) }
}

fun DrawScope.desenharCena(c: Cena, q: Quadro) {
  val L = q.luz
  val A = q.alto
  ceu(c, q.t)
  drawPath(c.chao, BASE_MATO)
  drawPath(c.acostamento, BASE_ACOST)
  drawPath(c.pista, BASE_PISTA)
  pocas(c, L, A)
  bordas(c, L, A)
  objetos(c, q.percorrido, L, A)
  poeira(c, q, L, A)
  capo(c, min(1f, L + A))
}

private fun DrawScope.ceu(c: Cena, t: Float) {
  val d = c.d
  drawRect(
    Brush.verticalGradient(0f to Color(0xFF070D1C), 0.55f to Color(0xFF0D1830), 1f to Color(0xFF1C2A47), startY = 0f, endY = c.y0),
    size = Size(c.w, c.y0 + 1),
  )
  val e = c.estrelas
  for (i in 0 until e.size / 5) {
    val x = e[i * 5]; val y = e[i * 5 + 1]; val r = e[i * 5 + 2]; val a0 = e[i * 5 + 3]; val f = e[i * 5 + 4]
    if (f == 0f) { drawCircle(Color(0xFFE2E8FF).copy(alpha = a0), r * 0.7f, Offset(x, y)); continue }
    val a = a0 * (0.6f + 0.4f * sin(t * 1.2f + f))
    val cor = Color(0xFFECF0FF).copy(alpha = a)
    val br = r * 3.2f
    drawLine(cor, Offset(x - br, y), Offset(x + br, y), d)
    drawLine(cor, Offset(x, y - br), Offset(x, y + br), d)
    drawCircle(cor, r * 0.8f, Offset(x, y))
  }
  // Lua com halo continuo; nuvens andando devagar, cada uma no seu passo.
  val lc = c.luaCentro
  val lr = c.luaRaio
  drawCircle(
    Brush.radialGradient(0f to Color(0x29F3E6C4), 0.15f to Color(0x29F3E6C4), 0.4f to Color(0x0DF3E6C4), 1f to Color(0x00F3E6C4), center = lc, radius = lr * 5.5f),
    lr * 5.5f, lc,
  )
  drawImage(c.lua, Offset(lc.x - c.lua.width / 2f, lc.y - c.lua.height / 2f))
  for (n in c.nuvens) {
    val vao = c.w + n.img.width
    val x = ((n.x + t * n.v) % vao + vao) % vao - n.img.width
    drawImage(n.img, Offset(x, n.y - n.img.height / 2f), alpha = n.a)
  }
  // Brilho da cidade no fim da estrada, em duas faixas chapadas.
  drawOval(Color(0x12F5C76B), Offset(c.cx + c.w * 0.05f - c.w * 0.3f, c.y0 - 22 * d), Size(c.w * 0.6f, 44 * d))
  drawOval(Color(0x14F5C76B), Offset(c.cx + c.w * 0.05f - c.w * 0.14f, c.y0 - 10 * d), Size(c.w * 0.28f, 20 * d))
  c.serras.forEachIndexed { i, (p, cor, aro) ->
    drawPath(p, cor)
    drawPath(p, aro, style = Stroke((if (i == 2) 1.6f else 1.2f) * d, join = StrokeJoin.Round))
  }
}

private fun DrawScope.pocas(c: Cena, L: Float, A: Float) {
  val destino = IntSize(ceil(c.w).toInt(), ceil(c.h).toInt())
  if (L > 0.01f) drawImage(c.luzBaixaPronta, dstSize = destino, alpha = min(1f, L), filterQuality = FilterQuality.High)
  if (A > 0.01f) drawImage(c.luzAltaPronta, dstSize = destino, alpha = min(1f, A), filterQuality = FilterQuality.High)
}

private fun luzNo(x: Float, z: Float, L: Float, A: Float) = luzBaixa(x, z) * L + luzAlta(x, z) * A

private fun quad(c: Cena, x: Float, larg: Float, z1: Float, z2: Float): Path = c.caminho.apply {
  reset()
  moveTo(c.px(x - larg / 2, z1), c.py(0f, z1)); lineTo(c.px(x + larg / 2, z1), c.py(0f, z1))
  lineTo(c.px(x + larg / 2, z2), c.py(0f, z2)); lineTo(c.px(x - larg / 2, z2), c.py(0f, z2)); close()
}

/** Brilho em aneis chapados, como num cartaz: nada de degrade. */
private fun DrawScope.aneis(centro: Offset, r: Float, cor: Color, a: Float) {
  if (a < 0.03f || r < 0.8f) return
  drawCircle(cor.copy(alpha = 0.12f * a), r, centro)
  drawCircle(cor.copy(alpha = 0.22f * a), r * 0.62f, centro)
  drawCircle(cor.copy(alpha = 0.5f * a), r * 0.34f, centro)
}

private fun DrawScope.bordas(c: Cena, L: Float, A: Float) {
  // Borda do asfalto: um traco de tinta, e a faixa branca pintada por dentro.
  for (lado in intArrayOf(-1, 1)) {
    var z = Z_PERTO * 0.85f
    while (z < Z_LONGE) {
      val z2 = z * 1.08f
      val b = faixaDe(luzNo(lado * BORDA, (z + z2) / 2, L, A))
      drawPath(quad(c, lado * BORDA, 0.05f, z, z2), TINTA)
      drawPath(quad(c, lado * (BORDA - 0.2f), 0.16f, z, z2), BRANCO[(b + 1).coerceIn(0, 3)])
      z = z2
    }
  }
}

private class Coisa(val tipo: Int, val z: Float, val x: Float)

private fun DrawScope.objetos(c: Cena, s: Float, L: Float, A: Float) {
  val lista = ArrayList<Coisa>(64)
  // Faixa central amarela, tracejada 4 m a cada 12 m (mao dupla), e as tachas no vao.
  val off = s % 12f
  var z = 12f - off
  while (z < Z_LONGE) { lista.add(Coisa(0, z, 0f)); z += 12f }
  z = 18f - off
  while (z < Z_LONGE * 0.6f) { if (z > Z_PERTO) lista.add(Coisa(1, z, 0f)); z += 12f }
  // Balizadores dos dois lados, a cada 25 m, e uma placa de 80 de vez em quando.
  z = 25f - s % 25f
  while (z < 330f) { lista.add(Coisa(2, z, -ACOSTAMENTO - 0.5f)); lista.add(Coisa(2, z, ACOSTAMENTO + 0.5f)); z += 25f }
  val zp = 300f - (s + 120f) % 300f
  if (zp > Z_PERTO) lista.add(Coisa(3, zp, ACOSTAMENTO + 1.4f))
  lista.sortByDescending { it.z }
  for (o in lista) when (o.tipo) {
    0 -> traco(c, o.z, L, A)
    1 -> tacha(c, o.z, L, A)
    2 -> baliza(c, o, L, A)
    else -> placa(c, o, L, A)
  }
}

private fun DrawScope.traco(c: Cena, z2: Float, L: Float, A: Float) {
  if (z2 < Z_PERTO * 0.85f) return
  val z1 = max(z2 - 4f, Z_PERTO * 0.85f)
  val b = faixaDe(luzNo(0f, (z1 + z2) / 2, L, A))
  val p = quad(c, 0f, 0.14f, z1, z2)
  drawPath(p, AMBAR[max(0, b)])
  val lw = (c.fx * 0.025f / ((z1 + z2) / 2)).coerceIn(0.4f * c.d, 2.6f * c.d)
  if (lw > 0.6f * c.d) drawPath(p, TINTA, style = Stroke(lw, cap = StrokeCap.Round, join = StrokeJoin.Round))
}

private fun DrawScope.tacha(c: Cena, z: Float, L: Float, A: Float) {
  val i = luzNo(0f, z, L, A)
  val b = faixaDe(i * 2.2f)
  val ct = Offset(c.px(0f, z), c.py(0.02f, z))
  val r = max(0.8f * c.d, c.fx * 0.05f / z)
  val longe = ((z - 6f) / 14f).coerceIn(0f, 1f)
  if (b >= 1) aneis(ct, min(18 * c.d, r * 5.5f), Color(0xFFFFC85A), longe * min(1f, i * 1.6f))
  val cor = if (b >= 2) Color(0xFFFFE39A) else if (b >= 0) Color(0xFFD79B2E) else Color(0xFF4A3C1F)
  val tl = Offset(ct.x - r, ct.y - r * 0.55f)
  drawOval(cor, tl, Size(r * 2, r * 1.1f))
  if (r > 2.5f * c.d) drawOval(TINTA, tl, Size(r * 2, r * 1.1f), style = Stroke(c.d))
}

private fun DrawScope.baliza(c: Cena, o: Coisa, L: Float, A: Float) {
  // Poste branco, faixa preta no topo e o refletor dentro dela.
  val d = c.d
  val i = luzNo(o.x, o.z, L, A) * if (o.x > 0) 1.25f else 0.8f
  val b = faixaDe(i)
  val x = c.px(o.x, o.z)
  val yc = c.py(0f, o.z)
  val yt = c.py(1.05f, o.z)
  val lw = max(d, c.fx * 0.12f / o.z)
  val corpo = listOf(Color(0xFF2A3040), Color(0xFF6B6A66), Color(0xFFBDB7AA), Color(0xFFECE6D7))[(b + 1).coerceIn(0, 3)]
  val hf = max(1.2f * d, c.fy * 0.22f / o.z)
  drawRect(corpo, Offset(x - lw / 2, yt), Size(lw, yc - yt))
  drawRect(TINTA, Offset(x - lw / 2, yt), Size(lw, hf))
  val hr = max(d, hf * 0.62f)
  val rw = if (lw > 3 * d) lw * 0.6f else lw
  val claro = b >= 1
  val cor = if (o.x > 0) (if (claro) Color(0xFFFFF6E2) else Color(0xFF5A5D66)) else (if (claro) Color(0xFFFFB347) else Color(0xFF5A4426))
  drawRect(cor, Offset(x - rw / 2, yt + hf * 0.2f), Size(rw, hr))
  if (lw > 2.2f * d) drawRect(TINTA, Offset(x - lw / 2, yt), Size(lw, yc - yt), style = Stroke(min(2.2f * d, lw * 0.18f)))
  if (claro) aneis(Offset(x, yt + hf * 0.5f), min(28 * d, max(5 * d, hr * 3.4f)), cor, min(1f, i * 1.5f) * ((o.z - 5f) / 12f).coerceIn(0f, 1f))
}

private fun DrawScope.placa(c: Cena, o: Coisa, L: Float, A: Float) {
  val d = c.d
  val b = faixaDe(luzNo(o.x - 0.6f, o.z, L, A) * 1.5f)
  val k = (b + 1).coerceIn(0, 3)
  val x = c.px(o.x, o.z)
  val yc = c.py(0f, o.z)
  val ym = c.py(2.05f, o.z)
  val r = c.fy * 0.42f / o.z
  val lw = max(d, c.fx * 0.08f / o.z)
  drawRect(if (b >= 1) Color(0xFF8F8C86) else Color(0xFF2A3040), Offset(x - lw / 2, ym), Size(lw, yc - ym))
  if (r < 1.4f * d) return
  val centro = Offset(x, ym)
  drawCircle(listOf(Color(0xFF3B1A22), Color(0xFF7A2630), Color(0xFFC8323E), Color(0xFFE4414B))[k], r, centro)
  drawCircle(listOf(Color(0xFF2C303A), Color(0xFF7D7A74), Color(0xFFD9D3C6), Color(0xFFFBF6EA))[k], r * 0.76f, centro)
  if (r > 3 * d) drawCircle(TINTA, r, centro, style = Stroke((r * 0.07f).coerceIn(0.8f * d, 2.4f * d)))
  if (r > 5 * d) {
    c.tinta.textSize = r * 0.78f
    c.tinta.color = if (b >= 1) 0xFF11141B.toInt() else 0xFF1D212B.toInt()
    drawContext.canvas.nativeCanvas.drawText("80", x, ym + r * 0.28f, c.tinta)
  }
  if (b >= 2) aneis(centro, r * 2.3f, Color(0xFFFFECC8), 0.35f)
}

private fun DrawScope.poeira(c: Cena, q: Quadro, L: Float, A: Float) {
  // Particulas no ar: so aparecem onde o facho passa.
  val p = c.poeira
  for (i in 0 until p.size / 4) {
    val z = 2.4f + ((p[i * 4 + 2] - q.percorrido * 0.9f) % 36f + 36f) % 36f
    val x = p[i * 4] + sin(q.t * 0.7f + p[i * 4 + 3]) * 0.15f
    val y = p[i * 4 + 1] + sin(q.t * 0.9f + i) * 0.08f
    val b = faixaDe(luzNo(x, z, L, A) * exp(-y * 0.6f))
    if (b < 1) continue
    val cor = if (b >= 3) Color(0xCCFFF0CD) else Color(0x73FFE2AA)
    drawCircle(cor, max(0.7f * c.d, c.fy * 0.012f / z), Offset(c.px(x, z), c.py(y, z)))
  }
}

private fun DrawScope.capo(c: Cena, luz: Float) {
  val d = c.d
  drawPath(c.capoCorpo, Color(0xFF070B12))
  // Reflexo da pista no capo: uma faixa chapada logo abaixo do vinco.
  translate(0f, 5 * d) { drawPath(c.capo, Color(0xFFFFD696).copy(alpha = 0.05f + 0.13f * luz), style = Stroke(4 * d)) }
  drawPath(c.capo, TINTA, style = Stroke(3.2f * d, cap = StrokeCap.Round))
  drawPath(c.capo, Color(0xFFFFE2B0).copy(alpha = 0.12f + 0.3f * luz), style = Stroke(d, cap = StrokeCap.Round))
}
