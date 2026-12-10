"""Étiquette modernisée, premier tour (10/12/2026). Cinq variantes, lettres en tracés, noir sur blanc.

usage : python3 etiquette.py <police Archivo variable .ttf> <dossier de sortie>
Chaque variante sort en `-noir.svg` (formes évidées : le fond transparent traverse l'œillet et les lettres)
et, quand elle a un accent, en `-couleur.svg`.
"""
import math, os, sys
from glyphs import word
from lib import tx, bbox, F, circle

FONT = sys.argv[1]
OUT = sys.argv[2]
os.makedirs(OUT, exist_ok=True)
ACCENT = "#FF4B12"
LETTRES = {"wdth": 112, "wght": 800}


def poly(points, r):
    """Polygone aux coins arrondis par un petit arc (Q)."""
    n = len(points)
    d = ""
    for i in range(n):
        p0, p1, p2 = points[i - 1], points[i], points[(i + 1) % n]
        def toward(a, b, dist):
            dx, dy = b[0] - a[0], b[1] - a[1]
            l = math.hypot(dx, dy)
            k = min(dist, l / 2) / l
            return a[0] + dx * k, a[1] + dy * k
        a = toward(p1, p0, r)
        b = toward(p1, p2, r)
        d += ("M" if i == 0 else "L") + f"{F(a[0])} {F(a[1])}" + f"Q{F(p1[0])} {F(p1[1])} {F(b[0])} {F(b[1])}"
    return d + "Z"


def rect_round(x, y, w, h, r):
    return poly([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], r)


def mot(text, cap, axes=LETTRES, tracking=0):
    """Tracé d'un mot, ramené à `cap` de hauteur pour la capitale (ou la hauteur d'ascendante)."""
    gl, w, m = word(FONT, text, axes, size=200, tracking=tracking)
    d = "".join(g["d"] for g in gl)
    k = cap / m["cap"]
    return tx(d, 0, 0, k), w * k, m


def place(d, x, y_base):
    return tx(d, x, y_base)


def box(d):
    return bbox(d)


def centre_dans(d, cx, cy):
    x1, y1, x2, y2 = box(d)
    return tx(d, cx - (x1 + x2) / 2, cy - (y1 + y2) / 2)


def svg(w, h, paths, title, fill="#000"):
    corps = "".join(f'<path fill="{c}" fill-rule="evenodd" d="{d}"/>' for d, c in paths)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{corps}</svg>\n')


def ecrire(nom, w, h, paths, title):
    open(os.path.join(OUT, nom), "w").write(svg(w, h, paths, title))


variantes = {}

# ---------------------------------------------------------------- A. Coin coupé
def var_a():
    W, H, c = 200, 112, 40
    forme = poly([(c, 0), (W, 0), (W, H), (0, H), (0, c)], 5)
    oeil = circle(29, 29, 7.5)
    lettres, lw, m = mot("Ar", 56)
    lettres = centre_dans(lettres, 112, 66)
    return W, H, forme + oeil + lettres, None


# ---------------------------------------------------------------- B. Étiquette portrait, a + curseur
def var_b():
    W, H = 104, 150
    forme = poly([(26, 0), (78, 0), (W, 26), (W, H), (0, H), (0, 26)], 5)
    oeil = circle(52, 25, 8)
    a, aw, m = mot("a", 54)
    x1, y1, x2, y2 = box(a)
    gap, barre_w, barre_h = 8, 7, (y2 - y1) + 2
    total = (x2 - x1) + gap + barre_w
    ax = (W - total) / 2 - x1
    ay = 104
    a = tx(a, ax, ay - y2)
    bx = (W - total) / 2 + (x2 - x1) + gap
    curseur = (f"M{F(bx)} {F(ay-barre_h+4)}L{F(bx+barre_w)} {F(ay-barre_h+4)}L{F(bx+barre_w)} {F(ay+4)}L{F(bx)} {F(ay+4)}Z")
    return W, H, forme + oeil + a, curseur


# ---------------------------------------------------------------- C. Le mot entier dans l'étiquette
def var_c():
    lettres, lw, m = mot("alarobia", 52, tracking=-2)
    x1, y1, x2, y2 = box(lettres)
    ph = 26
    c = 34
    W = (x2 - x1) + 62 + ph
    H = 100
    forme = poly([(0, c), (c, 0), (W, 0), (W, H), (c, H), (0, H - c)], 5)
    # version à pointe à gauche, comme l'étiquette actuelle mais aux angles nets
    forme = poly([(40, 0), (W, 0), (W, H), (40, H), (0, 50)], 5)
    oeil = circle(32, 50, 7.5)
    lettres = centre_dans(lettres, 62 + (W - 62) / 2 - 2, 50)
    return W, H, forme + oeil + lettres, None


# ---------------------------------------------------------------- D. Trait fin, ficelle, penchée
def var_d():
    W, H, c = 200, 112, 40
    ep = 7
    ext = poly([(c, 0), (W, 0), (W, H), (0, H), (0, c)], 6)
    ix = ep
    inte = poly([(c + 3, ix), (W - ix, ix), (W - ix, H - ix), (ix, H - ix), (ix, c + 3)], 3)
    oeil_ext = circle(30, 30, 10.5)
    oeil_int = circle(30, 30, 5)
    lettres, lw, m = mot("Ar", 46)
    lettres = centre_dans(lettres, 116, 66)
    # ficelle : trait épais fermé à la main, d'un bord de l'œillet vers le haut à droite
    fic = ("M30 24C30 -8 58 -22 86 -14C112 -6 106 18 84 12C66 7 70 -8 84 -10"
           "L85 -7C74 -5 73 5 84 9C99 13 102 -2 84 -9C60 -17 33 -5 33 24Z")
    return W, H, ext + inte + oeil_ext + oeil_int + lettres, None


# ---------------------------------------------------------------- E. Bon à perforation
def var_e():
    W, H = 196, 108
    r, cy, rr = 14, H / 2, 12
    k = 0.5523 * r
    # contour d'un seul tenant : le demi-cercle de l'encoche creuse le bord gauche
    corps = (f"M{rr} 0L{W-rr} 0Q{W} 0 {W} {rr}L{W} {H-rr}Q{W} {H} {W-rr} {H}L{rr} {H}Q0 {H} 0 {H-rr}"
             f"L0 {F(cy+r)}C{F(k)} {F(cy+r)} {F(r)} {F(cy+k)} {F(r)} {F(cy)}"
             f"C{F(r)} {F(cy-k)} {F(k)} {F(cy-r)} 0 {F(cy-r)}L0 {rr}Q0 0 {rr} 0Z")
    encoche = ""
    perfo = ""
    for i in range(6):
        y = 10 + i * 16.4
        perfo += f"M54 {F(y)}L59 {F(y)}L59 {F(y+8)}L54 {F(y+8)}Z"
    lettres, lw, m = mot("Ar", 52)
    lettres = centre_dans(lettres, 126, 54)
    return W, H, corps + encoche + perfo + lettres, None


def fabriquer(nom, titre, fn):
    W, H, noir, accent = fn()
    marge = 4
    w, h = W + 2 * marge, H + 2 * marge
    if nom.startswith("d-"):
        pass
    noir = tx(noir, marge, marge)
    if accent:
        accent = tx(accent, marge, marge)
        ecrire(f"{nom}-noir.svg", w, h, [(noir + accent, "#000")], titre)
        ecrire(f"{nom}-couleur.svg", w, h, [(noir, "#000"), (accent, ACCENT)], titre)
    else:
        ecrire(f"{nom}-noir.svg", w, h, [(noir, "#000")], titre)
    return w, h


if __name__ == '__main__':
    # ficelle exclue de D : l'œillet suffit pour ce premier tour
    tour = [
        ("a-coin-coupe", "Étiquette à coin coupé", var_a),
        ("b-portrait-curseur", "Étiquette portrait, a et curseur", var_b),
        ("d-mot-entier", "Le mot dans l'étiquette", var_c),
        ("c-trait-fin", "Étiquette au trait", var_d),
        ("e-bon-perfore", "Bon perforé", var_e),
    ]
    for nom, titre, fn in tour:
        print(nom, fabriquer(nom, titre, fn))

    # mot seul, pour les lockups de la planche
    d, w, m = mot("alarobia", 100, tracking=-4)
    x1, y1, x2, y2 = box(d)
    d = tx(d, -x1 + 4, -y1 + 4)
    ecrire("mot-alarobia.svg", x2 - x1 + 8, y2 - y1 + 8, [(d, "#000")], "alarobia")
