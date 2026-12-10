"""Variantes de la piste Parasol. Toutes les formes en tracés absolus (M L Q C Z), noir sur blanc."""
import math, re, sys
from glyphs import word

OUT = sys.argv[1]
ARCH = ("fonts/Archivo.ttf", {"wdth": 125, "wght": 800})
F = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>' + "".join(f'<path fill="#000" fill-rule="evenodd" d="{p}"/>' for p in body.split("|") if p) + '</svg>\n')


def tx(d, dx=0, dy=0, k=1.0):
    if "|" in d:
        return "|".join(tx(p, dx, dy, k) for p in d.split("|"))
    toks = re.findall(r"[MLQCZ]|-?\d+(?:\.\d+)?", d)
    out, is_x = "", True
    for t in toks:
        if t in "MLQCZ":
            out += t; is_x = True
        else:
            v = float(t) * k + (dx if is_x else dy)
            out += ("" if out[-1] in "MLQCZ" else " ") + F(v)
            is_x = not is_x
    return out


def bbox(d):
    v = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", d.replace("|", ""))]
    xs, ys = v[0::2], v[1::2]
    return min(xs), min(ys), max(xs), max(ys)


def rect(x1, y1, x2, y2):
    return f"M{F(x1)} {F(y1)}L{F(x2)} {F(y1)}L{F(x2)} {F(y2)}L{F(x1)} {F(y2)}Z"


def circle(cx, cy, r):
    k = 0.5523 * r
    return (f"M{F(cx-r)} {F(cy)}C{F(cx-r)} {F(cy-k)} {F(cx-k)} {F(cy-r)} {F(cx)} {F(cy-r)}"
            f"C{F(cx+k)} {F(cy-r)} {F(cx+r)} {F(cy-k)} {F(cx+r)} {F(cy)}"
            f"C{F(cx+r)} {F(cy+k)} {F(cx+k)} {F(cy+r)} {F(cx)} {F(cy+r)}"
            f"C{F(cx-k)} {F(cy+r)} {F(cx-r)} {F(cy+k)} {F(cx-r)} {F(cy)}Z")


# ---------- les formes du parasol ----------
def canopy(cx, base, r, ry, scallops=0, sag=0.0):
    """Toile vue de profil : dessus en demi-ellipse ; bord inférieur droit ou festonné (n arcs qui remontent)."""
    kx, ky = 0.5523 * r, 0.5523 * ry
    d = (f"M{F(cx-r)} {F(base)}C{F(cx-r)} {F(base-ky)} {F(cx-kx)} {F(base-ry)} {F(cx)} {F(base-ry)}"
         f"C{F(cx+kx)} {F(base-ry)} {F(cx+r)} {F(base-ky)} {F(cx+r)} {F(base)}")
    if scallops:
        step = 2 * r / scallops
        for i in range(scallops, 0, -1):
            x_end = cx - r + (i - 1) * step
            xm = x_end + step / 2
            d += f"Q{F(xm)} {F(base - sag * 2)} {F(x_end)} {F(base)}"
    return d + "Z"


def top_view(cx, cy, R, ribs=8, rib_w=0.0, hub=0.0, concave=0.10):
    """Parasol vu d'en haut : octogone aux côtés légèrement creusés ; baleines en fentes ; moyeu en trou."""
    pts = [(cx + R * math.sin(2 * math.pi * i / ribs), cy - R * math.cos(2 * math.pi * i / ribs)) for i in range(ribs)]
    d = f"M{F(pts[0][0])} {F(pts[0][1])}"
    for i in range(ribs):
        a, b = pts[i], pts[(i + 1) % ribs]
        mx, my = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        qx, qy = mx + (cx - mx) * concave * 2, my + (cy - my) * concave * 2
        d += f"Q{F(qx)} {F(qy)} {F(b[0])} {F(b[1])}"
    d += "Z"
    if rib_w:
        for i in range(ribs):
            ang = 2 * math.pi * i / ribs
            ux, uy = math.sin(ang), -math.cos(ang)       # direction de la baleine
            nx, ny = -uy, ux                              # normale
            r0, r1 = hub * 1.9, R * 0.80
            h = rib_w / 2
            c = [(cx + ux * r0 + nx * h, cy + uy * r0 + ny * h), (cx + ux * r1 + nx * h, cy + uy * r1 + ny * h),
                 (cx + ux * r1 - nx * h, cy + uy * r1 - ny * h), (cx + ux * r0 - nx * h, cy + uy * r0 - ny * h)]
            d += f"M{F(c[0][0])} {F(c[0][1])}" + "".join(f"L{F(x)} {F(y)}" for x, y in c[1:]) + "Z"
    if hub:
        d += circle(cx, cy, hub)
    return d


# ---------- logotype : Archivo large, avec des lettres remplacées ----------
SIZE, TRACK = 150, -4


def glyph_runs(text):
    gl, w, m = word(ARCH[0], text, ARCH[1], size=SIZE, tracking=TRACK)
    return gl, w, m


def wordmark(replace):
    """replace : {index: fonction(x, m, glyphe) -> (chemin, largeur)} ; les autres lettres viennent d'Archivo."""
    gl, _, m = glyph_runs("alarobia")
    x, parts = 0.0, []
    for i, g in enumerate(gl):
        if i in replace:
            d, adv = replace[i](x, m, g)
        else:
            d, adv = tx(g["d"], x - g["x"], 0), g["adv"]
        parts.append(d if d.endswith("|") else d + "|")
        x += adv + TRACK
    return "".join(parts), m


def i_with_canopy(scallops, sag, scale):
    def f(x, m, g):
        d = tx(g["d"], x - g["x"], 0)
        cs = sorted([c for c in re.split(r"(?=M)", d) if c.strip()], key=lambda c: bbox(c)[1])
        dot, stem = cs[0], "".join(cs[1:])
        sx1, sy1, sx2, sy2 = bbox(stem)
        dx1, dy1, dx2, dy2 = bbox(dot)
        cx, sw = (sx1 + sx2) / 2, sx2 - sx1
        r = sw * scale
        base = dy2 + 2
        c = canopy(cx, base, r, r * 0.62, scallops, sag * sw)
        mast_w = sw * 0.34
        mast = rect(cx - mast_w / 2, base - 1, cx + mast_w / 2, sy1 + 1)
        return c + mast + stem, g["adv"]
    return f


def o_top_view(x, m, g):
    d = tx(g["d"], x - g["x"], 0)
    x1, y1, x2, y2 = bbox(d)
    xh = m["xheight"]
    R = xh * 0.56
    cx, cy = (x1 + x2) / 2, -xh / 2
    return top_view(cx, cy, R, rib_w=xh * 0.055, hub=xh * 0.06), g["adv"]


def a_parasol(x, m, g):
    """« a » en un seul étage : la panse est un parasol vu d'en haut, le fût est son mât."""
    xh = m["xheight"]
    R = xh * 0.5
    stem_w = xh * 0.21
    cx, cy = x + R, -xh / 2
    bowl = top_view(cx, cy, R, ribs=8, rib_w=xh * 0.05, hub=xh * 0.055, concave=0.07)
    sx2 = cx + R + stem_w * 0.55
    stem = rect(sx2 - stem_w, -xh, sx2, 0)
    return bowl + "|" + stem + "|", sx2 - x


def frame_word(d, pad=10):
    x1, y1, x2, y2 = bbox(d)
    return tx(d, -x1 + pad, -y1 + pad), x2 - x1 + 2 * pad, y2 - y1 + 2 * pad


def fit_symbol(d, size=212, cy_bias=4):
    x1, y1, x2, y2 = bbox(d)
    k = size / max(x2 - x1, y2 - y1)
    d = tx(d, 0, 0, k)
    x1, y1, x2, y2 = bbox(d)
    return tx(d, 128 - (x1 + x2) / 2, 128 - (y1 + y2) / 2 + cy_bias)


def save(name, d, w, h, title):
    open(f"{OUT}/{name}.svg", "w").write(svg(w, h, d, title))


def lockup(name, sym, word_d, title, gap=44):
    """Symbole (hauteur 256) + logotype aligné sur la hauteur d'x au centre."""
    wx1, wy1, wx2, wy2 = bbox(word_d)
    k = 120 / (wy2 - wy1) if False else 1
    wd = tx(word_d, 256 + gap - wx1, 128 - (wy1 + wy2) / 2 + 6)
    x1, y1, x2, y2 = bbox(wd)
    save(name, sym + "|" + wd, x2 + 8, 256, title)


# P1 — le point du i, toile festonnée, plus grande
w1, m = wordmark({6: i_with_canopy(4, 0.16, 1.55)})
d, W, H = frame_word(w1); save("p1-wordmark", d, W, H, "Alarobia, parasol P1")
xh = m["xheight"]
sym1 = canopy(128, 112, 96, 60, 4, 12) + rect(119, 111, 137, 232)
sym1 = fit_symbol(sym1, 200)
save("p1-symbol", sym1, 256, 256, "Alarobia, parasol P1")
lockup("p1-lockup", sym1, w1, "Alarobia, parasol P1")

# P2 — le « a » à l'abri d'une toile festonnée
ga, _, ma = glyph_runs("a")
a = ga[0]["d"]
x1, y1, x2, y2 = bbox(a)
a = tx(a, -x1, -y1)
aw, ah = x2 - x1, y2 - y1
sym2 = canopy(aw / 2, -26, aw * 0.66, aw * 0.42, 4, 9) + a
sym2 = fit_symbol(sym2, 212)
save("p2-symbol", sym2, 256, 256, "Alarobia, parasol P2")
lockup("p2-lockup", sym2, w1, "Alarobia, parasol P2")

# P3 — vu d'en haut : le « o » est un parasol
w3, m = wordmark({4: o_top_view})
d, W, H = frame_word(w3); save("p3-wordmark", d, W, H, "Alarobia, parasol P3")
sym3 = top_view(128, 128, 112, rib_w=7, hub=9)
save("p3-symbol", sym3, 256, 256, "Alarobia, parasol P3")
lockup("p3-lockup", sym3, w3, "Alarobia, parasol P3")

# P4 — le « a » fait d'un parasol vu d'en haut et de son mât
w4, m = wordmark({0: a_parasol})
d, W, H = frame_word(w4); save("p4-wordmark", d, W, H, "Alarobia, parasol P4")
sym4 = fit_symbol(a_parasol(0, {"xheight": 200}, None)[0], 210)
save("p4-symbol", sym4, 256, 256, "Alarobia, parasol P4")
lockup("p4-lockup", sym4, w4, "Alarobia, parasol P4")
print("ok")
