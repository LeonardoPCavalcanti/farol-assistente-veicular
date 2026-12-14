# Sintese local com o Piper para o servidor (src/provedores/voz.js).
#
#   <python do venv> ferramentas/voz-piper.py <modelo.onnx>
#
# Carrega o modelo uma vez e fica vivo: uma frase por linha no stdin, em JSON
# ({"texto": "..."}); para cada uma, escreve no stdout um cabecalho de 4 bytes
# (uint32 little-endian) com o tamanho e o PCM s16le mono na taxa do modelo.
# O primeiro quadro, vazio, diz que o modelo carregou (pronto). Tamanho
# 0xFFFFFFFF quer dizer que aquela frase falhou; o processo segue.
# Termina quando o stdin fecha, o que acontece quando o servidor morre.
#
# Testado com piper-tts 1.8.0 (PiperVoice.load e synthesize devolvendo
# AudioChunk com audio_int16_bytes).

import json
import os
import struct
import sys

FALHA = 0xFFFFFFFF


def main():
    if len(sys.argv) != 2:
        print("uso: voz-piper.py <modelo.onnx>", file=sys.stderr)
        return 2

    # O stdout e do protocolo. Qualquer print de biblioteca, inclusive do
    # codigo nativo do onnxruntime escrevendo no descritor 1, dessincronizaria
    # os quadros; entao o descritor 1 passa a apontar para o stderr e os
    # quadros saem por uma copia do descritor original.
    saida = os.fdopen(os.dup(1), "wb")
    os.dup2(2, 1)
    sys.stdout = sys.stderr

    from piper import PiperVoice

    voz = PiperVoice.load(sys.argv[1])
    # Aquecimento: a primeira inferencia do onnxruntime e lenta. Medido em
    # 25/10 nesta CPU, sem aquecer: ttfa_artigo 3698 ms no primeiro turno e
    # 648 ms no segundo, mesma pergunta. O resultado e descartado.
    for _ in voz.synthesize("Pronto."):
        pass
    print(f"piper pronto: {sys.argv[1]} a {voz.config.sample_rate} Hz", file=sys.stderr, flush=True)
    # Quadro vazio de pronto, antes de qualquer frase: o servidor so liga a
    # voz depois dele, e um Python que morre antes disso desliga a voz no
    # inicio em vez de falhar na primeira pergunta.
    saida.write(struct.pack("<I", 0))
    saida.flush()

    entrada = sys.stdin.buffer
    while True:
        linha = entrada.readline()
        if not linha:
            return 0
        if not linha.strip():
            continue
        try:
            texto = json.loads(linha.decode("utf-8"))["texto"]
            if not isinstance(texto, str):
                raise ValueError("texto nao e string")
            pcm = b"".join(c.audio_int16_bytes for c in voz.synthesize(texto))
            saida.write(struct.pack("<I", len(pcm)))
            saida.write(pcm)
        except Exception as e:  # uma frase ruim nao derruba o processo
            print(f"falha na frase: {e}", file=sys.stderr, flush=True)
            saida.write(struct.pack("<I", FALHA))
        saida.flush()


if __name__ == "__main__":
    sys.exit(main())
