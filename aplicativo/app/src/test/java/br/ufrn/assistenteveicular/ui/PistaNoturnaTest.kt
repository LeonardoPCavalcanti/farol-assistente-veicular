package br.ufrn.assistenteveicular.ui

import org.junit.Assert.assertTrue
import org.junit.Test

class PistaNoturnaTest {
  // A camera esta na faixa da direita (X = 1,8 m); X negativo e a outra mao.
  @Test
  fun farolBaixoNaoIluminaAOutraMaoComoAPropria() {
    for (z in listOf(25f, 40f, 60f)) {
      val propria = luzBaixa(1.8f + 4f, z)
      val outra = luzBaixa(1.8f - 4f, z)
      assertTrue("z=$z: direita $propria deveria passar a esquerda $outra com folga", propria > outra * 1.5f)
    }
  }

  @Test
  fun aLuzBateNoChaoAdianteDoCapoENaoColadaNele() {
    assertTrue(luzBaixa(1.8f, 15f) > luzBaixa(1.8f, 3f) * 2f)
    assertTrue(luzBaixa(1.8f, 15f) > luzBaixa(1.8f, 120f) * 4f)
  }

  @Test
  fun farolAltoVaiMaisLongeQueOBaixo() {
    assertTrue(luzAlta(1.8f, 120f) > luzBaixa(1.8f, 120f))
  }
}
