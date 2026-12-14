"""Glifo de um recorte do manual: mascara e cor, sem o fundo quase preto.

Os 35 recortes tem o glifo colorido sobre fundo (35, 31, 32) e margem de
tamanho variado; a mascara e o que se afasta do fundo, aparada na caixa.
"""
from pathlib import Path

import numpy as np
from PIL import Image

RAIZ = Path(__file__).resolve().parents[2]
SIMBOLOS = RAIZ / "dados" / "simbolos"

# Distancia ao fundo, em 0..255 por canal somado, acima da qual o pixel e glifo.
# 60 separa o anti-aliasing da borda do fundo nos 35 recortes sem comer traco fino.
LIMIAR_DO_FUNDO = 60


def carregar(id_):
    """Devolve (rgb uint8 HxWx3, mascara float 0..1 HxW), aparados no glifo."""
    im = np.asarray(Image.open(SIMBOLOS / f"sim-{id_:02d}.png").convert("RGB")).astype(np.int16)
    borda = np.concatenate([im[0], im[-1], im[:, 0], im[:, -1]])
    fundo = np.median(borda, axis=0)
    dist = np.abs(im - fundo).sum(axis=2)
    mascara = np.clip((dist - LIMIAR_DO_FUNDO / 2) / LIMIAR_DO_FUNDO, 0, 1)
    ys, xs = np.nonzero(dist > LIMIAR_DO_FUNDO)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    return im[y0:y1, x0:x1].astype(np.uint8), mascara[y0:y1, x0:x1]


def cor_dominante(rgb, mascara):
    """Media RGB dos pixels de glifo, pesada pela mascara."""
    w = mascara[..., None]
    return (rgb.astype(np.float64) * w).sum(axis=(0, 1)) / max(w.sum(), 1e-9)
