"""B3 approfondie (10/12/2026) : traitements, lettres, textures. Tout en tracés SVG autonomes.

usage : python3 etiquette_d.py <police Archivo variable .ttf> <dossier de sortie>
Sort dans <sortie>/traitements, <sortie>/lettres, <sortie>/textures.
"""
import math, os, random, sys
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
import etiquette as e
import etiquette_b as b
from etiquette import poly, rect_round, circle, tx, box, F

OUT = e.OUT
W, H = b.W, b.H
INK, ACC, KRAFT, PAPER = "#0F0F0F", "#FF4B12", "#C9A27A", "#FAFAF7"
S2 = math.sqrt(2)


def tag_pts(d=0.0):
    """Contour de l'étiquette, décalé vers l'intérieur de d (négatif : vers l'extérieur)."""
    return [(28 + d * S2 - d, d), (84 - d * S2 + d, d), (W - d, 28 - d + d * S2),
            (W - d, H - d), (d, H - d), (d, 28 + d * S2 - d)]


def tag(d=0.0, r=5):
    return poly(tag_pts(d), r)


def pill(x, y, w, h):
    return rect_round(x, y, w, h, min(w, h) / 2 - 0.5)


FENTE = pill(38, 20, 36, 13)
FORME = tag()


def _place(d, cx, base):
    x1, y1, x2, y2 = box(d)
    return tx(d, cx - (x1 + x2) / 2, base - y2)


def _mot_cap(text, cap):
    return e.mot(text, cap)[0]


LETTRES = {
    "ar": b.lettres_ar(56, 114)[0],
    "a": _place(b.mot_x("a", 54), 56, 126),
    "r": _place(b.mot_x("r", 54), 56, 126),
    "Ar": _place(_mot_cap("Ar", 42), 56, 119),
    "AR": _place(_mot_cap("AR", 38), 56, 118),
}
EVIDE = FORME + FENTE + LETTRES["ar"]


def svg(vb, corps, defs="", titre="alarobia"):
    x, y, w, h = vb
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x:g} {y:g} {w:g} {h:g}" role="img" aria-label="{titre}">'
            f'<title>{titre}</title>{defs}{corps}</svg>\n')


def P(d, fill=INK, extra=""):
    return f'<path fill="{fill}" fill-rule="evenodd" {extra} d="{d}"/>'


VB = (-3, -3, W + 6, H + 6)


def ecrire(sous, nom, contenu):
    dossier = os.path.join(OUT, sous)
    os.makedirs(dossier, exist_ok=True)
    open(os.path.join(dossier, nom), "w").write(contenu)


def trou_anneau(epais=5):
    return pill(34, 17, 44, 19) + pill(34 + epais, 17 + epais, 44 - 2 * epais, 19 - 2 * epais)


def anneau(epais=8, r_ext=5, r_int=2):
    return tag(0, r_ext) + tag(epais, r_int)


# ================================================================ TRAITEMENTS
def traitements():
    # 1. référence
    ecrire("traitements", "01-plein.svg", svg(VB, P(EVIDE)))
    # 2. contour : l'étiquette n'est pas remplie, les lettres si
    ecrire("traitements", "02-contour.svg", svg(VB, P(anneau(8) + trou_anneau(5)) + P(LETTRES["ar"])))
    # 3. double filet
    ecrire("traitements", "03-double-filet.svg",
           svg(VB, P(anneau(4) + trou_anneau(3)) + P(tag(10, 3) + tag(13, 2)) + P(LETTRES["ar"])))
    # 4. vide, à remplir : ligne pointillée, curseur
    pts = "".join(f"M{20 + i * 11} 110L{26 + i * 11} 110L{26 + i * 11} 114L{20 + i * 11} 114Z" for i in range(7))
    curs = "M21 74L28 74L28 114L21 114Z"
    ecrire("traitements", "04-vide-a-remplir.svg", svg(VB, P(anneau(8) + trou_anneau(5)) + P(pts) + P(curs, ACC)))
    # 5. ficelle
    ficelle = '<path d="M51 27C34 6 38 -24 56 -24C74 -24 78 6 61 27" fill="none" stroke="%s" stroke-width="4" stroke-linecap="round"/>' % ACC
    ecrire("traitements", "05-ficelle.svg", svg((-3, -30, W + 6, H + 33), P(EVIDE) + ficelle))
    # 6. penchée, ficelle
    pench = f'<g transform="rotate(-14 56 26)">{P(EVIDE)}{ficelle}</g>'
    ecrire("traitements", "06-penchee.svg", svg((-45, -40, W + 90, H + 70), pench))
    # 7. trousseau : trois étiquettes à la même attache
    g = (f'<g transform="rotate(-24 56 26)">{P(anneau(7) + trou_anneau(4))}</g>'
         f'<g transform="rotate(22 56 26)">{P(FORME + FENTE, ACC)}</g>'
         f'{P(FORME, INK)}{P(FENTE + LETTRES["ar"], PAPER)}<circle cx="56" cy="26.5" r="15" fill="none" stroke="{INK}" stroke-width="3.5"/>')
    ecrire("traitements", "07-trousseau.svg", svg((-50, -20, W + 100, H + 70), g))
    # 8. ombre dure décalée
    ecrire("traitements", "08-ombre-dure.svg",
           svg((-3, -3, W + 16, H + 16), f'<g transform="translate(9 9)">{P(FORME + FENTE, ACC)}</g>' + P(EVIDE)))
    # 10. silhouette seule, pour l'icône de panier
    ecrire("traitements", "10-silhouette.svg", svg(VB, P(FORME + FENTE)))
    # 9. autocollant : halo blanc découpé et ombre
    halo = tag(-7, 12)
    autocollant = (f'<g transform="translate(0 3)">{P(halo, "#00000033")}</g>' + P(halo, "#FFFFFF") + P(EVIDE))
    ecrire("traitements", "09-autocollant.svg", svg((-12, -12, W + 24, H + 28), autocollant))


# ================================================================ LETTRES
def lettres():
    for nom in ["ar", "a", "r", "Ar", "AR"]:
        fichier = {"ar": "ar", "a": "a-seul", "r": "r-seul", "Ar": "Ar-capitale-A", "AR": "AR-capitales"}[nom]
        ecrire("lettres", f"{fichier}.svg", svg(VB, P(FORME + FENTE + LETTRES[nom])))
    # ar_ : curseur de saisie, accent
    d, cur = b.lettres_ar(56, 114, True, 34)
    ecrire("lettres", "ar-curseur.svg", svg(VB, P(FORME + FENTE + d + cur) + ""))
    ecrire("lettres", "ar-curseur-couleur.svg", svg(VB, P(FORME + FENTE + d) + P(cur, ACC)))
    # deux étiquettes, « a » puis « r », reliées par une ficelle
    ga = f'<g transform="rotate(-6 56 26)">{P(FORME + FENTE + LETTRES["a"])}</g>'
    gr = f'<g transform="translate(128 6) rotate(6 56 26)">{P(FORME + FENTE + LETTRES["r"])}</g>'
    lien = f'<path d="M56 27C70 -14 130 -14 184 33" fill="none" stroke="{ACC}" stroke-width="4" stroke-linecap="round"/>'
    ecrire("lettres", "a-puis-r.svg", svg((-12, -22, 250, H + 40), ga + gr + lien))


# ================================================================ TEXTURES
def clip(d, rule="evenodd"):
    return f'<defs><clipPath id="c"><path clip-rule="{rule}" d="{d}"/></clipPath></defs>'


def groupe(elems):
    return f'<g clip-path="url(#c)">{elems}</g>'


def textures():
    rnd = random.Random(7)
    cl = clip(EVIDE)
    # 1. hachures
    d = "".join(f"M{i} {H + 4}L{i + H + 8} -4" for i in range(-H - 8, W + 8, 7))
    ecrire("textures", "01-hachures.svg",
           svg(VB, groupe(f'<path d="{d}" stroke="{INK}" stroke-width="4.2" fill="none"/>'), cl))
    # 2. trame dégradée (points qui rétrécissent vers le bas)
    pts = ""
    for j in range(0, 24):
        y = 3 + j * 6.8
        for i in range(0, 20):
            x = 3 + i * 6.2 + (3.1 if j % 2 else 0)
            r = 3.4 * (1 - y / H * 0.82) + 0.35
            pts += f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{r:.2f}"/>'
    ecrire("textures", "02-trame.svg", svg(VB, groupe(f'<g fill="{INK}">{pts}</g>'), cl))
    # 3. tissage (raphia) : cases alternées, barres verticales puis horizontales
    barres = ""
    for j in range(0, 20):
        for i in range(0, 15):
            x0, y0 = i * 8, j * 8
            for k in range(3):
                if (i + j) % 2 == 0:
                    barres += f"M{x0 + k * 2.7 + .2} {y0}h1.8v8h-1.8Z"
                else:
                    barres += f"M{x0} {y0 + k * 2.7 + .2}h8v1.8h-8Z"
    ecrire("textures", "03-tissage.svg", svg(VB, groupe(f'<path fill="{INK}" d="{barres}"/>'), cl))
    # 4. vagues
    ondes = ""
    for y in range(-4, H + 12, 8):
        seg = f"M-4 {y}"
        for x in range(-4, W + 10, 4):
            seg += f"L{x + 4} {y + 2.6 * math.sin((x + 4) / 5.5):.2f}"
        ondes += seg
    ecrire("textures", "04-vagues.svg",
           svg(VB, groupe(f'<path d="{ondes}" fill="none" stroke="{INK}" stroke-width="3.6"/>'), cl))
    # 5. tampon usé : aplat piqué de grains transparents
    grains = "".join(f'<circle cx="{rnd.uniform(0, W):.1f}" cy="{rnd.uniform(0, H):.1f}" r="{rnd.choice([.5, .6, .8, 1.1, 1.5, 2.1]):.1f}"/>' for _ in range(520))
    masque = f'<mask id="m"><rect x="-5" y="-5" width="{W + 10}" height="{H + 10}" fill="#fff"/><g fill="#000">{grains}</g></mask>'
    ecrire("textures", "05-tampon-use.svg",
           svg(VB, f'<g mask="url(#m)">{P(EVIDE)}</g>', f"<defs>{masque}</defs>"))
    # 6. kraft : carton, lettres à l'encre
    fibres = ""
    for _ in range(260):
        x, y = rnd.uniform(0, W), rnd.uniform(0, H)
        l, a = rnd.uniform(3, 9), rnd.uniform(-.35, .35)
        fibres += f"M{x:.1f} {y:.1f}l{l * math.cos(a):.1f} {l * math.sin(a):.1f}"
    cl2 = clip(FORME + FENTE)
    ecrire("textures", "06-kraft.svg",
           svg(VB, groupe(f'<rect x="-5" y="-5" width="{W + 10}" height="{H + 10}" fill="{KRAFT}"/>'
                          f'<path d="{fibres}" stroke="#A47E55" stroke-width=".9" stroke-linecap="round" fill="none"/>')
               + P(LETTRES["ar"], INK), cl2))
    # 7. rayures (deux encres)
    ray = "".join(f"M{x} -4h5v{H + 8}h-5Z" for x in range(-1, W + 6, 10))
    ecrire("textures", "07-rayures.svg",
           svg(VB, groupe(f'<rect x="-5" y="-5" width="{W + 10}" height="{H + 10}" fill="{INK}"/><path d="{ray}" fill="{ACC}"/>'), cl))
    # 8. point de croix : le nom est brodé sur une étiquette au trait
    croix = ""
    pas = 4.6
    for j in range(0, int(H / pas) + 1):
        for i in range(0, int(W / pas) + 1):
            x, y = i * pas, j * pas
            croix += f"M{x + .8:.1f} {y + .8:.1f}L{x + pas - .8:.1f} {y + pas - .8:.1f}M{x + pas - .8:.1f} {y + .8:.1f}L{x + .8:.1f} {y + pas - .8:.1f}"
    cl3 = f'<defs><clipPath id="c"><path d="{LETTRES["ar"]}"/></clipPath></defs>'
    ecrire("textures", "08-point-de-croix.svg",
           svg(VB, P(anneau(5) + trou_anneau(4)) +
               f'<g clip-path="url(#c)"><path d="{croix}" stroke="{ACC}" stroke-width="2.1" stroke-linecap="round" fill="none"/></g>', cl3))


if __name__ == "__main__":
    traitements()
    lettres()
    textures()
    print("ok")
