package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.turno.FimDaVoz
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class FimDaVozTest {
  @Test fun marcaOUltimoNivelDeVozNaoOSilencioDepois() {
    val f = FimDaVoz()
    // Ruido em -2, fala entre 6 e 9, e o silencio que o reconhecedor espera.
    listOf(-2f to 0L, -1.5f to 50L, 7f to 100L, 9f to 400L, 6f to 900L, -1f to 1000L, -2f to 1800L)
      .forEach { (db, t) -> f.ouvir(db, t) }
    assertEquals(900L, f.ultimaVoz)
  }

  @Test fun soRuidoNaoEVoz() {
    val f = FimDaVoz()
    listOf(-2f to 0L, -1f to 50L, 0f to 100L).forEach { (db, t) -> f.ouvir(db, t) }
    assertNull(f.ultimaVoz)
  }
}
