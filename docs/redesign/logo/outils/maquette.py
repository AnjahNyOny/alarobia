"""Logo du propriétaire (maquette du 10/12/2026), refait proprement.
Lettres : Archivo wdth 100 / wght 500 (police du site). Toile et festons au trait, mât dans le dos du a."""
import math, sys
from glyphs import word
from lib import tx, F

OUT = sys.argv[1] if len(sys.argv) > 1 else "base"
gl, _, m = word("fonts/Archivo.ttf", "ar", {"wdth": 100, "wght": 500}, size=300)
A, Rg = gl[0], gl[1]
# mesures relevées sur les contours (mesure des coupes) :
STEM_L, STEM_R = 111.8, 143.0          # fût du a
XM = (STEM_L + STEM_R) / 2              # le mât est dans l'axe du fût
SW = STEM_R - STEM_L
TOP = -161.4                            # haut des lettres (dépassement compris)
A_LEFT = 17.9                           # bout de l'attaque du a
R_SHIFT = -19                           # r rapproché : écart de 23 entre les fûts, comme sur la maquette
R_RIGHT = 265.5 + R_SHIFT

T = 14                                  # trait de la toile et des festons
RS = 56                                 # rayon des festons (axe du trait)
YR = TOP + RS + T / 2                   # ligne des pointes : le haut des festons affleure le haut des lettres
GAP = 12
# demi-largeur du bord, symétrique autour du mât ; l'écart gauche absorbe le reste
left_start = A_LEFT - T / 2 - GAP - 2 * RS     # feston gauche : même écart des deux côtés
HALF = XM - left_start
right_end = XM + HALF
RS_R = (right_end - (R_RIGHT + GAP + T / 2)) / 2   # le feston droit prend la place qui reste
GAP_L = GAP
HD = 0.80 * HALF                        # flèche de la toile au-dessus du bord
DROP = 0.0                              # la toile se termine sur la pointe du feston extérieur


def arc_up(x1, x2, y=YR):
    r = (x2 - x1) / 2
    return f"M{F(x1)} {F(y)}A{F(r)} {F(r)} 0 0 1 {F(x2)} {F(y)}"


def dome():
    hw = HALF                       # la toile passe juste à l'extérieur des festons extérieurs
    rc = (hw * hw + HD * HD) / (2 * HD)
    yc = YR - HD + rc
    dx = math.sqrt(rc * rc - (YR + DROP - yc) ** 2)
    return f"M{F(XM - dx)} {F(YR + DROP)}A{F(rc)} {F(rc)} 0 0 1 {F(XM + dx)} {F(YR + DROP)}", YR - HD


MW = SW

def build(mast_gap=-25, finial=6):
    d_dome, apex = dome()
    scal = [arc_up(left_start, left_start + 2 * RS), arc_up(right_end - 2 * RS_R, right_end)]
    mast_top = apex - T / 2 - finial
    mast_bot = -150 - mast_gap          # le haut du fût du a (sous l'épaule) est vers y = -150
    mw = MW / 2
    mast = f"M{F(XM - mw)} {F(mast_top)}L{F(XM + mw)} {F(mast_top)}L{F(XM + mw)} {F(mast_bot)}L{F(XM - mw)} {F(mast_bot)}Z"
    letters = A["d"] + tx(Rg["d"], R_SHIFT, 0)
    return d_dome, scal, mast, letters, mast_top


def svg(name, canopy="#000", mast_c=None, ink="#000", bg=None, mast_gap=-25):
    d_dome, scal, mast, letters, mast_top = build(mast_gap)
    mast_c = mast_c or canopy
    x1, x2 = XM - HALF - T - 20, XM + HALF + T + 20
    y1, y2 = mast_top - 4, 3.6
    w, h = x2 - x1, y2 - y1
    s = max(w, h)
    k = 224 / s
    cx, cy = (x1 + x2) / 2, (y1 + y2) / 2
    body = f'<g transform="translate(128 128) scale({F(k)}) translate({F(-cx)} {F(-cy)})">'
    body += f'<path d="{d_dome}" fill="none" stroke="{canopy}" stroke-width="{T}" stroke-linecap="butt"/>'
    body += "".join(f'<path d="{d}" fill="none" stroke="{canopy}" stroke-width="{T}" stroke-linecap="butt"/>' for d in scal)
    body += f'<path d="{letters}" fill="{ink}"/>'
    body += f'<path d="{mast}" fill="{mast_c}"/></g>'
    bgr = f'<rect width="256" height="256" fill="{bg}"/>' if bg else ""
    open(f"{OUT}/{name}.svg", "w").write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" role="img" aria-label="Alarobia"><title>Alarobia</title>{bgr}{body}</svg>\n')


print(f"RS_R={RS_R:.1f} HALF={HALF:.1f} GAP_L={GAP_L:.1f} (droite {GAP}) YR={YR:.1f}")
svg("ar-noir")
MW = 1.2 * T
svg("ar-noir-mat-fin")
svg("ar-couleurs-mat-fin", canopy="#95CF8A", mast_c="#67B854", ink="#D1D4D9", bg="#131313")
MW = SW
svg("ar-noir-mat-pose", mast_gap=4)
svg("ar-maquette-couleurs", canopy="#95CF8A", mast_c="#67B854", ink="#D1D4D9", bg="#131313")
