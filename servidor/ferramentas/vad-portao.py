# Portao de voz: o Silero VAD antes do reconhecedor
# (docs/rodadas/planos/2026-11-05-portao-de-voz.md).
#
#   python ferramentas/vad-portao.py <entrada.json> <saida.json> <pasta do audio>
#
# Para cada pergunta do dev: o clipe sem fala (as 5 condicoes de asr-sem-fala.py)
# e o clipe com fala (limpo, rosa e cabine em snr20 e snr-5), cada um em banda
# larga e em banda estreita (canal_hfp). O detector e o Silero v6 do
# faster-whisper com VadOptions() padrao; nada e transcrito.

import importlib.util
import json
import os
import sys

import numpy as np

aqui = os.path.dirname(os.path.abspath(__file__))


def carregar(nome, arquivo):
    spec = importlib.util.spec_from_file_location(nome, os.path.join(aqui, arquivo))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


sem_fala = carregar("asr_sem_fala", "asr-sem-fala.py")
vies = sem_fala.vies
corpus = sem_fala.corpus

COM_FALA = ["limpo", "rosa_snr20", "rosa_snr-5", "cabine_snr20", "cabine_snr-5"]
CANAIS = ["larga", "estreita"]


def com_fala(condicao, sinal, id_, taxa, cabine):
    if condicao == "limpo":
        return sinal
    tipo, snr = condicao.split("_snr")
    snr = int(snr)
    semente = corpus.semente_de(id_, snr, 1)
    if tipo == "rosa":
        return corpus.somar_ruido(sinal, snr, np.random.default_rng(semente))
    ruidoso, _ = vies.somar_cabine(sinal, snr, semente, taxa, cabine)
    return ruidoso


def main():
    if len(sys.argv) != 4:
        print("uso: vad-portao.py <entrada.json> <saida.json> <pasta do audio>", file=sys.stderr)
        return 2
    entrada_p, saida_p, pasta = sys.argv[1:]
    from faster_whisper.vad import VadOptions, get_speech_timestamps
    import faster_whisper

    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)
    with open(os.path.join(pasta, "taxa.json"), encoding="utf-8") as f:
        taxa = json.load(f)["taxa_hz"]
    cabine = vies.carregar_cabine()
    opcoes = VadOptions()
    config = {"vad": "silero_vad_v6 (faster-whisper " + faster_whisper.__version__ + ")",
              "opcoes": {k: (None if v == float("inf") else v) for k, v in vars(opcoes).items()},
              "regra": "passa se ha pelo menos um trecho de fala", "semente": 1,
              "sem_fala": sem_fala.CONDICOES, "com_fala": COM_FALA, "canais": CANAIS,
              "canal_estreito": vies.CANAL_DESCRICAO, "ruido_cabine": vies.CABINE_DESCRICAO,
              "audio": os.path.basename(os.path.normpath(pasta))}

    linhas = []
    for i, p in enumerate(entrada["perguntas"], 1):
        sinal = np.load(os.path.join(pasta, f"{p['id']}.npy")).astype(float) / 32768
        clipes = [("sem_fala", c, sem_fala.ruido_sem_fala(c, sinal, p["id"], taxa, cabine)) for c in sem_fala.CONDICOES]
        clipes += [("com_fala", c, com_fala(c, sinal, p["id"], taxa, cabine)) for c in COM_FALA]
        for lado, cond, audio in clipes:
            a16 = corpus.para_16k(audio, taxa).astype(np.float32)
            for canal in CANAIS:
                x = a16 if canal == "larga" else vies.canal_hfp(a16).astype(np.float32)
                trechos = get_speech_timestamps(x, opcoes)
                fala_ms = round(sum(t["end"] - t["start"] for t in trechos) / 16)
                linhas.append({"id": p["id"], "lado": lado, "condicao": cond, "canal": canal,
                               "duracao_ms": round(1000 * len(x) / 16000), "trechos": len(trechos),
                               "fala_ms": fala_ms, "passa": len(trechos) > 0})
        print(f"{i}/{len(entrada['perguntas'])} {p['id']}", file=sys.stderr, flush=True)

    corpus.gravar(saida_p, {"formato": 1, "config": config, "deteccoes": linhas})
    return 0


if __name__ == "__main__":
    sys.exit(main())
