"""Têtes identiques : festons, tête du a et épaule du r sur le même cercle.
Le r est la tête du a retournée, posée sur un fût de même épaisseur. Toile et festons du même trait que le haut de la tête."""
import io, math, re, subprocess, sys
import pathops
from PIL import Image
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from glyphs import word

F = lambda v: f"{v:.2f}".rstrip("0").rstrip(".")
SIZE = 600


def to_path(d, tf=(1, 0, 0, 1, 0, 0)):
    p = pathops.Path(); pen = TransformPen(p.getPen(), tf)
    toks = re.findall(r"[MLQCZ]|-?\d+(?:\.\d+)?", d); i = 0; cmd = None; open_ = False
    while i < len(toks):
        if toks[i] in "MLQCZ": cmd = toks[i]; i += 1
        if cmd == "Z":
            pen.closePath(); open_ = False; continue
        n = {"M": 2, "L": 2, "Q": 4, "C": 6}[cmd]; v = [float(x) for x in toks[i:i + n]]; i += n
        pts = [(v[k], v[k + 1]) for k in range(0, n, 2)]
        if cmd == "M":
            if open_: pen.closePath()
            pen.moveTo(pts[0]); open_ = True
        elif cmd == "L": pen.lineTo(pts[0])
        elif cmd == "Q": pen.qCurveTo(*pts)
        else: pen.curveTo(*pts)
    if open_: pen.closePath()
    return p


def to_d(p):
    pen = SVGPathPen(None, ntos=F); p.draw(pen); return pen.getCommands()


def op(a, b, kind):
    return pathops.op(a, b, kind)


def poly(pts):
    p = pathops.Path(); pen = p.getPen(); pen.moveTo(pts[0])
    for q in pts[1:]: pen.lineTo(q)
    pen.closePath(); return p


def raster(d, x0, y0, W, H):
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}"><rect width="100%" height="100%" fill="#fff"/><path transform="translate({-x0} {-y0})" d="{d}"/></svg>'
    return Image.open(io.BytesIO(subprocess.run(["rsvg-convert"], input=svg.encode(), capture_output=True).stdout)).convert("L")


def fit_circle(pts):
    A = [[0] * 3 for _ in range(3)]; b = [0] * 3
    for x, y in pts:
        row = [x, y, 1]; z = -(x * x + y * y)
        for i in range(3):
            b[i] += row[i] * z
            for j in range(3): A[i][j] += row[i] * row[j]
    M = [A[i] + [b[i]] for i in range(3)]
    for c in range(3):
        p = max(range(c, 3), key=lambda r: abs(M[r][c])); M[c], M[p] = M[p], M[c]
        for r in range(3):
            if r != c:
                f = M[r][c] / M[c][c]; M[r] = [M[r][k] - f * M[c][k] for k in range(4)]
    D, E, G = [M[i][3] / M[i][i] for i in range(3)]
    cx, cy = -D / 2, -E / 2
    return cx, cy, math.sqrt(cx * cx + cy * cy - G)


def letters(font, axes):
    gl, _, m = word(font, "a", axes, size=SIZE)
    a = gl[0]; xh = m["xheight"]
    ap = to_path(a["d"])
    x1, y1, x2, y2 = ap.bounds
    X0, Y0 = int(x1) - 4, int(y1) - 4
    img = raster(a["d"], X0, Y0, int(x2 - x1) + 8, int(y2 - y1) + 8); px = img.load(); W, H = img.size
    ink = lambda x, y: px[x - X0, y - Y0] < 128
    top = y1
    # fût : bord droit et gauche à 40 % sous le haut
    runs = []
    for yb in range(int(top + 0.25 * xh), int(top + 0.85 * xh), 2):
        row = [x for x in range(X0, X0 + W) if ink(x, yb)]
        if not row: continue
        r_ = max(row); l_ = r_
        while ink(l_ - 1, yb): l_ -= 1
        runs.append((r_ - l_ + 1, r_, l_))
    sr_mode = max(set(r for _, r, _ in runs), key=[r for _, r, _ in runs].count)
    stem_w, sr, sl = min(x for x in runs if abs(x[1] - sr_mode) <= 2)
    # coupe : par colonne, milieu du premier blanc sous la tête ; au fût, hauteur du blanc voisin
    cut = {}
    for x in range(X0, X0 + W):
        ys = [y for y in range(Y0, Y0 + H) if ink(x, y)]
        if not ys: continue
        y = ys[0]
        if y > top + 0.33 * xh:            # premier encrage = la panse : on coupe au-dessus
            cut[x] = y - 3; continue
        while y < Y0 + H and ink(x, y): y += 1
        yw = y
        while y < Y0 + H and not ink(x, y): y += 1
        cut[x] = (yw + y) / 2 if y < Y0 + H else None
    ycut_stem = cut[sl - 3]
    for x in cut:
        if cut[x] is None or x >= sl - 2: cut[x] = ycut_stem
    xs = sorted(cut)
    clip = poly([(xs[0] - 20, top - 50)] + [(x, cut[x]) for x in xs] + [(xs[-1] + 20, ycut_stem), (xs[-1] + 20, top - 50)])
    head = op(ap, clip, pathops.PathOp.INTERSECTION)
    # cercle de la tête : silhouette du haut, de l'attaque jusqu'au fût
    pts = []
    for x in xs:
        if x > sr: break
        ys = [y for y in range(Y0, int(ycut_stem)) if ink(x, y)]
        if ys and ys[0] < top + 0.33 * xh: pts.append((x, ys[0]))
    cx, cy, Ra = fit_circle(pts)
    res = math.sqrt(sum((math.hypot(x - cx, y - cy) - Ra) ** 2 for x, y in pts) / len(pts)) / Ra * 100
    # épaisseur du haut de la tête
    y = int(top) - 2
    while not ink(int(cx), y): y += 1
    y0 = y
    while ink(int(cx), y): y += 1
    t_top = y - y0
    # r : tête retournée autour de l'axe du fût + fût droit jusqu'à la ligne de base
    axis = (sl + sr + 1) / 2
    rpath = pathops.Path(); head.draw(TransformPen(rpath.getPen(), (-1, 0, 0, 1, 2 * axis, 0)))
    stem = poly([(sl, ycut_stem - 2), (sr + 1, ycut_stem - 2), (sr + 1, 0), (sl, 0)])
    rpath = op(rpath, stem, pathops.PathOp.UNION)
    a_left = min(p[0] for p in pts)
    return dict(a=ap, r=rpath, xh=xh, top=top, sl=sl, sr=sr + 1, axis=axis, cx=cx, cy=cy, Ra=Ra, res=res, t=t_top,
                a_left=a_left, adv=a["adv"])
