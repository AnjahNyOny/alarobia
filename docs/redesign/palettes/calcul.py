"""Contrastes WCAG des palettes proposées (10/12/2026). Sort palettes.json, lu par la planche.

usage : python3 calcul.py > palettes.json
"""
import json, sys


def lum(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    c = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c]
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]


def ratio(a, b):
    la, lb = sorted((lum(a), lum(b)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 1)


COMMUN = {"kraft": "#C9A27A", "succes": "#177A4F", "erreur": "#C8202F"}
PALETTES = [
    {"id": "A", "nom": "Encre et piment", "idee": "Noir et blanc, un seul feu : le piment. La plus proche de la grammaire de la référence Velour, donc la plus nette.",
     "fond": "#FFFFFF", "surface": "#F1F1ED", "encre": "#0F0F0F", "accent": "#FF4B12", "second": None},
    {"id": "B", "nom": "Vert bouteille et rose peint", "idee": "Le vert foncé des bouteilles et des pousse-pousse peints, un rose franc. Deux jaunes d'enseigne en renfort.",
     "fond": "#FFFFFF", "surface": "#EBF1ED", "encre": "#0E3B2E", "accent": "#FF7AA8", "second": "#FFD23F"},
    {"id": "C", "nom": "Violet tampon", "idee": "L'encre violette des tampons de bureau. Sobre, très lisible, étrange pour une boutique : ce qui la rend reconnaissable.",
     "fond": "#FFFFFF", "surface": "#F1EEFB", "encre": "#1E1A2E", "accent": "#5B2EE5", "second": None},
    {"id": "D", "nom": "Cobalt et citron", "idee": "Un bleu électrique et un jaune acide : la plus vive, la plus jeune. Se démarque, mais le plus « startup ».",
     "fond": "#FFFFFF", "surface": "#EFF0F8", "encre": "#0F0F0F", "accent": "#2D3DFF", "second": "#D7F34A"},
]
PALETTES_2 = [
    {"id": "E", "nom": "Vanille et brun", "idee": "Le jaune de la vanille de Madagascar sur un brun presque noir. Chaud, gourmand, sans terracotta. Le jaune ne s'écrit jamais seul sur blanc : un brun foncé « gousse » le remplace pour les liens.",
     "fond": "#FFFFFF", "surface": "#F3F2EC", "encre": "#1A120B", "accent": "#FFC81E", "second": "#8A5A00", "second_nom": "Gousse"},
    {"id": "F", "nom": "Lagon et corail", "idee": "Le turquoise des lagons de la côte, un corail en renfort. Frais, clair, le plus « vacances » : à voir si ça sert l'objet personnalisé.",
     "fond": "#FFFFFF", "surface": "#E7F3F2", "encre": "#0A2A2F", "accent": "#00A396", "second": "#FF6B57", "second_nom": "Corail"},
    {"id": "G", "nom": "Fuchsia et nuit", "idee": "Le fuchsia des bougainvilliers sur un noir prune. Plus saturé que le rose de B, plus chaud que le violet de C.",
     "fond": "#FFFFFF", "surface": "#FCEEF5", "encre": "#1A0A14", "accent": "#E4007C", "second": None},
    {"id": "H", "nom": "Étal de nuit", "idee": "Le site en sombre : fond noir, texte clair, un vert pomme acide. Les objets personnalisés ressortent, le logo passe en blanc. Un choix de thème, pas seulement de couleur.",
     "fond": "#121212", "surface": "#1F1F1F", "encre": "#F5F5F2", "accent": "#B8F53C", "second": None, "sombre": True},
]
PALETTES_3 = [
    {"id": "I", "nom": "Rouge flamboyant et ciel", "idee": "Le rouge du flamboyant, l'arbre qui fleurit à Madagascar, sur un fond blanc et un bleu ciel pâle pour poser les objets. Pas de vert : rouge et blanc sans vert ne rappellent pas le drapeau. Piège : le rouge ressemble à notre couleur d'erreur, donc une erreur se montre toujours par une icône et un message, jamais par la couleur seule.",
     "fond": "#FFFFFF", "surface": "#E6F2FA", "surface_nom": "Ciel", "encre": "#101820", "accent": "#D4231A", "second": None,
     "variantes": [{"nom": "Rouge vif", "hex": "#F03A2E"}, {"nom": "Flamboyant", "hex": "#D4231A"}, {"nom": "Grenat", "hex": "#A3121F"}]},
]
LOT = sys.argv[1] if len(sys.argv) > 1 else "1"
if LOT == "2":
    PALETTES = PALETTES_2
if LOT == "3":
    PALETTES = PALETTES_3
for p in PALETTES:
    cands = ["#FFFFFF", p["encre"], p["fond"]]
    meilleur = max(cands, key=lambda c: ratio(c, p["accent"]))
    p["sur_accent"] = meilleur
    p["mesures"] = {
        "encre sur fond" if not p.get("sombre") else "texte clair sur fond": ratio(p["encre"], p["fond"]),
        "encre sur surface": ratio(p["encre"], p["surface"]),
        "accent sur fond (graphisme, 3 minimum)": ratio(p["accent"], p["fond"]),
        "texte sur accent (bouton)": ratio(meilleur, p["accent"]),
    }
    for v in p.get("variantes", []):
        v["blanc_dessus"] = ratio("#FFFFFF", v["hex"])
        v["encre_dessus"] = ratio(p["encre"], v["hex"])
    if p["second"] and p.get("second_nom") == "Gousse":
        p["mesures"]["gousse sur fond (texte, lien)"] = ratio(p["second"], p["fond"])
    elif p["second"]:
        p["mesures"]["encre sur second"] = ratio(p["encre"], p["second"])
    p["mesures"]["kraft avec encre"] = ratio(p["fond"] if p.get("sombre") else p["encre"], COMMUN["kraft"])
for k in ("succes", "erreur"):
    pass
out = {"commun": COMMUN, "commun_mesures": {"succes sur blanc": ratio(COMMUN["succes"], "#FFFFFF"), "erreur sur blanc": ratio(COMMUN["erreur"], "#FFFFFF")}, "palettes": PALETTES}
print(json.dumps(out, ensure_ascii=False, indent=1))
