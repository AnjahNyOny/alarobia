"""« ar » sans étiquette : le texte seul, en tracés (11/12/2026 : demandé par le propriétaire).

usage : python3 etiquette_e.py <police Archivo variable .ttf> <dossier de sortie>
"""
import math, os, random, sys
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
import etiquette as e
import etiquette_b as b
from etiquette import tx, box, F, rect_round

OUT = os.path.join(e.OUT, "texte")
os.makedirs(OUT, exist_ok=True)
INK, ACC, PAPER = "#0F0F0F", "#FF4B12", "#FAFAF7"
XH = 100   # hauteur d'x du « ar »
M = 14     # marge


def ar():
    d = b.mot_x("ar", XH, tracking=-1)
    x1, y1, x2, y2 = box(d)
    return tx(d, M - x1, M - y1), (x2 - x1, y2 - y1)


def svg(w, h, corps, defs="", titre="ar"):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" role="img" aria-label="{titre}">'
            f'<title>{titre}</title>{defs}{corps}</svg>\n')


def P(d, fill=INK, extra=""):
    return f'<path fill="{fill}" fill-rule="evenodd" {extra} d="{d}"/>'


def ecrire(nom, contenu):
    open(os.path.join(OUT, nom), "w").write(contenu)


d, (lw, lh) = ar()
W, H = lw + 2 * M, lh + 2 * M
base = M + lh   # ligne de base (le « a » et le « r » n'ont pas de descendante)

ecrire("01-ar.svg", svg(W, H, P(d)))
ecrire("01-ar-blanc.svg", svg(W, H, P(d, "#FFFFFF")))

# 02 curseur de saisie (tiret bas) en accent
cw, ch = 38, 14
cur = f"M{F(W + 12 - M)} {F(base - ch)}L{F(W + 12 - M + cw)} {F(base - ch)}L{F(W + 12 - M + cw)} {F(base)}L{F(W + 12 - M)} {F(base)}Z"
ecrire("02-ar-curseur.svg", svg(W + 12 + cw, H, P(d) + P(cur, ACC)))

# 03 fente flottante : un souvenir de l'étiquette, une pastille au-dessus
fente = rect_round(W / 2 - 40, 0, 80, 26, 12)
H3 = H + 40
ecrire("03-ar-fente.svg", svg(W, H3, P(tx(d, 0, 40)) + P(tx(fente, 0, 6))))

# 04 contour
ecrire("04-ar-contour.svg", svg(W, H, f'<path fill="none" stroke="{INK}" stroke-width="7" stroke-linejoin="round" d="{d}"/>'))

# 05 point de croix
pas = 9
croix = ""
for j in range(0, int(H / pas) + 2):
    for i in range(0, int(W / pas) + 2):
        x, y = i * pas, j * pas
        croix += f"M{x + 1.6:.1f} {y + 1.6:.1f}L{x + pas - 1.6:.1f} {y + pas - 1.6:.1f}M{x + pas - 1.6:.1f} {y + 1.6:.1f}L{x + 1.6:.1f} {y + pas - 1.6:.1f}"
ecrire("05-ar-point-de-croix.svg", svg(W, H,
       f'<g clip-path="url(#c)"><path d="{croix}" stroke="{ACC}" stroke-width="4" stroke-linecap="round" fill="none"/></g>',
       f'<defs><clipPath id="c"><path d="{d}"/></clipPath></defs>'))

# 06 hachures
hach = "".join(f"M{i} {H + 4}L{i + H + 8} -4" for i in range(int(-H - 8), int(W + 8), 11))
ecrire("06-ar-hachures.svg", svg(W, H,
       f'<g clip-path="url(#c)"><path d="{hach}" stroke="{INK}" stroke-width="6" fill="none"/></g>',
       f'<defs><clipPath id="c"><path d="{d}"/></clipPath></defs>'))

# 07 ombre dure
ecrire("07-ar-ombre-dure.svg", svg(W + 10, H + 10, f'<g transform="translate(10 10)">{P(d, ACC)}</g>' + P(d)))

# 08 alarobia, « ar » en accent : les lettres 3 et 4 du mot
gl, _w, mt = e.word(e.FONT, "alarobia", e.LETTRES, size=200, tracking=-4)
k = 70 / mt["xheight"]
x1 = min(float(v) for g in gl for v in [0])  # placeholder pour clarté
allp = tx("".join(g["d"] for g in gl), 0, 0, k)
bx1, by1, bx2, by2 = box(allp)
parts = ""
for i, g in enumerate(gl):
    gd = tx(g["d"], M - bx1, M - by1, k)
    parts += P(gd, ACC if i in (2, 3) else INK)
ecrire("08-alarobia-ar-accent.svg", svg(bx2 - bx1 + 2 * M, by2 - by1 + 2 * M, parts, titre="alarobia"))
ecrire("08-alarobia-noir.svg", svg(bx2 - bx1 + 2 * M, by2 - by1 + 2 * M,
       "".join(P(tx(g["d"], M - bx1, M - by1, k)) for g in gl), titre="alarobia"))

# 09 « a » seul
da = b.mot_x("a", XH)
ax1, ay1, ax2, ay2 = box(da)
ecrire("09-a-seul.svg", svg(ax2 - ax1 + 2 * M, ay2 - ay1 + 2 * M, P(tx(da, M - ax1, M - ay1)), titre="a"))
print("ok", W, H)
