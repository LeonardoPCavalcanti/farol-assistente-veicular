# Regressao logistica contra a confianca heuristica (plano de 28/10/2026, H6).
#
#   <python de .venv-asr> ferramentas/calibracao.py <entrada.json> <saida.json>
#
# Nao e para rodar direto: ferramentas/calibracao.mjs extrai as features do dev
# e chama este script. Tudo o que muda o resultado esta nas constantes abaixo,
# que sao as do plano, commitado antes de medir.
#
# Tres pontuacoes, todas avaliadas deixa-um-fora (o modelo da pergunta i nunca
# viu a pergunta i):
#   heuristica: a confianca do dominio, crua (nao e probabilidade);
#   platt: a heuristica passada por uma logistica de uma feature;
#   logistica: as cinco features, padronizadas dentro da dobra, L2 com C = 1.

import json
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score
from sklearn.preprocessing import StandardScaler

FEATURES = ["cobertura", "bm25", "cobertos", "trechos", "termos"]
C = 1.0
BOOTSTRAP = 10000
SEMENTE = 20261028


def matriz(linhas, colunas):
    x = np.array([[l[c] for c in colunas] for l in linhas], dtype=float)
    # trechos e termos sao contagens de cauda longa; log1p as aproxima da
    # escala das outras antes de padronizar.
    for j, c in enumerate(colunas):
        if c in ("trechos", "termos"):
            x[:, j] = np.log1p(x[:, j])
    return x


def ajustar(x, y):
    escala = StandardScaler().fit(x)
    modelo = LogisticRegression(C=C, max_iter=1000).fit(escala.transform(x), y)
    return lambda novo: modelo.predict_proba(escala.transform(novo))[:, 1]


def deixa_um_fora(x, y):
    p = np.zeros(len(y))
    for i in range(len(y)):
        treino = np.arange(len(y)) != i
        p[i] = ajustar(x[treino], y[treino])(x[i : i + 1])[0]
    return p


def custo(responde, y, w):
    # Responder errado custa w; recusar o que estava certo custa 1.
    return float(np.sum(w * (responde & (y == 0)) + (~responde & (y == 1))))


def metricas(p, y, responde, w, probabilidade=True):
    m = {"auc": float(roc_auc_score(y, p)), "custo": custo(responde, y, w),
         "responde": int(responde.sum())}
    if probabilidade:
        m["brier"] = float(brier_score_loss(y, p))
        m["log_loss"] = float(log_loss(y, np.clip(p, 1e-6, 1 - 1e-6)))
    else:
        # A heuristica crua nao e probabilidade: Brier dela mede escala, nao
        # calibracao. Vai como referencia, marcada.
        m["brier"] = float(brier_score_loss(y, np.clip(p, 0, 1)))
    return m


def bootstrap_diferenca(a, b, y):
    rng = np.random.default_rng(SEMENTE)
    n = len(y)
    difs = []
    while len(difs) < BOOTSTRAP:
        i = rng.integers(0, n, n)
        if len(set(y[i])) < 2:
            continue  # AUC sem as duas classes nao existe
        difs.append(roc_auc_score(y[i], a[i]) - roc_auc_score(y[i], b[i]))
    difs = np.sort(difs)
    return {"media": float(roc_auc_score(y, a) - roc_auc_score(y, b)),
            "baixo": float(difs[int(0.025 * BOOTSTRAP)]), "alto": float(difs[int(0.975 * BOOTSTRAP)])}


def main():
    entrada_p, saida_p = sys.argv[1], sys.argv[2]
    with open(entrada_p, encoding="utf-8") as f:
        entrada = json.load(f)
    w, limiar = entrada["w"], entrada["limiar"]
    corte = w / (w + 1)  # responder vale a pena quando P(acerto) > w / (w + 1)
    linhas = entrada["limpo"]
    y = np.array([l["y"] for l in linhas])
    heur = np.array([l["heuristica"] for l in linhas])
    x = matriz(linhas, FEATURES)

    p_log = deixa_um_fora(x, y)
    p_platt = deixa_um_fora(heur.reshape(-1, 1), y)
    res = {
        "features": FEATURES, "modelo": {"tipo": "logistica L2", "C": C, "padronizada": True, "log1p": ["trechos", "termos"]},
        "corte_probabilidade": corte, "limiar_heuristica": limiar,
        "limpo": {
            "heuristica": metricas(heur, y, heur >= limiar, w, probabilidade=False),
            "platt": metricas(p_platt, y, p_platt > corte, w),
            "logistica": metricas(p_log, y, p_log > corte, w),
        },
        "diferenca_auc": bootstrap_diferenca(p_log, heur, y),
    }

    print(f"n {len(y)}, positivos {int(y.sum())}, corte P > {corte:.3f}, limiar da heuristica {limiar}")
    for nome, m in res["limpo"].items():
        print(f"  {nome:11s} AUC {m['auc']:.3f}  Brier {m['brier']:.3f}  custo w={w} {m['custo']:.0f}  responde {m['responde']}")
    d = res["diferenca_auc"]
    print(f"  AUC logistica - heuristica {d['media']:+.3f} [{d['baixo']:+.3f}; {d['alto']:+.3f}]")
    limpo_ok = d["baixo"] <= 0 <= d["alto"]

    # Sob ASR: treinada no limpo inteiro, testada em cada SNR. A perda de AUC
    # e contra o AUC deixa-um-fora do limpo, que e o numero honesto do limpo.
    asr = entrada.get("asr") or {}
    res["asr"] = {}
    if asr:
        prever = ajustar(x, y)
        menos = 0
        avaliados = 0
        for nivel, ls in asr.items():
            ya = np.array([l["y"] for l in ls])
            if len(set(ya)) < 2:
                res["asr"][nivel] = {"positivos": int(ya.sum()), "n": len(ya)}
                print(f"  {nivel}: uma classe so ({int(ya.sum())} de {len(ya)}), AUC indefinida")
                continue
            auc_h = float(roc_auc_score(ya, [l["heuristica"] for l in ls]))
            auc_l = float(roc_auc_score(ya, prever(matriz(ls, FEATURES))))
            perda_h = res["limpo"]["heuristica"]["auc"] - auc_h
            perda_l = res["limpo"]["logistica"]["auc"] - auc_l
            avaliados += 1
            menos += perda_l < perda_h
            res["asr"][nivel] = {"auc_heuristica": auc_h, "auc_logistica": auc_l,
                                 "perda_heuristica": perda_h, "perda_logistica": perda_l,
                                 "positivos": int(ya.sum()), "n": len(ya)}
            print(f"  {nivel}: AUC heuristica {auc_h:.3f} (perde {perda_h:+.3f})  logistica {auc_l:.3f} (perde {perda_l:+.3f})")
        res["asr_logistica_perde_menos"] = {"niveis": menos, "avaliados": avaliados}
        asr_ok = menos >= 3
    else:
        asr_ok = None

    # H6: as duas metades, cada uma decidida pela regra do plano.
    res["h6"] = {
        "limpo_sem_diferenca": bool(limpo_ok),
        "asr_degrada_menos": asr_ok,
    }
    print(f"H6 limpo (IC da diferenca contem zero): {'sim' if limpo_ok else 'nao'}"
          + ("" if asr_ok is None else f"; ASR (logistica perde menos em >= 3 de 5): {'sim' if asr_ok else 'nao'}"))
    with open(saida_p, "w", encoding="utf-8") as f:
        json.dump(res, f, ensure_ascii=False, indent=1)
    return 0


if __name__ == "__main__":
    sys.exit(main())
