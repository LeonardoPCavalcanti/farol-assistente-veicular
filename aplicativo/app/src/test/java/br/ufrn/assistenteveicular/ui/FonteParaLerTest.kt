package br.ufrn.assistenteveicular.ui

import org.junit.Assert.assertEquals
import org.junit.Test

class FonteParaLerTest {
  @Test fun aFonteGanhaOAcentoSoNaTela() {
    assertEquals("manual, página 204", fonteParaLer("manual, pagina 204"))
    assertEquals("manual, páginas 13 e 14", fonteParaLer("manual, paginas 13 e 14"))
    assertEquals("manual, página 190 (sem LLM)", fonteParaLer("manual, pagina 190 (sem LLM)"))
    assertEquals("pedido de descrição", fonteParaLer("pedido de descricao"))
    assertEquals("manual, tabela de luzes de advertência, página 14", fonteParaLer("manual, tabela de luzes de advertencia, pagina 14"))
  }

  @Test fun soAPalavraInteira() {
    // "paginacao" ou um rotulo que ja venha acentuado ficam como vieram.
    assertEquals("paginacao do manual", fonteParaLer("paginacao do manual"))
    assertEquals("manual, página 12", fonteParaLer("manual, página 12"))
  }
}
