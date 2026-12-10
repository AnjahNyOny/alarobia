# Outils de dessin du logo

`build.py` dessine les concepts en SVG, lettres converties en tracés (aucune police nécessaire pour afficher les logos). `glyphs.py` convertit un mot en tracés depuis une police variable.

Pour relancer :

```bash
python3 -m venv /tmp/logo-venv && /tmp/logo-venv/bin/pip install fonttools
mkdir fonts   # polices libres (OFL) du dépôt google/fonts : Archivo, BricolageGrotesque, InstrumentSans
/tmp/logo-venv/bin/python build.py sortie/
```

Polices : Archivo (`wdth` 125, `wght` 800), Bricolage Grotesque (`opsz` 96, `wdth` 100, `wght` 800), Instrument Sans (`wght` 700), toutes sous licence OFL, qui permet l'usage dans un logo.
