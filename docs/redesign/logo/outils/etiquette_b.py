"""Étiquette portrait (piste B), deuxième tour (10/12/2026) : « ar » à la place de « al », l'étiquette qui se lit aussi comme un panier.

usage : python3 etiquette_b.py <police Archivo variable .ttf> <dossier de sortie>
"""
import os, sys
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
import etiquette as e
from etiquette import poly, circle, rect_round, tx, box, centre_dans, F, ACCENT, LETTRES

OUT = e.OUT
W, H = 112, 156


def mot_x(text, xh, tracking=0):
    """Mot en minuscules, ramené à `xh` de hauteur d'x."""
    gl, w, m = e.word(e.FONT, text, LETTRES, size=200, tracking=tracking)
    d = "".join(g["d"] for g in gl)
    k = xh / m["xheight"]
    return tx(d, 0, 0, k)


def rect(x1, y1, x2, y2):
    return f"M{F(x1)} {F(y1)}L{F(x2)} {F(y1)}L{F(x2)} {F(y2)}L{F(x1)} {F(y2)}Z"


def arche(cx, y_pied, ro, ri, y_haut_droit):
    """Anse : anneau en demi-cercle posé sur le bord y_pied, montants droits entre y_haut_droit et y_pied."""
    ko, ki = 0.5523 * ro, 0.5523 * ri
    ye = y_haut_droit
    return (f"M{F(cx-ro)} {F(y_pied)}L{F(cx-ro)} {F(ye)}C{F(cx-ro)} {F(ye-ko)} {F(cx-ko)} {F(ye-ro)} {F(cx)} {F(ye-ro)}"
            f"C{F(cx+ko)} {F(ye-ro)} {F(cx+ro)} {F(ye-ko)} {F(cx+ro)} {F(ye)}L{F(cx+ro)} {F(y_pied)}"
            f"L{F(cx+ri)} {F(y_pied)}L{F(cx+ri)} {F(ye)}C{F(cx+ri)} {F(ye-ki)} {F(cx+ki)} {F(ye-ri)} {F(cx)} {F(ye-ri)}"
            f"C{F(cx-ki)} {F(ye-ri)} {F(cx-ri)} {F(ye-ki)} {F(cx-ri)} {F(ye)}L{F(cx-ri)} {F(y_pied)}Z")


XH = 37


def lettres_ar(cx, base, avec_curseur=False, xh=None):
    d = mot_x("ar", xh or XH, tracking=-1)
    x1, y1, x2, y2 = box(d)
    if not avec_curseur:
        return tx(d, cx - (x1 + x2) / 2, base - y2), ""
    gap, bw, bh = 5, 15, 7
    total = (x2 - x1) + gap + bw
    x0 = cx - total / 2
    d = tx(d, x0 - x1, base - y2)
    cur = rect(x0 + (x2 - x1) + gap, base - bh, x0 + (x2 - x1) + gap + bw, base)
    return d, cur


# 1. ar, œillet rond
def v1():
    forme = poly([(28, 0), (84, 0), (W, 28), (W, H), (0, H), (0, 28)], 5)
    d, _ = lettres_ar(56, 114)
    return [(forme + circle(56, 27, 8) + d, "#000")], ""


# 2. ar_ : un curseur de saisie posé sur la ligne de base, en accent
def v2():
    forme = poly([(28, 0), (84, 0), (W, 28), (W, H), (0, H), (0, 28)], 5)
    d, cur = lettres_ar(56, 114, True, 34)
    return [(forme + circle(56, 27, 8) + d, "#000")], cur


# 3. fente de sac à la place de l'œillet
def v3():
    forme = poly([(28, 0), (84, 0), (W, 28), (W, H), (0, H), (0, 28)], 5)
    fente = rect_round(38, 20, 36, 13, 6.5)
    d, _ = lettres_ar(56, 114)
    return [(forme + fente + d, "#000")], ""


# 4. anse de panier au-dessus de l'étiquette
def v4():
    top = 34
    forme = poly([(26, top), (86, top), (W, top + 24), (W, H + 8), (0, H + 8), (0, top + 24)], 5)
    d, _ = lettres_ar(56, 124)
    anse = arche(56, top + 0.5, 25, 14.5, 25)
    return [(forme + d, "#000"), (anse, "#000")], ""


# 5. panier : le corps s'évase vers le haut, l'anse est plus large
def v5():
    top = 38
    forme = poly([(0, top), (W, top), (W - 12, H + 8), (12, H + 8)], 7)
    d, _ = lettres_ar(56, 122, xh=34)
    anse = arche(56, top + 0.5, 30, 19, 30)
    return [(forme + d, "#000"), (anse, "#000")], ""


def ecrire(nom, paths, accent, marge=4):
    # hauteur et largeur réelles
    xs, ys = [], []
    for d, _ in paths:
        x1, y1, x2, y2 = box(d)
        xs += [x1, x2]; ys += [y1, y2]
    x0, y0 = min(xs) - marge, min(ys) - marge
    w, h = max(xs) - x0 + marge, max(ys) - y0 + marge
    def svg(corps):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="ar">'
                f'<title>ar</title>{corps}</svg>\n')
    def p(d, c):
        return f'<path fill="{c}" fill-rule="evenodd" d="{tx(d, -x0, -y0)}"/>'
    noir = "".join(p(d, "#000") for d, _ in paths)
    if accent:
        evide = "".join(p(d + (accent if i == 0 else ""), "#000") for i, (d, _) in enumerate(paths))
        open(os.path.join(OUT, f"{nom}-noir.svg"), "w").write(svg(evide))
        open(os.path.join(OUT, f"{nom}-couleur.svg"), "w").write(svg(noir + p(accent, ACCENT)))
    else:
        open(os.path.join(OUT, f"{nom}-noir.svg"), "w").write(svg(noir))


if __name__ == '__main__':
    for nom, fn in [("b1-ar", v1), ("b2-ar-curseur", v2), ("b3-ar-fente", v3), ("b4-ar-anse", v4), ("b5-ar-panier", v5)]:
        paths, accent = fn()
        ecrire(nom, paths, accent)
        print(nom)
