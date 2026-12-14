# Tabela de TTS: Piper contra Kokoro pelo Voicebox (plano de 28/10/2026, trilha 4).
#
#   <python de .venv-asr> ferramentas/tts-tabela.py <entrada.json> <saida.json>
#
# Nao e para rodar direto: ferramentas/tts-tabela.mjs escreve a entrada so com
# perguntas do dev. Para cada voz e cada frase: tempo de sintese, duracao do
# audio e o que o Whisper (a configuracao da trilha 2) entende do audio limpo.
#
# O Piper roda aqui dentro; o Kokoro e uma requisicao a /generate/stream do
# Voicebox, que devolve o WAV inteiro de uma vez. O tempo do Kokoro inclui
# entao o HTTP local, e nenhum dos dois e tempo ate o primeiro audio.
#
# A rodada cria um perfil por voz do Kokoro no Voicebox e apaga, no fim, os
# perfis e o historico que criou.

import io
import json
import os
import sys
import time
import unicodedata
import urllib.request
import wave
from importlib import import_module

import numpy as np

# para_16k, transcrever e a CONFIG do Whisper vem do script da trilha 2: o
# reconhecedor que julga a voz e o mesmo que mediu o ASR.
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
asr = import_module("asr-corpus")

VOICEBOX = "http://127.0.0.1:17493"
KOKORO = ["pf_dora", "pm_alex"]
SEMENTE = 1


def pedir(metodo, caminho, corpo=None):
    dados = json.dumps(corpo).encode("utf-8") if corpo is not None else None
    req = urllib.request.Request(VOICEBOX + caminho, data=dados, method=metodo,
                                 headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as r:
        return r.read()


def ler_wav(dados):
    with wave.open(io.BytesIO(dados)) as w:
        taxa, largura, canais = w.getframerate(), w.getsampwidth(), w.getnchannels()
        quadros = w.readframes(w.getnframes())
    if largura != 2:
        raise ValueError(f"WAV de {8 * largura} bits; esperado 16")
    x = np.frombuffer(quadros, dtype="<i2").astype(float) / 32768
    if canais > 1:
        x = x.reshape(-1, canais).mean(axis=1)
    return x, taxa


def palavras(t):
    t = unicodedata.normalize("NFD", t.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return [p for p in "".join(c if c.isalnum() else " " for c in t).split() if p]


def edicoes(a, b):
    ant = list(range(len(b) + 1))
    for i in range(1, len(a) + 1):
        atual = [i]
        for j in range(1, len(b) + 1):
            atual.append(min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] != b[j - 1])))
        ant = atual
    return ant[len(b)]


def main():
    entrada_p, saida_p = sys.argv[1], sys.argv[2]
    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)
    frases = entrada["perguntas"]

    from faster_whisper import WhisperModel
    from piper import PiperVoice

    w = asr.CONFIG["whisper"]
    modelo = WhisperModel(w["modelo"], device=w["device"], compute_type=w["compute_type"])

    piper = PiperVoice.load(entrada["voz"])

    def sintese_piper(texto):
        pcm = b"".join(c.audio_int16_bytes for c in piper.synthesize(texto))
        return np.frombuffer(pcm, dtype="<i2").astype(float) / 32768, piper.config.sample_rate

    perfis = {}
    for v in KOKORO:
        p = json.loads(pedir("POST", "/profiles", {
            "name": f"tcc-tts-{v}", "language": "pt", "voice_type": "preset",
            "preset_engine": "kokoro", "preset_voice_id": v, "default_engine": "kokoro"}))
        perfis[v] = p["id"]

    def sintese_kokoro(v):
        def f(texto):
            dados = pedir("POST", "/generate/stream", {"profile_id": perfis[v], "text": texto, "language": "pt",
                                                       "engine": "kokoro", "seed": SEMENTE})
            return ler_wav(dados)
        return f

    vozes = {"piper/pt_BR-faber-medium": sintese_piper, **{f"kokoro/{v}": sintese_kokoro(v) for v in KOKORO}}
    linhas = []
    try:
        for nome, sintese in vozes.items():
            sintese("Pronto.")  # aquecimento, descartado
            for i, p in enumerate(frases, 1):
                t0 = time.perf_counter()
                x, taxa = sintese(p["texto"])
                ms = (time.perf_counter() - t0) * 1000
                dur = 1000 * len(x) / taxa
                t = asr.transcrever(modelo, asr.para_16k(x, taxa))
                ref = palavras(p["texto"])
                linhas.append({"voz": nome, "id": p["id"], "sintese_ms": round(ms), "duracao_ms": round(dur),
                               "transcricao": t["texto"], "wer": edicoes(ref, palavras(t["texto"])) / len(ref)})
                if i % 10 == 0:
                    print(f"{nome} {i}/{len(frases)}", file=sys.stderr, flush=True)
    finally:
        # O que a rodada criou no Voicebox sai dele, deu certo ou nao.
        # /history com limit alto devolve 500 (Voicebox 0.5.0); vai por perfil,
        # 50 por pagina, ate esvaziar.
        for pid in perfis.values():
            try:
                for _ in range(100):
                    itens = json.loads(pedir("GET", f"/history?profile_id={pid}&limit=50"))["items"]
                    if not itens:
                        break
                    for g in itens:
                        pedir("DELETE", f"/history/{g['id']}")
            except Exception as e:  # limpeza nao derruba o resultado
                print(f"limpeza do historico de {pid} falhou: {e}", file=sys.stderr)
        for pid in perfis.values():
            try:
                pedir("DELETE", f"/profiles/{pid}")
            except Exception as e:
                print(f"perfil {pid} nao foi apagado: {e}", file=sys.stderr)

    resumo = {}
    for nome in vozes:
        ls = [l for l in linhas if l["voz"] == nome]
        ms = np.array([l["sintese_ms"] for l in ls])
        rtf = np.array([l["sintese_ms"] / l["duracao_ms"] for l in ls])
        resumo[nome] = {"n": len(ls), "sintese_mediana_ms": float(np.median(ms)), "sintese_p90_ms": float(np.percentile(ms, 90)),
                        "fator_tempo_real_mediana": float(np.median(rtf)), "wer_media": float(np.mean([l["wer"] for l in ls])),
                        "frases_sem_erro": int(sum(l["wer"] == 0 for l in ls))}
        r = resumo[nome]
        print(f"{nome:28s} sintese mediana {r['sintese_mediana_ms']:.0f} ms  p90 {r['sintese_p90_ms']:.0f} ms  "
              f"RTF {r['fator_tempo_real_mediana']:.2f}  WER {100 * r['wer_media']:.1f}%  sem erro {r['frases_sem_erro']}/{r['n']}")
    with open(saida_p, "w", encoding="utf-8") as f:
        json.dump({"whisper": asr.CONFIG["whisper"], "semente_kokoro": SEMENTE, "resumo": resumo, "linhas": linhas},
                  f, ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
