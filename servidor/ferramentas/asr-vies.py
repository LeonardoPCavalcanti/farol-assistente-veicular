# Vies do reconhecimento pelo lexico da camada de vocabulario (plano de
# 31/10/2026, 2026-10-31-vies-do-asr.md).
#
#   <python de .venv-asr> ferramentas/asr-vies.py audio <entrada.json> <pasta>
#   <python de .venv-asr> ferramentas/asr-vies.py <braco> <entrada.json> <saida.json> <pasta>
#   <python de .venv-asr> ferramentas/asr-vies.py audio-voz <piper|kokoro> <entrada.json> <pasta> [falas.json]
#
# audio-voz (plano de 04/11/2026, 2026-11-04-voz-e-acento.md) separa a voz do
# texto lido: Kokoro (Voicebox aberto, semente fixa) ou Piper, sobre o texto do
# gabarito ou sobre falas.json, o mesmo texto com os acentos de volta.
#
# O Piper e estocastico (o ruido do VITS sai do onnx, sem semente): a mesma
# frase sai com outra duracao a cada sintese. Por isso o primeiro passo,
# "audio", sintetiza cada pergunta uma vez e guarda o audio limpo em <pasta>;
# todos os bracos leem dali, e o pareamento e sobre o mesmo audio. O t2 foi um
# sorteio so e nao se regenera.
#
# braco: small | small-prompt | turbo | turbo-prompt. "small" e o Whisper small
# local com a mesma CONFIG do corpus t2 (asr-corpus.py); "turbo" e o
# whisper-large-v3-turbo da Groq (GROQ_API_KEY no ambiente). O sufixo -prompt
# passa o lexico como initial_prompt (local) ou prompt (Groq).
#
# O ruido rosa e o de asr-corpus.py, com a mesma semente por (pergunta, SNR,
# semente). Os bracos turbo fazem so a semente 1 de cada SNR, pelo
# limite de requisicoes da Groq. A saida e regravada a cada pergunta e retoma
# de onde parou.
#
# O lexico sai de dados/vocabulario.json: as chaves de "expansoes" (como o
# motorista fala), na ordem do arquivo, cortadas no ultimo termo que cabe em
# LIMITE_TOKENS. Nada aqui le o gabarito.

import importlib.util
import io
import json
import os
import sys
import time
import urllib.error
import urllib.request
import uuid
import wave

import numpy as np

aqui = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("asr_corpus", os.path.join(aqui, "asr-corpus.py"))
corpus = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(corpus)

BRACOS = {"small", "small-prompt", "turbo", "turbo-prompt"}
PREFIXO = "Perguntas de um motorista sobre o carro: "
LIMITE_TOKENS = 220  # a Groq aceita ate 224; o faster-whisper corta em 223
GROQ_URL = "https://api.groq.com/openai/v1/audio/transcriptions"
GROQ_MODELO = "whisper-large-v3-turbo"
PAUSA_GROQ_S = 3.2  # 20 requisicoes por minuto no plano gratuito


def lexico(tokenizar):
    with open(os.path.join(aqui, "../dados/vocabulario.json"), encoding="utf-8") as f:
        chaves = list(json.load(f)["expansoes"].keys())
    usados = []
    for c in chaves:
        texto = PREFIXO + ", ".join(usados + [c]) + "."
        if tokenizar(texto) > LIMITE_TOKENS:
            break
        usados.append(c)
    texto = PREFIXO + ", ".join(usados) + "."
    return {"texto": texto, "tokens": tokenizar(texto), "termos": len(usados),
            "fora": chaves[len(usados):]}


def contador_de_tokens():
    import glob
    import tokenizers
    achados = glob.glob(os.path.expanduser(
        "~/.cache/huggingface/hub/models--Systran--faster-whisper-small/snapshots/*/tokenizer.json"))
    tk = tokenizers.Tokenizer.from_file(achados[0])
    return lambda t: len(tk.encode(" " + t).ids)


def wav_16k(audio):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(16000)
        w.writeframes((np.clip(audio, -1, 1) * 32767).astype("<i2").tobytes())
    return buf.getvalue()


def transcrever_groq(audio, prompt, chave):
    campos = {"model": GROQ_MODELO, "language": "pt", "temperature": "0", "response_format": "verbose_json"}
    if prompt:
        campos["prompt"] = prompt
    fronteira = uuid.uuid4().hex
    corpo = b""
    for k, v in campos.items():
        corpo += f"--{fronteira}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n{v}\r\n".encode("utf-8")
    corpo += (f"--{fronteira}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"a.wav\"\r\n"
              "Content-Type: audio/wav\r\n\r\n").encode("utf-8") + wav_16k(audio) + f"\r\n--{fronteira}--\r\n".encode()
    req = urllib.request.Request(GROQ_URL, data=corpo, method="POST", headers={
        "Authorization": f"Bearer {chave}", "Content-Type": f"multipart/form-data; boundary={fronteira}",
        # O Cloudflare da Groq devolve 403 para o User-Agent padrao do urllib.
        "User-Agent": "assistente-veicular-asr/1"})
    for tentativa in range(6):
        t0 = time.perf_counter()
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                d = json.loads(r.read().decode("utf-8"))
            break
        except urllib.error.HTTPError as e:
            if e.code != 429 or tentativa == 5:
                raise
            time.sleep(float(e.headers.get("retry-after") or 20))
    ms = round((time.perf_counter() - t0) * 1000)
    seg = d.get("segments") or []
    logprob = float(np.mean([s["avg_logprob"] for s in seg])) if seg else None
    sem_fala = float(max(s["no_speech_prob"] for s in seg)) if seg else None
    return {"texto": d.get("text", "").strip(), "avg_logprob": logprob, "no_speech_prob": sem_fala, "ms": ms}


def transcrever_local(modelo, audio, prompt):
    w = corpus.CONFIG["whisper"]
    t0 = time.perf_counter()
    segmentos, _ = modelo.transcribe(
        audio, language=w["language"], beam_size=w["beam_size"], temperature=w["temperature"],
        condition_on_previous_text=w["condition_on_previous_text"], vad_filter=w["vad_filter"],
        initial_prompt=prompt)
    segmentos = list(segmentos)
    ms = round((time.perf_counter() - t0) * 1000)
    texto = " ".join(s.text.strip() for s in segmentos).strip()
    logprob = float(np.mean([s.avg_logprob for s in segmentos])) if segmentos else None
    sem_fala = float(max(s.no_speech_prob for s in segmentos)) if segmentos else None
    return {"texto": texto, "avg_logprob": logprob, "no_speech_prob": sem_fala, "ms": ms}


def sintetizar(entrada, pasta):
    from piper import PiperVoice
    voz = PiperVoice.load(entrada["voz"])
    os.makedirs(pasta, exist_ok=True)
    for p in entrada["perguntas"]:
        destino = os.path.join(pasta, f"{p['id']}.npy")
        if os.path.exists(destino):
            continue
        pcm = b"".join(c.audio_int16_bytes for c in voz.synthesize(p["texto"]))
        np.save(destino, np.frombuffer(pcm, dtype="<i2"))
    with open(os.path.join(pasta, "taxa.json"), "w", encoding="utf-8") as f:
        json.dump({"taxa_hz": voz.config.sample_rate, "voz": os.path.basename(entrada["voz"])}, f)
    print(f"audio de {len(entrada['perguntas'])} perguntas em {pasta}", file=sys.stderr)
    return 0


# Ruido de cabine real de terceiros (plano 2026-11-04-ruido-de-cabine): o
# canal 1 do TCAR da DEMAND, interior de carro de passeio, 16 kHz, 300 s
# (dados/ruido/ORIGEM.txt). Liga com RUIDO=cabine no ambiente.
#
# A SNR de banda larga nao serve para este ruido: 97% da energia do TCAR esta
# abaixo de 60 Hz (36% abaixo de 20 Hz), e na SNR nominal -5 a fala ainda fica
# 27 dB acima dele na banda de 300 a 3400 Hz (controle de 04/11). Entao a
# cabine e calibrada pela banda da fala, clipe a clipe: para cada (pergunta,
# SNR, semente) mede-se a SNR na banda que o ruido rosa daquele mesmo sorteio
# produz, e o trecho de cabine e escalado para dar a mesma SNR na banda. O
# trecho passa antes por um passa-alta de 80 Hz (Butterworth de ordem 4), o
# corte tipico de microfone de telefone. A condicao "snrX" do arquivo de
# cabine e, por construcao, pareada com a "snrX" do rosa na mesma banda.
CABINE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "dados", "ruido", "TCAR", "ch01.wav")
CABINE_DESCRICAO = ("cabine real: DEMAND TCAR ch01 (Zenodo 1227121), trecho sorteado por semente, passa-alta 80 Hz, "
                    "SNR na banda 300-3400 Hz igual a do ruido rosa do mesmo sorteio")
BANDA_HZ = (300, 3400)


def potencia_na_banda(x, taxa):
    f = np.fft.rfftfreq(len(x), 1 / taxa)
    p = np.abs(np.fft.rfft(x)) ** 2
    return float(p[(f >= BANDA_HZ[0]) & (f <= BANDA_HZ[1])].sum())


def snr_na_banda(sinal, ruido, taxa):
    return 10 * np.log10(potencia_na_banda(sinal, taxa) / potencia_na_banda(ruido, taxa))


def carregar_cabine():
    from scipy.io import wavfile
    taxa, d = wavfile.read(CABINE)
    if taxa != 16000 or d.ndim != 1:
        raise SystemExit(f"recusado: {CABINE} devia ser mono a 16 kHz, veio {taxa} Hz e forma {d.shape}")
    d = d.astype(float) / 32768
    return d - d.mean()


def trecho_de_cabine(n, taxa, rng, cabine):
    from math import ceil, gcd
    from scipy.signal import butter, resample_poly, sosfiltfilt
    # Folga de meio segundo nas pontas para o filtro nao deixar transiente.
    folga = 8000
    m = ceil(n * 16000 / taxa) + 2 * folga
    inicio = int(rng.integers(0, len(cabine) - m))
    trecho = sosfiltfilt(butter(4, 80, btype="highpass", fs=16000, output="sos"), cabine[inicio:inicio + m])
    trecho = trecho[folga:-folga]
    if taxa != 16000:
        g = gcd(taxa, 16000)
        trecho = resample_poly(trecho, taxa // g, 16000 // g)
    return trecho[:n]


def somar_cabine(sinal, snr_db, semente, taxa, cabine):
    """Cabine com a SNR na banda igual a do ruido rosa do mesmo sorteio.
    Devolve o sinal ruidoso e a SNR na banda alcancada."""
    rosa = corpus.somar_ruido(sinal, snr_db, np.random.default_rng(semente)) - sinal
    alvo = snr_na_banda(sinal, rosa, taxa)
    trecho = trecho_de_cabine(len(sinal), taxa, np.random.default_rng(semente), cabine)
    escala = np.sqrt(potencia_na_banda(sinal, taxa) / (potencia_na_banda(trecho, taxa) * 10 ** (alvo / 10)))
    return sinal + escala * trecho, alvo


VOICEBOX = "http://127.0.0.1:17493"
KOKORO_VOZ = "pf_dora"  # a de menor WER na tabela de TTS de 28/10
# Canal dos oculos (plano 2026-11-05-banda-estreita). A documentacao do
# Wearables Device Access Toolkit diz que o microfone chega ao app pelo HFP
# "as 8 kHz mono". Liga com BANDA=estreita: depois do ruido (que e acustico,
# entra antes do microfone), o clipe desce a 8 kHz, com o filtro anti-alias
# do resample_poly, e volta a 16 kHz para o Whisper. Sem codec: o CVSD ou o
# mSBC do HFP nao estao aqui, entao o canal medido e o melhor caso da banda.
CANAL_DESCRICAO = "banda estreita: 16 kHz para 8 kHz e de volta (scipy resample_poly), sem codec"


def canal_hfp(audio16):
    from scipy.signal import resample_poly
    return resample_poly(resample_poly(audio16, 1, 2), 2, 1)[: len(audio16)]


KOKORO_SEMENTE = 1  # com semente o Kokoro repete o audio byte a byte (controle de 04/11)


def sem_acento(t):
    import unicodedata
    t = unicodedata.normalize("NFD", t)
    return unicodedata.normalize("NFC", "".join(c for c in t if unicodedata.category(c) != "Mn"))


def falas(entrada, acentos_p):
    """O texto que a voz le. Com acentos_p, o texto acentuado de cada pergunta,
    que so pode diferir do gabarito em diacritico: tirando os acentos, tem de
    sair igual, letra por letra."""
    if not acentos_p:
        return {p["id"]: p["texto"] for p in entrada["perguntas"]}
    with open(acentos_p, encoding="utf-8") as f:
        acentos = json.load(f)["falas"]
    saida = {}
    for p in entrada["perguntas"]:
        if p["id"] not in acentos:
            raise SystemExit(f"recusado: {p['id']} sem fala acentuada em {acentos_p}")
        if sem_acento(acentos[p["id"]]) != p["texto"]:
            raise SystemExit(f"recusado: a fala de {p['id']} muda mais que diacritico: {acentos[p['id']]!r}")
        saida[p["id"]] = acentos[p["id"]]
    return saida


def sintetizar_voz(voz, entrada, pasta, acentos_p):
    textos = falas(entrada, acentos_p)
    os.makedirs(pasta, exist_ok=True)
    if voz == "piper":
        from piper import PiperVoice
        v = PiperVoice.load(entrada["voz"])
        taxa, nome = v.config.sample_rate, os.path.basename(entrada["voz"])
        def gerar(t):
            return np.frombuffer(b"".join(c.audio_int16_bytes for c in v.synthesize(t)), dtype="<i2")
        fim = lambda: None
    else:
        def pedir(metodo, caminho, corpo=None):
            dados = json.dumps(corpo).encode("utf-8") if corpo is not None else None
            req = urllib.request.Request(VOICEBOX + caminho, data=dados, method=metodo,
                                         headers={"content-type": "application/json"})
            with urllib.request.urlopen(req, timeout=300) as r:
                return r.read()
        perfil = json.loads(pedir("POST", "/profiles", {
            "name": f"tcc-vies-{KOKORO_VOZ}", "language": "pt", "voice_type": "preset",
            "preset_engine": "kokoro", "preset_voice_id": KOKORO_VOZ, "default_engine": "kokoro"}))["id"]
        taxa, nome = None, f"kokoro/{KOKORO_VOZ}"
        def gerar(t):
            nonlocal taxa
            dados = pedir("POST", "/generate/stream", {"profile_id": perfil, "text": t, "language": "pt",
                                                       "engine": "kokoro", "seed": KOKORO_SEMENTE})
            with wave.open(io.BytesIO(dados)) as w:
                if w.getsampwidth() != 2 or w.getnchannels() != 1:
                    raise ValueError("WAV do Voicebox fora de 16 bits mono")
                taxa = w.getframerate()
                return np.frombuffer(w.readframes(w.getnframes()), dtype="<i2")
        fim = lambda: pedir("DELETE", f"/profiles/{perfil}")
    try:
        for p in entrada["perguntas"]:
            destino = os.path.join(pasta, f"{p['id']}.npy")
            if os.path.exists(destino):
                continue
            np.save(destino, gerar(textos[p["id"]]))
            print(f"{p['id']}: {textos[p['id']]}", file=sys.stderr, flush=True)
    finally:
        fim()
    if taxa is None:
        with open(os.path.join(pasta, "taxa.json"), encoding="utf-8") as f:
            taxa = json.load(f)["taxa_hz"]
    with open(os.path.join(pasta, "taxa.json"), "w", encoding="utf-8") as f:
        json.dump({"taxa_hz": taxa, "voz": nome, "semente": KOKORO_SEMENTE if voz == "kokoro" else None,
                   "acentos": os.path.basename(acentos_p) if acentos_p else None, "falas": textos}, f,
                  ensure_ascii=False)
    print(f"audio de {len(textos)} perguntas em {pasta}", file=sys.stderr)
    return 0


def main():
    if len(sys.argv) == 4 and sys.argv[1] == "audio":
        with open(sys.argv[2], encoding="utf-8") as f:
            return sintetizar(json.load(f), sys.argv[3])
    # audio-voz <piper|kokoro> <entrada.json> <pasta> [falas-acentuadas.json]
    if len(sys.argv) in (5, 6) and sys.argv[1] == "audio-voz" and sys.argv[2] in ("piper", "kokoro"):
        with open(sys.argv[3], encoding="utf-8") as f:
            entrada = json.load(f)
        return sintetizar_voz(sys.argv[2], entrada, sys.argv[4], sys.argv[5] if len(sys.argv) == 6 else None)
    if len(sys.argv) != 5 or sys.argv[1] not in BRACOS:
        print("uso: asr-vies.py audio <entrada.json> <pasta> | "
              "<small|small-prompt|turbo|turbo-prompt> <entrada.json> <saida.json> <pasta>", file=sys.stderr)
        return 2
    braco, entrada_p, saida_p, pasta = sys.argv[1:]
    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)
    with open(os.path.join(pasta, "taxa.json"), encoding="utf-8") as f:
        meta_audio = json.load(f)
    taxa = meta_audio["taxa_hz"]
    lex = lexico(contador_de_tokens())
    prompt = lex["texto"] if braco.endswith("-prompt") else None
    turbo = braco.startswith("turbo")
    sementes = [1] if turbo else corpus.CONFIG["sementes"]
    tipo_ruido = os.environ.get("RUIDO", "rosa")
    if tipo_ruido not in ("rosa", "cabine"):
        print(f"recusado: RUIDO={tipo_ruido}; use rosa ou cabine", file=sys.stderr)
        return 2
    banda = os.environ.get("BANDA", "larga")
    if banda not in ("larga", "estreita"):
        print(f"recusado: BANDA={banda}; use larga ou estreita", file=sys.stderr)
        return 2
    canal = canal_hfp if banda == "estreita" else (lambda a: a)
    cabine = carregar_cabine() if tipo_ruido == "cabine" else None
    descricao_corpus = {k: corpus.CONFIG[k] for k in ("snr_db", "ruido", "potencia_do_sinal")}
    if cabine is not None:
        descricao_corpus["ruido"] = CABINE_DESCRICAO
    config = {"braco": braco, "corpus": descricao_corpus,
              "sementes": sementes,
              "asr": {"provedor": "groq", "modelo": GROQ_MODELO, "language": "pt", "temperature": 0} if turbo
              else corpus.CONFIG["whisper"],
              "audio": os.path.basename(os.path.normpath(pasta)),
              "prompt": lex if prompt else None}
    if banda == "estreita":
        config["canal"] = CANAL_DESCRICAO

    if turbo:
        chave = os.environ.get("GROQ_API_KEY")
        if not chave:
            print("recusado: GROQ_API_KEY ausente (node --env-file=.env ou variavel de ambiente)", file=sys.stderr)
            return 1
        def ouvir(audio):
            r = transcrever_groq(audio, prompt, chave)
            time.sleep(PAUSA_GROQ_S)
            return r
    else:
        from faster_whisper import WhisperModel
        w = corpus.CONFIG["whisper"]
        modelo = WhisperModel(w["modelo"], device=w["device"], compute_type=w["compute_type"])
        def ouvir(audio):
            return transcrever_local(modelo, audio, prompt)

    if os.path.exists(saida_p):
        with open(saida_p, encoding="utf-8") as f:
            estado = json.load(f)
        if estado.get("config") != config:
            print("recusado: o arquivo de saida foi gerado com outra configuracao", file=sys.stderr)
            return 1
    else:
        estado = {"formato": 1, "voz": meta_audio.get("voz") or os.path.basename(entrada["voz"]), "taxa_hz": taxa,
                  "config": config, "transcricoes": []}
    feitos = {t["id"] for t in estado["transcricoes"]}

    total = len(entrada["perguntas"])
    for i, p in enumerate(entrada["perguntas"], 1):
        if p["id"] in feitos:
            continue
        sinal = np.load(os.path.join(pasta, f"{p['id']}.npy")).astype(float) / 32768
        dur = round(1000 * len(sinal) / taxa)
        linhas = [{"id": p["id"], "condicao": "limpo", "semente": 0, "duracao_ms": dur,
                   **ouvir(canal(corpus.para_16k(sinal, taxa)))}]
        for snr in corpus.CONFIG["snr_db"]:
            for s in sementes:
                semente = corpus.semente_de(p["id"], snr, s)
                extra = {}
                if cabine is not None:
                    ruidoso, alvo = somar_cabine(sinal, snr, semente, taxa, cabine)
                    extra = {"snr_banda_db": round(alvo, 3)}
                else:
                    ruidoso = corpus.somar_ruido(sinal, snr, np.random.default_rng(semente))
                linhas.append({"id": p["id"], "condicao": f"snr{snr}", "semente": s, "duracao_ms": dur, **extra,
                               **ouvir(canal(corpus.para_16k(ruidoso, taxa)))})
        estado["transcricoes"].extend(linhas)
        corpus.gravar(saida_p, estado)
        print(f"{i}/{total} {p['id']}: {linhas[0]['texto'][:70]}", file=sys.stderr, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
