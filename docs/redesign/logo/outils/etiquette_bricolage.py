"""La marque B3 en Bricolage Grotesque (10/12/2026) : même dessin, autre police.

usage : python3 etiquette_bricolage.py <Bricolage .ttf> <dossier de sortie>
Remplace la police des scripts etiquette_b/c/d/e avant de les importer : ils écrivent alors dans le dossier de sortie.
"""
import sys
font, out = sys.argv[1], sys.argv[2]
sys.argv = [sys.argv[0], font, out]
import glyphs
glyphs.REMOVE_OVERLAP = True   # les glyphes de Bricolage se chevauchent : sans cela, evenodd les troue
import etiquette as e
import etiquette_b as b

AXES = {"opsz": 96, "wdth": 100, "wght": 800}
e.FONT = font
e.LETTRES = AXES
b.LETTRES = AXES
e.mot.__defaults__ = (AXES, 0)
b.XH = 40

import etiquette_c   # marque, assemblage, icônes (racine)
import etiquette_d   # traitements, lettres, textures
etiquette_d.traitements(); etiquette_d.lettres(); etiquette_d.textures()
import etiquette_e   # texte seul
print("ok")
