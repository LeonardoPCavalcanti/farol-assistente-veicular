"""B1 do painel simulado: acha as luzes acesas e casa cada uma com os 35 recortes.

uso: molde.py <manifesto.json>        uma linha JSON por imagem no stdout
     molde.py --conferir              cada recorte limpo tem de se achar a si mesmo

Sem modelo e sem rede. Limiares fixados antes da medida (plano de 06/11),
sem varrer no conjunto: contraste 55 em 255 e area de 30 px.
"""
import json
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

from glifo import carregar

CONTRASTE = 55
AREA_MINIMA = 30
JANELA_DO_FUNDO = 51   # px; bem maior que uma lampada, menor que o reflexo
JUNTAR = 4             # px de dilatacao: o "ABS" e o circulo viram uma luz so
LADO = 32
ANGULOS = (-8, 0, 8)
IDS = range(1, 36)


def media_em_caixa(v, k):
    """Media movel k x k pela imagem integral (k impar)."""
    r = k // 2
    p = np.pad(v, r + 1, mode="edge").cumsum(0).cumsum(1)
    h, w = v.shape
    s = p[k:k + h, k:k + w] - p[:h, k:k + w] - p[k:k + h, :w] + p[:h, :w]
    return s / (k * k)


def dilatar(m, r):
    out = m.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            out |= np.roll(np.roll(m, dy, 0), dx, 1)
    return out


def rotular(m):
    """Componentes conexos (vizinhanca 4) por busca em largura."""
    rot = np.zeros(m.shape, np.int32)
    h, w = m.shape
    n = 0
    for y, x in zip(*np.nonzero(m)):
        if rot[y, x]:
            continue
        n += 1
        rot[y, x] = n
        fila = [(y, x)]
        while fila:
            cy, cx = fila.pop()
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not rot[ny, nx]:
                    rot[ny, nx] = n
                    fila.append((ny, nx))
    return rot, n


def descritor(mascara, rgb):
    """Forma em LADO x LADO, centrada e sem distorcer, e cromaticidade media."""
    h, w = mascara.shape
    escala = (LADO - 2) / max(h, w)
    tam = (max(1, round(w * escala)), max(1, round(h * escala)))
    m = np.asarray(Image.fromarray((mascara * 255).astype(np.uint8)).resize(tam, Image.BILINEAR)) / 255.0
    forma = np.zeros((LADO, LADO))
    y0, x0 = (LADO - tam[1]) // 2, (LADO - tam[0]) // 2
    forma[y0:y0 + tam[1], x0:x0 + tam[0]] = m
    peso = mascara[..., None]
    cor = (rgb.astype(np.float64) * peso).sum(axis=(0, 1)) / max(peso.sum(), 1e-9)
    croma = cor / max(cor.sum(), 1e-9)
    return forma, croma


def moldes():
    saida = []
    for i in IDS:
        rgb, mascara = carregar(i)
        for ang in ANGULOS:
            m = Image.fromarray((mascara * 255).astype(np.uint8)).rotate(ang, resample=Image.BILINEAR, expand=True)
            g = Image.fromarray(rgb).rotate(ang, resample=Image.BILINEAR, expand=True)
            m = np.asarray(m) / 255.0
            ys, xs = np.nonzero(m > 0.5)
            caixa = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
            saida.append((i, *descritor(m[caixa], np.asarray(g)[caixa])))
    return saida


def pontuar(forma, croma, molde):
    _, f, c = molde
    # Bray-Curtis: 1 com formas iguais, 0 sem sobreposicao nenhuma.
    sim_forma = 1 - np.abs(forma - f).sum() / max((forma + f).sum(), 1e-9)
    sim_cor = max(0.0, 1 - np.linalg.norm(croma - c) / 0.25)
    return 0.6 * sim_forma + 0.4 * sim_cor


def identificar(rgb, todos):
    v = rgb.max(axis=2).astype(np.float64)
    contraste = v - media_em_caixa(v, JANELA_DO_FUNDO)
    acesa = contraste > CONTRASTE
    rot, n = rotular(dilatar(acesa, JUNTAR))
    regioes = []
    for k in range(1, n + 1):
        dentro = (rot == k) & acesa
        if dentro.sum() < AREA_MINIMA:
            continue
        ys, xs = np.nonzero(dentro)
        caixa = (slice(ys.min(), ys.max() + 1), slice(xs.min(), xs.max() + 1))
        suave = np.clip((contraste[caixa] - CONTRASTE / 2) / CONTRASTE, 0, 1) * (rot[caixa] == k)
        forma, croma = descritor(suave, rgb[caixa])
        notas = {}
        for molde in todos:
            p = pontuar(forma, croma, molde)
            notas[molde[0]] = max(notas.get(molde[0], 0), p)
        melhor = max(notas, key=notas.get)
        regioes.append({"id": melhor, "pontuacao": round(notas[melhor], 4),
                        "caixa": [int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())]})
    return sorted(regioes, key=lambda r: -r["pontuacao"])


# 26 (setas de direcao) e 27 (frenagem de emergencia) tem o mesmo glifo: duas
# setas verdes separadas por mais que a dilatacao junta. O detector as le como
# duas luzes; a imagem nao distingue as duas mesmo juntas (adendo do plano).
FALHAS_CONHECIDAS = {26, 27}


def conferir(todos):
    """Cada recorte limpo, posto num fundo escuro, tem de voltar com o proprio id."""
    erros = []
    for i in IDS:
        rgb, mascara = carregar(i)
        # Na altura de uma lampada do painel (48 px), nao no tamanho do recorte.
        tam = (max(1, round(rgb.shape[1] * 48 / rgb.shape[0])), 48)
        rgb = np.asarray(Image.fromarray(rgb).resize(tam, Image.LANCZOS))
        mascara = np.asarray(Image.fromarray((mascara * 255).astype(np.uint8)).resize(tam, Image.LANCZOS)) / 255.0
        tela = np.full((rgb.shape[0] + 40, rgb.shape[1] + 40, 3), 14, np.uint8)
        tela[20:-20, 20:-20] = (rgb * mascara[..., None] + 14 * (1 - mascara[..., None])).astype(np.uint8)
        r = identificar(tela, todos)
        if not r or r[0]["id"] != i:
            erros.append((i, r[0]["id"] if r else None))
    print(f"conferencia do molde: {35 - len(erros)}/35 recortes se acham", "; erros:" if erros else "", erros or "")
    return {i for i, _ in erros} <= FALHAS_CONHECIDAS


def main():
    todos = moldes()
    if sys.argv[1] == "--conferir":
        sys.exit(0 if conferir(todos) else 1)
    manifesto = Path(sys.argv[1])
    for item in json.loads(manifesto.read_text(encoding="utf-8"))["imagens"]:
        rgb = np.asarray(Image.open(manifesto.parent / item["arquivo"]).convert("RGB"))
        t0 = time.perf_counter()
        regioes = identificar(rgb, todos)
        ms = (time.perf_counter() - t0) * 1000
        print(json.dumps({"arquivo": item["arquivo"], "ids": sorted({r["id"] for r in regioes}),
                          "regioes": regioes, "ms": round(ms, 1)}), flush=True)


if __name__ == "__main__":
    main()
