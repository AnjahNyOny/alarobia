"""Piste B3 retenue (10/12/2026) : l'étiquette à fente de sac, « ar ». Marque, assemblage avec le mot, icône.

usage : python3 etiquette_c.py <police Archivo variable .ttf> <dossier de sortie>
"""
import os, sys
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
import etiquette as e
import etiquette_b as b
from etiquette import poly, rect_round, tx, box, F

OUT = e.OUT
W, H = b.W, b.H
PIMENT, TERRA, NOIR = "#FF4B12", "#B4401F", "#000000"

forme = poly([(28, 0), (84, 0), (W, 28), (W, H), (0, H), (0, 28)], 5)
fente = rect_round(38, 20, 36, 13, 6.5)
lettres, _ = b.lettres_ar(56, 114)
corps_evide = forme + fente + lettres          # lettres évidées (le fond traverse)
corps_plein = forme + fente                     # lettres posées à part


def svg(w, h, parts, titre, bg=None):
    fond = f'<rect width="{w:g}" height="{h:g}" fill="{bg}"/>' if bg else ""
    corps = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in parts)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" role="img" aria-label="{titre}">'
            f'<title>{titre}</title>{fond}{corps}</svg>\n')


def ecrire(nom, w, h, parts, titre="alarobia", bg=None):
    open(os.path.join(OUT, nom), "w").write(svg(w, h, parts, titre, bg))


M = 3  # marge autour de la marque
w, h = W + 2 * M, H + 2 * M
sh = lambda d: tx(d, M, M)
ecrire("marque-noir.svg", w, h, [(sh(corps_evide), NOIR)])
ecrire("marque-piment.svg", w, h, [(sh(corps_evide), PIMENT)])
ecrire("marque-terracotta.svg", w, h, [(sh(corps_evide), TERRA)])
ecrire("marque-blanc.svg", w, h, [(sh(corps_evide), "#FFFFFF")])
ecrire("marque-piment-lettres-noires.svg", w, h, [(sh(corps_plein), PIMENT), (sh(lettres), NOIR)])

# assemblage horizontal : la marque, puis « alarobia » ; le mot a la hauteur d'ascendante de 0,5 fois la marque
gl, _w, mt = e.word(e.FONT, "alarobia", e.LETTRES, size=200, tracking=-4)
mot = "".join(g["d"] for g in gl)
k = b.XH / mt["xheight"]          # même hauteur d'x que le « ar » de l'étiquette
mot = tx(mot, 0, 0, k)
x1, y1, x2, y2 = box(mot)
gap = 18
tot_w = W + gap + (x2 - x1) + 2 * M
mot_pos = tx(mot, M + W + gap - x1, M + 114)   # même ligne de base que le « ar »
ecrire("assemblage-noir.svg", tot_w, h, [(sh(corps_evide), NOIR), (mot_pos, NOIR)])
ecrire("assemblage-blanc.svg", tot_w, h, [(sh(corps_evide), "#FFFFFF"), (mot_pos, "#FFFFFF")])
ecrire("assemblage-piment.svg", tot_w, h, [(sh(corps_evide), PIMENT), (mot_pos, NOIR)])

# icône : carré arrondi plein, la marque évidée au centre (le fond de l'icône passe par la fente et les lettres)
S = 180
r = 40
fond = rect_round(0, 0, S, S, r)
k2 = 0.62 * S / H
marque = tx(corps_evide, 0, 0, k2)
x1, y1, x2, y2 = box(marque)
marque = tx(marque, (S - (x2 - x1)) / 2 - x1, (S - (y2 - y1)) / 2 - y1)
ecrire("icone-noir.svg", S, S, [(fond, NOIR), (marque, "#FFFFFF")], bg=None)
ecrire("icone-piment.svg", S, S, [(fond, PIMENT), (marque, NOIR)])
print("ok")
