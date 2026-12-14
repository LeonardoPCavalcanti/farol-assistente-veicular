package br.ufrn.assistenteveicular.voz

/** De onde vem a pergunta falada. */
enum class OrigemDaVoz {
  /** Reconhecedor do Android, no microfone do telefone ou na rota Bluetooth. */
  TELEFONE,
  /** Speech do DAT: o reconhecimento roda nos oculos. */
  OCULOS,
  /** MockDeviceKit do DAT no lugar dos oculos, com o reconhecedor do telefone. */
  SIMULADOS,
}
