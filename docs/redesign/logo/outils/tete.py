"""Piste Parasol, deuxième tour : le parasol est la tête du « a », et « Ar » revient dans le logo."""
from lib import *

XH = 526.0            # hauteur d'x d'Archivo large grasse, pour 1000 unités
SW = 185.0            # fût vertical
HS = 118.0            # épaisseur horizontale (plus fine, comme dans Archivo)


def ellipse(cx, cy, rx, ry):
    kx, ky = 0.5523 * rx, 0.5523 * ry
    return (f"M{F(cx-rx)} {F(cy)}C{F(cx-rx)} {F(cy-ky)} {F(cx-kx)} {F(cy-ry)} {F(cx)} {F(cy-ry)}"
            f"C{F(cx+kx)} {F(cy-ry)} {F(cx+rx)} {F(cy-ky)} {F(cx+rx)} {F(cy)}"
            f"C{F(cx+rx)} {F(cy+ky)} {F(cx+kx)} {F(cy+ry)} {F(cx)} {F(cy+ry)}"
            f"C{F(cx-kx)} {F(cy+ry)} {F(cx-rx)} {F(cy+ky)} {F(cx-rx)} {F(cy)}Z")


def a_head(x0=0.0, centred_on="letter", scallops=3, W=None, overshoot=10):
    """« a » à deux étages : la tête est une toile de parasol, le fût est le mât. Ligne de base y=0."""
    W = W or XH * 1.18
    over = XH * 0.07          # débord de la toile de chaque côté : la lettre commence au bord de la toile
    x0 = x0 + over
    sw = SW * 0.92
    ry = XH * 0.33
    top = -XH - overshoot
    base = top + ry
    sx2 = x0 + W
    sx1 = sx2 - sw
    cx, r = x0 + W / 2, W / 2 + XH * 0.07
    toile = canopy(cx, base, r, ry, scallops, XH * 0.045)
    mat = rect(sx1, base - 2, sx2, 0)
    btop = base + XH * 0.075
    bry = (-btop + overshoot) / 2
    bcy = btop + bry
    brx = (W - sw * 0.35) / 2
    bcx = x0 + brx
    panse = ellipse(bcx, bcy, brx, bry) + ellipse(bcx + sw * 0.10, bcy, brx - sw * 0.80, bry - 82)
    return toile + "|" + mat + "|" + panse + "|", (cx + r) - (x0 - over), 0.0


def A_parasol(x0=0.0):
    """« A » capitale vu comme un étal : la toile en haut, deux pieds, le comptoir en barre."""
    C = 686.0
    W = 880.0
    ry = C * 0.30
    r = W * 0.50
    cx = x0 + W / 2
    top = -C - 10
    base = top + ry
    toile = canopy(cx, base, r, ry, 4, XH * 0.05)
    lw = 165.0
    gap = 46.0
    tl, tr = cx - W * 0.12, cx + W * 0.12
    left = f"M{F(tl - lw)} {F(base + gap)}L{F(tl)} {F(base + gap)}L{F(x0 + lw + 40)} {F(0)}L{F(x0 + 40)} {F(0)}Z"
    right = f"M{F(tr)} {F(base + gap)}L{F(tr + lw)} {F(base + gap)}L{F(x0 + W - 40)} {F(0)}L{F(x0 + W - lw - 40)} {F(0)}Z"
    bar_y = -C * 0.27
    bar = rect(x0 + 70, bar_y - 100, x0 + W - 70, bar_y)
    return toile + "|" + left + "|" + right + "|" + bar + "|", W


def glyph(ch, x0, font=ARCH, size=1000):
    gl, w, m = word(font[0], ch, font[1], size=size)
    return tx(gl[0]["d"], x0 - gl[0]["x"], 0) + "|", gl[0]["adv"]


def setline(items, track=-30):
    """items : liste de chaînes ; un caractère = glyphe Archivo, ou une fonction(x) -> (chemin, avance)."""
    x, out = 0.0, ""
    for it in items:
        d, adv = (glyph(it, x) if isinstance(it, str) else it(x)[:2])
        out += d
        x += adv + track
    return out


def head_fn(**kw):
    return lambda x: a_head(x, **kw)


W_HEAD = [head_fn(), "l", head_fn(), "r", "o", "b", "i", head_fn()]
W_FIRST = [head_fn(), "l", "a", "r", "o", "b", "i", "a"]

# T1 — tête du « a », toile centrée sur la lettre
sym = fit_symbol(a_head()[0], 214)
save("t1-symbol", sym, 256, 256, "Alarobia T1")
d, W, H = frame_word(tx(setline(W_HEAD), 0, 0, 0.16)); save("t1-wordmark", d, W, H, "Alarobia T1")
lockup("t1-lockup", sym, tx(setline(W_HEAD), 0, 0, 0.16), "Alarobia T1")

ar = setline(["A", "r"], track=-20)

# T4 — « Ar » en réserve dans la toile (l'ancienne étiquette devient un parasol)
arw = ar.replace("|", "")
x1, y1, x2, y2 = bbox(arw)
cx = (x1 + x2) / 2
h = y2 - y1
ry = h * 1.50
r = max((x2 - x1) * 0.74, ry / 0.86)
base = y2 + h * 0.30
t4 = canopy(cx, base, r, ry, 5, 30) + arw
sym = fit_symbol(t4, 220, cy_bias=2)
save("t4-symbol", sym, 256, 256, "Alarobia T4")
lockup("t4-lockup", sym, tx(setline(list("alarobia")), 0, 0, 0.16), "Alarobia T4")
lockup("t4-lockup-tetes", sym, tx(setline(W_HEAD), 0, 0, 0.16), "Alarobia T4 avec T1")

# T5 — « A » capitale à tête de parasol, et son « r »
t5 = setline([lambda x: A_parasol(x), "r"], track=-10)
sym = fit_symbol(t5, 214)
save("t5-symbol", sym, 256, 256, "Alarobia T5")
lockup("t5-lockup", sym, tx(setline(list("alarobia")), 0, 0, 0.16), "Alarobia T5")
print("ok")
