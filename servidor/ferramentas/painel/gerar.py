"""Painéis simulados com luz acesa (docs/rodadas/planos/2026-11-06-painel-simulado.md).

uso: gerar.py <pasta de saida> [--semente N]

Escreve imagens/<condicao>-<id>.(png|jpg), catalogo.png (a folha numerada que
vai para o modelo de visao) e manifesto.json. Mesma semente, mesmas imagens:
por isso as imagens ficam fora do git.
"""
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from glifo import carregar

L, A = 960, 400
CONDICOES = ["noite", "dia", "desfoque", "pequena", "inclinada", "jpeg", "multipla"]
IDS = range(1, 36)
FUNDO_NOITE = (14, 14, 18)

# Onde uma luz pode acender: duas fileiras de 8, fora dos mostradores.
VAGAS = [(110 + 105 * i, 52) for i in range(8)] + [(110 + 105 * i, 350) for i in range(8)]


def fundo(rng):
    """Instrumento combinado apagado: moldura, dois mostradores e o display."""
    im = Image.new("RGB", (L, A), FUNDO_NOITE)
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([20, 20, L - 20, A - 20], radius=60, fill=(22, 22, 28))
    for cx in (230, L - 230):
        d.ellipse([cx - 120, 80, cx + 120, 320], outline=(46, 46, 54), width=6)
        for k in range(11):
            ang = np.deg2rad(225 - 27 * k)
            x0, y0 = cx + 100 * np.cos(ang), 200 - 100 * np.sin(ang)
            x1, y1 = cx + 112 * np.cos(ang), 200 - 112 * np.sin(ang)
            d.line([x0, y0, x1, y1], fill=(52, 52, 60), width=3)
    d.rounded_rectangle([400, 110, 560, 290], radius=12, fill=(28, 30, 38))
    # Ruido de sensor leve, para o fundo nao ser liso como um desenho.
    arr = np.asarray(im).astype(np.float64) + rng.normal(0, 2.0, (A, L, 3))
    return arr


def acender(arr, id_, altura, vaga, rng, brilho=True):
    rgb, mascara = carregar(id_)
    # Glifo largo (o 15, "EPC") cabe na vaga de 105 px: limita a largura a 90.
    escala = min(altura / rgb.shape[0], 90 / rgb.shape[1])
    tam = (max(1, round(rgb.shape[1] * escala)), max(1, round(altura)))
    g = np.asarray(Image.fromarray(rgb).resize(tam, Image.LANCZOS)).astype(np.float64)
    m = np.asarray(Image.fromarray((mascara * 255).astype(np.uint8)).resize(tam, Image.LANCZOS)) / 255.0
    cor = np.clip(g * 1.15, 0, 255)
    cx, cy = vaga
    x0, y0 = int(cx - tam[0] / 2), int(cy - tam[1] / 2)
    if brilho:
        # Halo da lampada: a mascara borrada, na cor do glifo, somada por cima.
        pad = 14
        halo_m = np.zeros((tam[1] + 2 * pad, tam[0] + 2 * pad))
        halo_m[pad:pad + tam[1], pad:pad + tam[0]] = m
        halo = np.asarray(Image.fromarray((halo_m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(6))) / 255.0
        media = (cor * m[..., None]).sum(axis=(0, 1)) / max(m.sum(), 1e-9)
        ys, xs = slice(y0 - pad, y0 - pad + halo.shape[0]), slice(x0 - pad, x0 - pad + halo.shape[1])
        arr[ys, xs] += halo[..., None] * media * 0.35
    reg = arr[y0:y0 + tam[1], x0:x0 + tam[0]]
    reg[:] = reg * (1 - m[..., None]) + cor * m[..., None]


def de_dia(arr, rng):
    """Luz do dia: preto levantado, menos contraste e uma faixa de reflexo."""
    arr = arr * 0.6 + np.array([90, 90, 96]) * 0.4 + 30
    x = np.arange(L)[None, :] + 0.6 * np.arange(A)[:, None]
    centro = rng.uniform(200, 900)
    arr += 70 * np.exp(-(((x - centro) / 110) ** 2))[..., None]
    return arr


def para_imagem(arr):
    return Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))


def painel(condicao, id_, semente):
    rng = np.random.default_rng([semente, CONDICOES.index(condicao), id_])
    arr = fundo(rng)
    vagas = rng.permutation(len(VAGAS))
    ids = [id_]
    if condicao == "multipla":
        outros = [i for i in IDS if i != id_]
        ids += [int(i) for i in rng.choice(outros, size=int(rng.integers(1, 3)), replace=False)]
    altura = 22 if condicao == "pequena" else float(rng.uniform(40, 56))
    for k, i in enumerate(ids):
        acender(arr, i, altura, VAGAS[vagas[k]], rng)
    if condicao in ("dia", "jpeg"):
        arr = de_dia(arr, rng)
    im = para_imagem(arr)
    if condicao == "desfoque":
        im = im.filter(ImageFilter.GaussianBlur(3))
    if condicao == "inclinada":
        ang = float(rng.uniform(6, 10) * rng.choice([-1, 1]))
        im = im.rotate(ang, resample=Image.BICUBIC, fillcolor=FUNDO_NOITE)
        # Perspectiva leve: um lado do quadro um pouco mais curto que o outro.
        d = float(rng.uniform(10, 25))
        im = im.transform((L, A), Image.QUAD, (0, d, 0, A - d, L, A, L, 0), resample=Image.BICUBIC, fillcolor=FUNDO_NOITE)
    return im, sorted(ids)


def catalogo():
    """Folha numerada dos 35 recortes, 7 x 5, para o modelo de visao comparar."""
    cel_l, cel_a = 150, 120
    folha = Image.new("RGB", (7 * cel_l, 5 * cel_a), (10, 10, 12))
    d = ImageDraw.Draw(folha)
    fonte = ImageFont.load_default(size=22)
    for k, i in enumerate(IDS):
        rgb, mascara = carregar(i)
        g = Image.fromarray((rgb * mascara[..., None]).astype(np.uint8))
        g.thumbnail((cel_l - 30, cel_a - 40))
        x, y = (k % 7) * cel_l, (k // 7) * cel_a
        folha.paste(g, (x + (cel_l - g.width) // 2, y + 32 + (cel_a - 40 - g.height) // 2))
        d.text((x + 8, y + 4), str(i), fill=(255, 255, 255), font=fonte)
        d.rectangle([x, y, x + cel_l - 1, y + cel_a - 1], outline=(60, 60, 70))
    return folha


def main():
    saida = Path(sys.argv[1])
    semente = int(sys.argv[sys.argv.index("--semente") + 1]) if "--semente" in sys.argv else 20261106
    (saida / "imagens").mkdir(parents=True, exist_ok=True)
    catalogo().save(saida / "catalogo.png")
    manifesto = []
    for condicao in CONDICOES:
        for id_ in IDS:
            im, ids = painel(condicao, id_, semente)
            nome = f"{condicao}-{id_:02d}." + ("jpg" if condicao == "jpeg" else "png")
            if condicao == "jpeg":
                buf = io.BytesIO()
                im.save(buf, "JPEG", quality=30)
                (saida / "imagens" / nome).write_bytes(buf.getvalue())
            else:
                im.save(saida / "imagens" / nome)
            manifesto.append({"arquivo": f"imagens/{nome}", "condicao": condicao, "ids": ids})
    (saida / "manifesto.json").write_text(json.dumps({"semente": semente, "imagens": manifesto}, indent=1), encoding="utf-8")
    print(f"{len(manifesto)} paineis em {saida}")


if __name__ == "__main__":
    main()
