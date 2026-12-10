import sys, math, pathops
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from tetes import letters, to_d, F, poly, op

def axes_for(path, wght):
    f = TTFont(path); ax = {}
    if "fvar" in f:
        r = {a.axisTag: (a.minValue, a.maxValue) for a in f["fvar"].axes}
        if "wght" in r: ax["wght"] = min(max(wght, r["wght"][0]), r["wght"][1])
        if "opsz" in r: ax["opsz"] = r["opsz"][1]
    return ax

def shift(p, dx):
    q = pathops.Path(); p.draw(TransformPen(q.getPen(), (1, 0, 0, 1, dx, 0))); return q

def logo(L, layout="milieu", gap_k=0.16, mast="fin"):
    xh, Ra, t = L["xh"], L["Ra"], L["t"]
    T = t                                   # trait de la toile = haut de la tête
    YR = L["cy"]                            # ligne des pointes = centre du cercle de la tête
    rs_c = Ra - T / 2                       # rayon des festons (axe du trait) : bord extérieur sur le cercle de la tête
    a = L["a"]
    if layout == "milieu":
        g = gap_k * xh
        r_dx = (L["sr"] + g) - L["sl"]      # fût du r à g du fût du a
        XM = L["sr"] + g / 2
    else:                                   # fût commun : le r part du fût du a
        r_dx = 0
        XM = L["axis"]
    r = shift(L["r"], r_dx)
    word = op(a, r, pathops.PathOp.UNION)
    # bord : feston | tête du a ... épaule du r | feston, symétrique autour du mât
    G = 0.09 * xh
    a_left = L["cx"] - Ra                   # bord gauche du cercle de la tête
    left_end = a_left - G                   # bord extérieur du feston gauche (à droite)
    half = XM - (left_end - 2 * Ra)
    sc = []
    for s in (-1, 1):
        x_in = XM + s * (XM - left_end)     # bord extérieur, côté lettres
        x_out = XM + s * half
        c = (x_in + x_out) / 2
        sc.append(f"M{F(c - rs_c)} {F(YR)}A{F(rs_c)} {F(rs_c)} 0 0 1 {F(c + rs_c)} {F(YR)}")
    tip = half - T / 2                      # pointe : axe du trait du feston extérieur
    HD = 0.82 * tip
    rc = (tip * tip + HD * HD) / (2 * HD)
    dome = f"M{F(XM - tip)} {F(YR)}A{F(rc)} {F(rc)} 0 0 1 {F(XM + tip)} {F(YR)}"
    apex = YR - HD
    mw = T * 1.1 if mast == "fin" else (L["sr"] - L["sl"])
    m_top = apex - T / 2 - 0.35 * T * 3
    m_bot = L["top"] - 0.07 * xh if layout == "milieu" else L["top"] + 0.05 * xh
    mast_p = poly([(XM - mw / 2, m_top), (XM + mw / 2, m_top), (XM + mw / 2, m_bot), (XM - mw / 2, m_bot)])
    return dict(word=to_d(word), strokes=[dome] + sc, T=T, mast=to_d(mast_p), box=(XM - half - T, m_top, XM + half + T, 4))

def svg(parts, canopy="#000", ink="#000", mastc=None, bg=None, size=256):
    x1, y1, x2, y2 = parts["box"]; s = max(x2 - x1, y2 - y1); k = (size * 0.875) / s
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    g = f'<g transform="translate({size/2} {size/2}) scale({F(k)}) translate({F(-cx)} {F(-cy)})">'
    g += "".join(f'<path d="{d}" fill="none" stroke="{canopy}" stroke-width="{F(parts["T"])}"/>' for d in parts["strokes"])
    g += f'<path d="{parts["word"]}" fill="{ink}"/><path d="{parts["mast"]}" fill="{mastc or canopy}"/></g>'
    b = f'<rect width="{size}" height="{size}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Alarobia"><title>Alarobia</title>{b}{g}</svg>\n'

if __name__ == "__main__":
    out = sys.argv[1]
    for n in sys.argv[2:]:
        p = f"fonts2/{n}.ttf"
        L = letters(p, axes_for(p, 500))
        print(f"{n:16s} cercle de la tête : écart {L['res']:.1f} %, trait du haut {L['t']/L['xh']*100:.0f} % de x")
        for lay in ("milieu", "commun"):
            open(f"{out}/{n}-{lay}.svg", "w").write(svg(logo(L, lay)))
        # mot seul
        from tetes import op as _op
