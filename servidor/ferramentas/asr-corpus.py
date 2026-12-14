# Corpus de ASR real para a robustez (plano de 28/10/2026, trilha 2).
#
#   <python de .venv-asr> ferramentas/asr-corpus.py <entrada.json> <saida.json>
#
# Nao e para rodar direto: ferramentas/asr-real.mjs escreve a entrada so com
# perguntas do dev e chama este script. A entrada e {"perguntas": [{"id",
# "texto"}], "voz": <modelo.onnx>}.
#
# Para cada pergunta: o Piper fala o texto; o audio limpo e transcrito; depois,
# para cada SNR e cada semente, soma-se ruido rosa na SNR declarada e
# transcreve-se de novo. A saida e regravada a cada pergunta e, se ja existir,
# o id gravado e pulado: uma rodada interrompida retoma de onde parou.
#
# Tudo o que muda o resultado esta em CONFIG e vai para o arquivo. Nada aqui foi
# ajustado olhando resultado: os valores sao os do plano, commitado antes.

import json
import os
import sys
import time
import zlib

import numpy as np

CONFIG = {
    "snr_db": [20, 10, 5, 0, -5],
    "sementes": [1, 2, 3],
    "ruido": "rosa (1/f), espectro moldado por FFT sobre ruido branco gaussiano",
    # Potencia do sinal medida sobre o clipe inteiro do Piper, que quase nao
    # tem silencio nas pontas.
    "potencia_do_sinal": "clipe inteiro",
    "whisper": {
        "modelo": "small",
        "compute_type": "int8",
        "device": "cpu",
        "language": "pt",
        "beam_size": 5,
        "temperature": 0,
        "condition_on_previous_text": False,
        "vad_filter": False,
    },
}


def semente_de(id_, snr, semente):
    # crc32 e estavel entre execucoes; hash() do Python nao e.
    return zlib.crc32(f"{id_}|{snr}|{semente}".encode("utf-8"))


def ruido_rosa(n, rng):
    branco = rng.standard_normal(n)
    espectro = np.fft.rfft(branco)
    f = np.arange(len(espectro), dtype=float)
    f[0] = 1.0  # sem divisao por zero; o termo DC e zerado logo abaixo
    espectro = espectro / np.sqrt(f)
    espectro[0] = 0
    rosa = np.fft.irfft(espectro, n)
    return rosa / np.sqrt(np.mean(rosa**2))


def somar_ruido(sinal, snr_db, rng):
    potencia = np.mean(sinal**2)
    alvo = potencia / (10 ** (snr_db / 10))
    return sinal + ruido_rosa(len(sinal), rng) * np.sqrt(alvo)


def para_16k(amostras, taxa):
    # O Whisper espera 16 kHz. O decodificador do faster-whisper (PyAV) quebrou
    # com o av instalado em 28/10 (metadata_errors), entao o vetor vai pronto:
    # reamostragem polifasica, com o filtro anti-aliasing do scipy.
    from math import gcd
    from scipy.signal import resample_poly

    g = gcd(16000, taxa)
    saida = resample_poly(amostras, 16000 // g, taxa // g)
    pico = np.max(np.abs(saida))
    if pico > 1:
        saida = saida / pico  # escala o sinal e o ruido juntos: a SNR nao muda
    return saida.astype(np.float32)


def transcrever(modelo, audio):
    w = CONFIG["whisper"]
    t0 = time.perf_counter()
    segmentos, _ = modelo.transcribe(
        audio,
        language=w["language"],
        beam_size=w["beam_size"],
        temperature=w["temperature"],
        condition_on_previous_text=w["condition_on_previous_text"],
        vad_filter=w["vad_filter"],
    )
    segmentos = list(segmentos)
    ms = round((time.perf_counter() - t0) * 1000)
    texto = " ".join(s.text.strip() for s in segmentos).strip()
    # A media do log-prob por segmento e o candidato a confianca do ASR (ADR
    # 12); sem segmento, nao ha numero.
    logprob = float(np.mean([s.avg_logprob for s in segmentos])) if segmentos else None
    sem_fala = float(max(s.no_speech_prob for s in segmentos)) if segmentos else None
    return {"texto": texto, "avg_logprob": logprob, "no_speech_prob": sem_fala, "ms": ms}


def gravar(caminho, estado):
    tmp = caminho + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(estado, f, ensure_ascii=False, indent=1)
    os.replace(tmp, caminho)


def main():
    if len(sys.argv) != 3:
        print("uso: asr-corpus.py <entrada.json> <saida.json>", file=sys.stderr)
        return 2
    entrada_p, saida_p = sys.argv[1], sys.argv[2]
    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)

    from faster_whisper import WhisperModel
    from piper import PiperVoice

    voz = PiperVoice.load(entrada["voz"])
    taxa = voz.config.sample_rate
    w = CONFIG["whisper"]
    modelo = WhisperModel(w["modelo"], device=w["device"], compute_type=w["compute_type"])

    if os.path.exists(saida_p):
        with open(saida_p, encoding="utf-8") as f:
            estado = json.load(f)
        if estado.get("config") != CONFIG or estado.get("voz") != os.path.basename(entrada["voz"]):
            print("recusado: o arquivo de saida foi gerado com outra configuracao", file=sys.stderr)
            return 1
    else:
        estado = {"formato": 1, "voz": os.path.basename(entrada["voz"]), "taxa_hz": taxa,
                  "config": CONFIG, "transcricoes": []}
    feitos = {t["id"] for t in estado["transcricoes"]}

    total = len(entrada["perguntas"])
    for i, p in enumerate(entrada["perguntas"], 1):
        if p["id"] in feitos:
            continue
        pcm = b"".join(c.audio_int16_bytes for c in voz.synthesize(p["texto"]))
        sinal = np.frombuffer(pcm, dtype="<i2").astype(float) / 32768
        linhas = [{"id": p["id"], "condicao": "limpo", "semente": 0,
                   "duracao_ms": round(1000 * len(sinal) / taxa),
                   **transcrever(modelo, para_16k(sinal, taxa))}]
        for snr in CONFIG["snr_db"]:
            for s in CONFIG["sementes"]:
                rng = np.random.default_rng(semente_de(p["id"], snr, s))
                ruidoso = somar_ruido(sinal, snr, rng)
                linhas.append({"id": p["id"], "condicao": f"snr{snr}", "semente": s,
                               "duracao_ms": linhas[0]["duracao_ms"],
                               **transcrever(modelo, para_16k(ruidoso, taxa))})
        estado["transcricoes"].extend(linhas)
        gravar(saida_p, estado)
        print(f"{i}/{total} {p['id']}: {linhas[0]['texto'][:70]}", file=sys.stderr, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
