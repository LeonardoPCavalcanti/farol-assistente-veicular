# Entradas sem fala: o que o Whisper transcreve quando ninguem falou
# (docs/rodadas/planos/2026-11-05-entradas-sem-fala.md).
#
#   python ferramentas/asr-sem-fala.py <small|turbo> <entrada.json> <saida.json> <pasta do audio>
#
# Para cada pergunta do dev, o clipe tem o comprimento dela e o ruido no nivel
# que ele tinha naquela pergunta, mas sem a fala: o ruido do sorteio (pergunta,
# SNR, semente 1) de asr-vies.py, menos o sinal. A fala so serve de regua de
# comprimento e de potencia; ela nunca e transcrita. Condicoes: silencio digital
# (zeros), ruido rosa e cabine (DEMAND TCAR) no nivel do snr20 e do snr-5.
# A saida e regravada a cada pergunta e retoma de onde parou.

import importlib.util
import json
import os
import sys
import time

import numpy as np

aqui = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("asr_vies", os.path.join(aqui, "asr-vies.py"))
vies = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(vies)
corpus = vies.corpus

CONDICOES = ["silencio", "rosa_snr20", "rosa_snr-5", "cabine_snr20", "cabine_snr-5"]


def ruido_sem_fala(condicao, sinal, id_, taxa, cabine):
    if condicao == "silencio":
        return np.zeros_like(sinal)
    tipo, snr = condicao.split("_snr")
    snr = int(snr)
    semente = corpus.semente_de(id_, snr, 1)
    if tipo == "rosa":
        return corpus.somar_ruido(sinal, snr, np.random.default_rng(semente)) - sinal
    ruidoso, _ = vies.somar_cabine(sinal, snr, semente, taxa, cabine)
    return ruidoso - sinal


def main():
    if len(sys.argv) != 5 or sys.argv[1] not in ("small", "turbo"):
        print("uso: asr-sem-fala.py <small|turbo> <entrada.json> <saida.json> <pasta do audio>", file=sys.stderr)
        return 2
    braco, entrada_p, saida_p, pasta = sys.argv[1:]
    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)
    with open(os.path.join(pasta, "taxa.json"), encoding="utf-8") as f:
        taxa = json.load(f)["taxa_hz"]
    cabine = vies.carregar_cabine()
    turbo = braco == "turbo"
    config = {"braco": braco, "condicoes": CONDICOES, "semente": 1, "ruido_cabine": vies.CABINE_DESCRICAO,
              "audio_regua": os.path.basename(os.path.normpath(pasta)),
              "asr": {"provedor": "groq", "modelo": vies.GROQ_MODELO, "language": "pt", "temperature": 0} if turbo
              else corpus.CONFIG["whisper"], "prompt": None}

    if turbo:
        chave = os.environ.get("GROQ_API_KEY")
        if not chave:
            print("recusado: GROQ_API_KEY ausente", file=sys.stderr)
            return 1
        def ouvir(audio):
            r = vies.transcrever_groq(audio, None, chave)
            time.sleep(vies.PAUSA_GROQ_S)
            return r
    else:
        from faster_whisper import WhisperModel
        w = corpus.CONFIG["whisper"]
        modelo = WhisperModel(w["modelo"], device=w["device"], compute_type=w["compute_type"])
        def ouvir(audio):
            return vies.transcrever_local(modelo, audio, None)

    if os.path.exists(saida_p):
        with open(saida_p, encoding="utf-8") as f:
            estado = json.load(f)
        if estado.get("config") != config:
            print("recusado: o arquivo de saida foi gerado com outra configuracao", file=sys.stderr)
            return 1
    else:
        estado = {"formato": 1, "config": config, "transcricoes": []}
    feitos = {t["id"] for t in estado["transcricoes"]}

    total = len(entrada["perguntas"])
    for i, p in enumerate(entrada["perguntas"], 1):
        if p["id"] in feitos:
            continue
        sinal = np.load(os.path.join(pasta, f"{p['id']}.npy")).astype(float) / 32768
        linhas = []
        for cond in CONDICOES:
            ruido = ruido_sem_fala(cond, sinal, p["id"], taxa, cabine)
            linhas.append({"id": p["id"], "condicao": cond, "duracao_ms": round(1000 * len(sinal) / taxa),
                           **ouvir(corpus.para_16k(ruido, taxa))})
        estado["transcricoes"].extend(linhas)
        corpus.gravar(saida_p, estado)
        print(f"{i}/{total} {p['id']}: " + " | ".join(l["texto"][:30] for l in linhas), file=sys.stderr, flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
