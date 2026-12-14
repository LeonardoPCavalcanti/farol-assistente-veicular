package br.ufrn.assistenteveicular.turno

/**
 * O ultimo instante em que o microfone ouviu voz de verdade, pelo nivel que o
 * reconhecedor manda. O `onEndOfSpeech` do Android so chega depois de um
 * trecho de silencio que ele espera para ter certeza, e esse trecho o
 * motorista sente como demora sem que nenhum marco o veja. A diferenca entre
 * `fim_de_fala_ms` e `ultima_voz_ms` e essa espera.
 *
 * Voz e o nivel pelo menos [margemDb] acima do menor nivel visto na escuta:
 * o piso de ruido muda de carro para carro, entao nao ha limiar fixo.
 */
class FimDaVoz(private val margemDb: Float = 3f) {
  private var piso = Float.MAX_VALUE
  var ultimaVoz: Long? = null
    private set

  fun ouvir(rmsDb: Float, emMs: Long) {
    if (rmsDb < piso) piso = rmsDb
    if (rmsDb >= piso + margemDb) ultimaVoz = emMs
  }
}
