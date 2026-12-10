import math, re, sys
from glyphs import word

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
BRIC = ("fonts/BricolageGrotesque.ttf", {"opsz": 96, "wdth": 100, "wght": 800})
ARCH = ("fonts/Archivo.ttf", {"wdth": 125, "wght": 800})
INST = ("fonts/InstrumentSans.ttf", {"wdth": 100, "wght": 700})


def svg(w, h, body, title):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:.0f} {h:.0f}" role="img" aria-label="{title}">'
            f'<title>{title}</title>{body}</svg>\n')


def nums(d):
    v = [float(x) for x in re.findall(r"-?\d+(?:\.\d+)?", d)]
    return v[0::2], v[1::2]


def bbox(d):
    xs, ys = nums(d)
    return min(xs), min(ys), max(xs), max(ys)


def contours(d):
    return [c for c in re.split(r"(?=M)", d) if c.strip()]


def shift(d, dx, dy, k=1.0):
    """Met à l'échelle k puis décale un chemin aux commandes absolues M L Q C Z."""
    out, toks = [], re.findall(r"[MLQCZ]|-?\d+(?:\.\d+)?", d)
    i = 0
    is_x = True
    for t in toks:
        if t in "MLQCZ":
            out.append(t); is_x = True
        else:
            v = float(t) * k + (dx if is_x else dy)
            out.append(f"{v:.2f}".rstrip("0").rstrip("."))
            is_x = not is_x
    s = ""
    for t in out:
        s += t if t in "MLQCZ" else (" " + t if s and s[-1] not in "MLQCZ" else t)
    return s


def wordmark(font, text, size, tracking, x0, baseline):
    gl, w, m = word(font[0], text, font[1], size=size, tracking=tracking)
    return [dict(g, d=shift(g["d"], x0, baseline)) for g in gl], w, m


# ---------- A. Pousse-pousse : l'arche de la capote, un « a » peint dedans ----------
def arch_path(x0, y0, w, h):
    r = w / 2
    return f"M{x0} {y0+h}V{y0+r}A{r} {r} 0 0 1 {x0+w} {y0+r}V{y0+h}Z"


def a_symbol():
    arch = arch_path(36, 16, 184, 228)
    gl, w, m = word(BRIC[0], "a", BRIC[1], size=10)
    k = 120 / m["xheight"]
    g = gl[0]
    x1, y1, x2, y2 = bbox(g["d"])
    gw = (x2 - x1) * k
    d = shift(g["d"], 128 - gw / 2 - x1 * k, 214, k)
    return arch, d


def build_a():
    arch, a = a_symbol()
    open(f"{OUT}/a-symbol.svg", "w").write(svg(256, 256, f'<path fill="#000" fill-rule="evenodd" d="{arch}{a}"/>', "Alarobia, piste A"))
    gl, w, m = wordmark(BRIC, "alarobia", 190, -3, 0, 0)
    x0 = 256 + 40
    body = f'<path fill="#000" fill-rule="evenodd" d="{arch}{a}"/>'
    body += "".join(f'<path fill="#000" d="{shift(g["d"], x0, 244)}"/>' for g in gl)
    open(f"{OUT}/a-lockup.svg", "w").write(svg(x0 + w + 4, 256, body, "Alarobia, piste A"))


# ---------- B. Parasol : le point du i est un parasol ----------
def parasol_i(font, size, x0, baseline, tracking):
    gl, w, m = word(font[0], "alarobia", font[1], size=size, tracking=tracking)
    parts = []
    for g in gl:
        d = shift(g["d"], x0, baseline)
        if g["char"] == "i":
            cs = contours(d)
            cs.sort(key=lambda c: bbox(c)[1])
            dot, stem = cs[0], "".join(cs[1:])
            sx1, sy1, sx2, sy2 = bbox(stem)
            dx1, dy1, dx2, dy2 = bbox(dot)
            cx = (sx1 + sx2) / 2
            r = (sx2 - sx1) * 1.45
            base = dy2  # le bas du parasol reste où était le bas du point
            ry = r * 0.7
            kx, ky = 0.5523 * r, 0.5523 * ry
            dome = (f"M{cx-r:.2f} {base:.2f}C{cx-r:.2f} {base-ky:.2f} {cx-kx:.2f} {base-ry:.2f} {cx:.2f} {base-ry:.2f}"
                    f"C{cx+kx:.2f} {base-ry:.2f} {cx+r:.2f} {base-ky:.2f} {cx+r:.2f} {base:.2f}Z")
            # le mât : le fût du i prolongé jusqu'au parasol, avec un vide fin
            gap = (sy1 - base) * 0.42
            mast = f"M{sx1:.2f} {base+gap:.2f}L{sx2:.2f} {base+gap:.2f}L{sx2:.2f} {sy1+2:.2f}L{sx1:.2f} {sy1+2:.2f}Z"
            parts.append(dome + mast + stem)
        else:
            parts.append(d)
    return parts, w, m


def build_b():
    parts, w, m = parasol_i(ARCH, 150, 0, 0, -4)
    # cadrage : on mesure tout le mot
    xs, ys = [], []
    for p in parts:
        b = bbox(p); xs += [b[0], b[2]]; ys += [b[1], b[3]]
    pad = 8
    body = "".join(f'<path fill="#000" d="{shift(p, -min(xs)+pad, -min(ys)+pad)}"/>' for p in parts)
    W, H = max(xs) - min(xs) + 2 * pad, max(ys) - min(ys) + 2 * pad
    open(f"{OUT}/b-lockup.svg", "w").write(svg(W, H, body, "Alarobia, piste B"))
    # symbole : un « a » à l'abri d'un parasol (l'objet qu'on vient faire faire)
    gl, w, m = word(ARCH[0], "a", ARCH[1], size=10)
    g = gl[0]
    ax1, ay1, ax2, ay2 = bbox(g["d"])
    k = 150 / (ax2 - ax1)                    # le « a » fait 150 de large
    a = shift(g["d"], -ax1 * k, -ay1 * k, k)  # coin haut gauche en 0,0
    ah = (ay2 - ay1) * k
    r = 100                                   # parasol un peu plus large que le « a »
    ry = 66                                   # toile plate, pas un bol
    gap = 18
    total_h = ry + gap + ah
    top = 128 - total_h / 2 + 4               # centrage optique : un peu plus bas que le centre géométrique
    cx = 128
    base = top + ry
    kx, ky = 0.5523 * r, 0.5523 * ry
    dome = (f"M{cx-r:.2f} {base:.2f}C{cx-r:.2f} {base-ky:.2f} {cx-kx:.2f} {top:.2f} {cx:.2f} {top:.2f}"
            f"C{cx+kx:.2f} {top:.2f} {cx+r:.2f} {base-ky:.2f} {cx+r:.2f} {base:.2f}Z")
    a = shift(a, cx - 75, base + gap)
    open(f"{OUT}/b-symbol.svg", "w").write(svg(256, 256, f'<path fill="#000" d="{dome}{a}"/>', "Alarobia, piste B"))


# ---------- C. Tampon : le cachet rond ----------
def arc_text(text, font, size, r, top=True, cx=128, cy=128, tracking=3):
    gl, w, m = word(font[0], text, font[1], size=size, tracking=tracking)
    total = w / r
    out = []
    for g in gl:
        mid = g["x"] + g["adv"] / 2
        if top:
            th = math.degrees(-total / 2 + mid / r)
            t = f"translate({cx} {cy}) rotate({th:.3f}) translate({-mid:.2f} {-r})"
        else:
            th = math.degrees(total / 2 - mid / r)
            t = f"translate({cx} {cy}) rotate({th:.3f}) translate({-mid:.2f} {r})"
        out.append(f'<path transform="{t}" d="{g["d"]}"/>')
    return "".join(out)


def ring(cx, cy, r1, r2):
    def circ(r):
        return f"M{cx-r} {cy}A{r} {r} 0 1 0 {cx+r} {cy}A{r} {r} 0 1 0 {cx-r} {cy}Z"
    return circ(r1) + circ(r2)


def stamp(cx=128, cy=128, full=True):
    body = f'<path fill-rule="evenodd" d="{ring(cx, cy, 124, 112)}"/>'
    if full:
        body += f'<path fill-rule="evenodd" d="{ring(cx, cy, 80, 75)}"/>'
        body += arc_text("ALAROBIA", INST, 27, 85, top=True, cx=cx, cy=cy, tracking=4)
        body += arc_text("MADAGASIKARA", INST, 19, 103, top=False, cx=cx, cy=cy, tracking=3)
        for a in (90, 270):
            x = cx + 95 * math.cos(math.radians(a - 90)); y = cy + 95 * math.sin(math.radians(a - 90))
            body += f'<circle cx="{x:.2f}" cy="{y:.2f}" r="4.5"/>'
    gl, w, m = word(INST[0], "a", INST[1], size=10)
    k = (64 if full else 120) / m["xheight"]
    g = gl[0]
    x1, y1, x2, y2 = bbox(g["d"])
    d = shift(g["d"], cx - ((x1 + x2) / 2) * k, cy - ((y1 + y2) / 2) * k, k)
    body += f'<path d="{d}"/>'
    return body


def build_c():
    open(f"{OUT}/c-symbol.svg", "w").write(svg(256, 256, f'<g fill="#000">{stamp()}</g>', "Alarobia, piste C"))
    open(f"{OUT}/c-symbol-small.svg", "w").write(svg(256, 256, f'<g fill="#000">{stamp(full=False)}</g>', "Alarobia, piste C, petite taille"))
    gl, w, m = wordmark(INST, "alarobia", 170, -3, 256 + 36, 128 + 0)
    xh = m["xheight"]
    body = f'<g fill="#000">{stamp()}</g>'
    body += "".join(f'<path fill="#000" d="{shift(g["d"], 0, xh / 2)}"/>' for g in gl)
    open(f"{OUT}/c-lockup.svg", "w").write(svg(256 + 36 + w + 4, 256, body, "Alarobia, piste C"))


build_a(); build_b(); build_c()
print("ok")
