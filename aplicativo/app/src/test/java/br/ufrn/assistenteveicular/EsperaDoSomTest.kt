package br.ufrn.assistenteveicular

import br.ufrn.assistenteveicular.voz.EsperaDoSom
import org.junit.Assert.assertEquals
import org.junit.Test

// O primeiro som de um turno PCM e quando o primeiro quadro dele sai da
// trilha, nao quando foi escrito: o write so enche o buffer.
class EsperaDoSomTest {
  @Test fun escreverNaoESoar() {
    val e = EsperaDoSom(taxa = 1000) // 1 quadro por ms, conta facil
    e.esperar("t1", quadro = 0, emMs = 100)
    assertEquals(emptyList<Pair<String, Long>>(), e.conferir(quadroTocado = 0, emMs = 100))
    assertEquals(emptyList<Pair<String, Long>>(), e.conferir(quadroTocado = 0, emMs = 180))
  }

  @Test fun marcaOInstanteDoPrimeiroQuadroPelaLeitura() {
    val e = EsperaDoSom(taxa = 1000)
    e.esperar("t1", quadro = 0, emMs = 100)
    e.conferir(0, 150)
    // Leitura em 300 com 40 quadros tocados: o primeiro saiu em 260, nao em
    // 100 (o write) nem em 300 (a leitura).
    assertEquals(listOf("t1" to 260L), e.conferir(quadroTocado = 40, emMs = 300))
    // Uma vez so por turno.
    assertEquals(emptyList<Pair<String, Long>>(), e.conferir(quadroTocado = 90, emMs = 350))
  }

  @Test fun turnoQueComecaNoMeioDaTrilhaEsperaOQuadroDele() {
    val e = EsperaDoSom(taxa = 1000)
    e.esperar("t1", quadro = 0, emMs = 0)
    e.esperar("t2", quadro = 500, emMs = 10)
    assertEquals(listOf("t1" to 0L), e.conferir(quadroTocado = 200, emMs = 200))
    assertEquals(listOf("t2" to 600L), e.conferir(quadroTocado = 600, emMs = 700))
  }

  @Test fun nuncaAntesDoWrite() {
    val e = EsperaDoSom(taxa = 1000)
    e.esperar("t1", quadro = 0, emMs = 100)
    // Leitura que recontaria para antes do write fica no write.
    assertEquals(listOf("t1" to 100L), e.conferir(quadroTocado = 500, emMs = 300))
  }
}
