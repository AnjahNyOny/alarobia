"""D'après le croquis du propriétaire (09/12/2026) : toile de parasol à bord festonné en pointes,
plis en zigzag dans la toile, « ar » en minuscules grasses juste dessous."""
import math
from lib import *

ARCH_N = ("fonts/Archivo.ttf", {"wdth": 112, "wght": 800})
CX, RX, TOP, BASE = 128.0, 122.0, 14.0, 104.0
RY = BASE - TOP
N_SC = 4
TIPS = [CX - RX + i * 2 * RX / N_SC for i in range(N_SC + 1)]
SAG = 15.0       # creux réel de chaque feston


def dome_y(x):
    u = max(-1.0, min(1.0, (x - CX) / RX))
    return BASE - RY * math.sqrt(1 - u * u)


def rim_y(x):
    for i in range(N_SC):
        a, b = TIPS[i], TIPS[i + 1]
        if a <= x <= b:
            t = (x - a) / (b - a)
            return BASE - SAG * 4 * t * (1 - t)
    return BASE


def toile():
    kx, ky = 0.5523 * RX, 0.5523 * RY
    d = (f"M{F(CX-RX)} {F(BASE)}C{F(CX-RX)} {F(BASE-ky)} {F(CX-kx)} {F(TOP)} {F(CX)} {F(TOP)}"
         f"C{F(CX+kx)} {F(TOP)} {F(CX+RX)} {F(BASE-ky)} {F(CX+RX)} {F(BASE)}")
    for i in range(N_SC, 0, -1):
        a, b = TIPS[i], TIPS[i - 1]
        d += f"Q{F((a + b) / 2)} {F(BASE - SAG * 2)} {F(b)} {F(BASE)}"
    return d + "Z"


def zigzag_pts(peaks=4, x1=30.0, x2=222.0, m_top=13.0, m_bot=13.0):
    n = peaks * 2
    pts = []
    for i in range(n + 1):
        x = x1 + (x2 - x1) * i / n
        y = dome_y(x) + m_top if i % 2 else rim_y(x) - m_bot
        pts.append((x, y))
    return pts


def poly_stroke(pts, w):
    """Trait de largeur w le long d'une ligne, en polygone plein (onglets bornés)."""
    def norm(a, b):
        dx, dy = b[0] - a[0], b[1] - a[1]
        l = math.hypot(dx, dy)
        return -dy / l, dx / l
    left, right, h = [], [], w / 2
    for i, p in enumerate(pts):
        if i == 0:
            nx, ny = norm(pts[0], pts[1])
        elif i == len(pts) - 1:
            nx, ny = norm(pts[-2], pts[-1])
        else:
            n1, n2 = norm(pts[i - 1], p), norm(p, pts[i + 1])
            mx, my = n1[0] + n2[0], n1[1] + n2[1]
            ml = math.hypot(mx, my) or 1
            mx, my = mx / ml, my / ml
            k = 1 / max(0.45, mx * n1[0] + my * n1[1])
            nx, ny = mx * k, my * k
        left.append((p[0] + nx * h, p[1] + ny * h))
        right.append((p[0] - nx * h, p[1] - ny * h))
    ring = left + right[::-1]
    return f"M{F(ring[0][0])} {F(ring[0][1])}" + "".join(f"L{F(x)} {F(y)}" for x, y in ring[1:]) + "Z"


def rib_pts(x_tip, n=18):
    """Baleine de profil : du sommet vers la pointe du feston, légèrement bombée vers l'extérieur."""
    x0, y0 = CX + (x_tip - CX) * 0.10, TOP + 15        # près du sommet, sans s'y rejoindre
    x1, y1 = x_tip, BASE - 8
    mx, my = (x0 + x1) / 2, (y0 + y1) / 2
    bulge = (x_tip - CX) * 0.30                         # vers l'extérieur ; nul pour la baleine du milieu
    cx_, cy_ = mx + bulge, my - abs(bulge) * 0.6
    pts = []
    for i in range(n + 1):
        t = i / n
        pts.append(((1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx_ + t * t * x1,
                    (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy_ + t * t * y1))
    return pts


def ar(width=150.0, xtop=122.0):
    gl, w, m = word(ARCH_N[0], "ar", ARCH_N[1], size=100, tracking=-3)
    d = "".join(g["d"] for g in gl)
    x1, y1, x2, y2 = bbox(d)
    k = width / (x2 - x1)
    d = tx(d, 0, 0, k)
    x1, y1, x2, y2 = bbox(d)
    return tx(d, CX - (x1 + x2) / 2, xtop - y1)


LETTERS = ar()
_, _, _, LB = bbox(LETTERS)


def doc(elements, title, w=256, h=256, dy=None):
    top, bottom = TOP, LB
    dy = (256 - (bottom - top)) / 2 - top if dy is None else dy
    body = "".join(elements)
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title><g transform="translate(0 {dy:.2f})">{body}</g></svg>\n'), dy


def fillp(d, rule="evenodd"):
    return f'<path fill="#000" fill-rule="{rule}" d="{d}"/>'


def strokep(d, w):
    return f'<path fill="none" stroke="#000" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round" d="{d}"/>'


variants = {}
# V1 — fidèle : toile pleine, plis en zigzag évidés
variants["v1"] = [fillp(toile() + poly_stroke(zigzag_pts(), 6.5)), fillp(LETTERS)]
# V2 — au trait, comme le croquis
z = zigzag_pts()
zig = f"M{F(z[0][0])} {F(z[0][1])}" + "".join(f"L{F(x)} {F(y)}" for x, y in z[1:])
variants["v2"] = [strokep(toile(), 8), strokep(zig, 7), fillp(LETTERS)]
# V3 — baleines : toile pleine, trois baleines évidées au lieu du zigzag (plus calme, tient en petit)
ribs = "".join(poly_stroke(rib_pts(x), 7) for x in TIPS[1:-1])
variants["v3"] = [fillp(toile() + ribs), fillp(LETTERS)]

gl, w, m = word(ARCH[0], "alarobia", ARCH[1], size=150, tracking=-4)
WD = "".join(g["d"] for g in gl)
wx1, wy1, wx2, wy2 = bbox(WD)

for name, els in variants.items():
    s, dy = doc(els, f"Alarobia {name.upper()}")
    open(f"{OUT}/{name}-symbol.svg", "w").write(s)
    # logotype aligné sur la ligne de base de « ar »
    base_y = LB + dy
    wd = tx(WD, 256 + 34 - wx1, base_y)
    total = 256 + 34 + (wx2 - wx1) + 8
    inner = "".join(els)
    open(f"{OUT}/{name}-lockup.svg", "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {total:.0f} 256" role="img" aria-label="Alarobia {name.upper()}">'
        f'<title>Alarobia {name.upper()}</title><g transform="translate(0 {dy:.2f})">{inner}</g>{fillp(wd)}</svg>\n')
print("ok")
