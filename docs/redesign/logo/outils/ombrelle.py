"""Parasol dont les têtes du a et du r forment le bord festonné (maquette du propriétaire, 10/12/2026).
Lettres construites au trait (monoline), même épaisseur que la toile. Exploration : traits SVG, pas encore vectorisés."""
import math, sys
OUT = sys.argv[1] if len(sys.argv) > 1 else "om"
F = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")

W = 16          # épaisseur du trait
R = 28          # rayon d'un feston (= tête du a, épaule du r)
Y = 0.0         # ligne des pointes du bord
GAPV = 1.5 * W  # entre le bout de la tête du a et le haut de la panse
RB = 25         # rayon de la panse du a
B = Y + GAPV + 2 * RB + W / 2   # ligne de base (bord extérieur)


def arc_up(x1, x2, y=Y):           # feston ∩ de x1 à x2
    r = (x2 - x1) / 2
    return f"M{F(x1)} {F(y)}A{F(r)} {F(r)} 0 0 1 {F(x2)} {F(y)}"


def a_letter(xl, head=True, head_end=180):
    """a à deux étages : tête ∩ de xl à xl+2R, fût à droite, panse en D à gauche. Retourne (traits, x du fût)."""
    xs = xl + 2 * R
    p = []
    if head:
        if head_end >= 180:
            p.append(arc_up(xl, xs) + f"L{F(xs)} {F(B)}")
        else:   # tête raccourcie : l'attaque gauche s'arrête avant la ligne
            a = math.radians(head_end)
            cx = xl + R
            x0, y0 = cx - R * math.cos(math.pi - a), Y - R * math.sin(math.pi - a)
            p.append(f"M{F(x0)} {F(y0)}A{R} {R} 0 0 1 {F(xs)} {F(Y)}L{F(xs)} {F(B)}")
    else:
        p.append(f"M{F(xs)} {F(Y)}L{F(xs)} {F(B)}")
    yb, yb2 = Y + GAPV, B - W / 2
    rb = (yb2 - yb) / 2
    xa = xl + rb
    p.append(f"M{F(xs)} {F(yb)}L{F(xa)} {F(yb)}A{F(rb)} {F(rb)} 0 0 0 {F(xa)} {F(yb2)}L{F(xs)} {F(yb2)}")
    return p, xs


def r_letter(xs, full=True):
    """r : fût en xs, épaule ∩ jusqu'à xs+2R (ou quart de cercle si full=False)."""
    if full:
        return [f"M{F(xs)} {F(B)}L{F(xs)} {F(Y)}A{R} {R} 0 0 1 {F(xs + 2 * R)} {F(Y)}"], xs + 2 * R
    return [f"M{F(xs)} {F(B)}L{F(xs)} {F(Y)}A{R} {R} 0 0 1 {F(xs + R * 1.35)} {F(Y - R * 0.93)}"], xs + 2 * R


def dome(xm, half, h, ov=0.35 * R, drop=0.25 * R):
    """Toile : arc de cercle de (xm-half-ov, Y+drop) à (xm+half+ov, Y+drop), flèche h au-dessus de Y."""
    x1, x2, yb = xm - half - ov, xm + half + ov, Y + drop
    c = half + ov
    hh = h + drop
    rc = (c * c + hh * hh) / (2 * hh)
    return f"M{F(x1)} {F(yb)}A{F(rc)} {F(rc)} 0 0 1 {F(x2)} {F(yb)}", Y - h


def svg(paths, fills=(), pad=12, title="Alarobia"):
    import re
    nums = [float(v) for d in list(paths) + list(fills) for v in re.findall(r"-?\d+(?:\.\d+)?", d)]
    # bbox grossière (arcs : on prend aussi les sommets connus)
    xs, ys = [], []
    for d in list(paths) + list(fills):
        for cmd in re.findall(r"[MLA][^MLAZ]*", d):
            v = [float(t) for t in re.findall(r"-?\d+(?:\.\d+)?", cmd)]
            pt = v[-2:]
            xs.append(pt[0]); ys.append(pt[1])
    return xs, ys


def write(name, strokes, fills=(), top=None, title="Alarobia"):
    import re
    xs, ys = [], []
    for d in list(strokes) + list(fills):
        for cmd in re.findall(r"[MLA][^MLAZ]*", d):
            v = [float(t) for t in re.findall(r"-?\d+(?:\.\d+)?", cmd)]
            xs.append(v[-2]); ys.append(v[-1])
    x1, x2 = min(xs) - W, max(xs) + W
    y1 = (top if top is not None else min(ys)) - W
    y2 = max(ys) + W / 2
    s = max(x2 - x1, y2 - y1)
    k = 216 / s
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    g = f'<g transform="translate(128 {F(130)}) scale({F(k)}) translate({F(-cx)} {F(-cy)})">'
    body = "".join(f'<path d="{d}" fill="none" stroke="#000" stroke-width="{W}" stroke-linecap="butt" stroke-linejoin="round"/>' for d in strokes)
    body += "".join(f'<path d="{d}" fill="#000" fill-rule="evenodd"/>' for d in fills)
    open(f"{OUT}/{name}.svg", "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="{title}"><title>{title}</title>{g}{body}</g></svg>\n')


# ---------- A. Mât au milieu : bord continu  feston | a | mât | r | feston ----------
def v_mat_milieu():
    G = 3.4 * W
    xl = 0.0
    a, xs = a_letter(xl)
    xr = xs + G
    r, xe = r_letter(xr)
    xm = (xs + xr) / 2
    sc = [arc_up(xl - 2 * R, xl), arc_up(xe, xe + 2 * R)]
    half = xm - (xl - 2 * R)
    d, apex = dome(xm, half, h=0.8 * half)
    mast = f"M{F(xm)} {F(apex - 0.45 * R)}L{F(xm)} {F(Y - R)}"
    write("a-mat-milieu", [d, mast] + sc + a + r, top=apex - 0.45 * R)


# ---------- B. Dos du a : le mât descend dans le fût du a ; le r à côté ----------
def v_dos_du_a():
    G = 2.6 * W
    sp = 0.55 * W
    xl = 0.0
    a, xs = a_letter(xl, head_end=150)
    xr = xs + G
    r, xe = r_letter(xr, full=False)
    right = xe + sp + 2 * R
    half = right - xs
    rest = half - 2 * R - sp            # à gauche : la tête du a puis deux petits festons
    o = xl - sp
    sc = [arc_up(o - rest, o - rest / 2), arc_up(o - rest / 2, o), arc_up(xe + sp, right)]
    d, apex = dome(xs, half, h=0.8 * half)
    mast = f"M{F(xs)} {F(apex - 0.45 * R)}L{F(xs)} {F(Y)}"
    write("b-dos-du-a", [d, mast] + sc + a + r, top=apex - 0.45 * R)


# ---------- C. Toile pleine : la toile remplie descend jusqu'aux têtes des lettres ----------
def v_toile_pleine():
    G = 3.4 * W
    xl = 0.0
    a, xs = a_letter(xl)
    xr = xs + G
    r, xe = r_letter(xr)
    xm = (xs + xr) / 2
    left, right = xl - 2 * R, xe + 2 * R
    half = xm - left
    h = 0.8 * half
    # surface : dôme (arc) puis bord festonné de droite à gauche, au niveau du haut des traits
    c = half
    rc = (c * c + h * h) / (2 * h)
    yt = Y - W / 2
    E = W / 2 + 0.75 * W + 0.7 * W
    path = f"M{F(left - E)} {F(Y)}A{F(rc + E)} {F(rc + E)} 0 0 1 {F(right + E)} {F(Y)}"
    # festons vers la gauche : chaque arc ∩ de rayon R+W/2 (bord extérieur des têtes)
    pts = [right, xe, xr, xs, xl, left]
    segs = [(xe, right), (xr, xe), None, (xl, xs), (left, xl)]
    path += f"L{F(right + E)} {F(Y)}"
    cur = right + W / 2
    for sgm in [(xe, right), (xr, xe), "gap", (xl, xs), (left, xl)]:
        if sgm == "gap":
            path += f"L{F(xr - W/2)} {F(Y)}L{F(xs + W/2)} {F(Y)}"
            continue
        x1, x2 = sgm
        e = W / 2 + 0.75 * W
        path += f"L{F(x2 + e)} {F(Y)}A{F(R + e)} {F(R + e)} 0 0 0 {F(x1 - e)} {F(Y)}"
    path += f"L{F(left - E)} {F(Y)}Z"
    # fente du mât dans la toile
    apex = Y - h
    stems_a = a
    stems_r = r
    slit = f"M{F(xm - 0.4*W)} {F(Y - h - 40)}L{F(xm + 0.4*W)} {F(Y - h - 40)}L{F(xm + 0.4*W)} {F(Y + 1)}L{F(xm - 0.4*W)} {F(Y + 1)}Z"
    write_fill = [path + slit]
    # pointes : têtes visibles comme bord de la toile ; le a garde son attaque
    write("c-toile-pleine", stems_a + stems_r, fills=write_fill, top=apex)


# ---------- D. Lettres libres : festons séparés, a et r avec de vraies attaques ----------
def v_lettres_libres():
    G = 3.4 * W
    sp = 0.55 * W
    xl = 0.0
    a, xs = a_letter(xl, head_end=150)
    xr = xs + G
    r, xe = r_letter(xr, full=False)
    xm = (xs + xr) / 2
    sc = [arc_up(xl - 2 * R - sp, xl - sp), arc_up(xe + sp, xe + 2 * R + sp)]
    half = xm - (xl - 2 * R - sp)
    d, apex = dome(xm, half, h=0.8 * half)
    mast = f"M{F(xm)} {F(apex - 0.45 * R)}L{F(xm)} {F(Y - R)}"
    write("d-lettres-libres", [d, mast] + sc + a + r, top=apex - 0.45 * R)


for f in (v_mat_milieu, v_dos_du_a, v_toile_pleine, v_lettres_libres):
    f()
