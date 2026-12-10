"""Convertit un mot en tracés SVG, lettre par lettre, depuis une police variable (instance figée).

usage : from glyphs import word
  glyphs, width, metrics = word("fonts/Archivo.ttf", "alarobia", {"wdth": 125, "wght": 800}, size=200, tracking=-10)
  chaque glyphe : dict(char, x, d)  (d déjà placé : ligne de base à y=0, y vers le bas)
"""
from functools import lru_cache
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen


def _f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


class _Pen(SVGPathPen):
    """Comme SVGPathPen, mais toujours L (jamais H ni V) : les chemins restent faciles à décaler."""
    def _lineTo(self, pt):
        x, y = pt
        self._commands.append(f"L{_f(x)} {_f(y)}")
        self._lastCommand = "L"
        self._lastX, self._lastY = x, y


REMOVE_OVERLAP = False  # vrai : fusionne les contours qui se chevauchent (Bricolage), requis pour le remplissage evenodd (skia-pathops)


@lru_cache(maxsize=None)
def _instance(path, axes_items):
    f = TTFont(path)
    if "fvar" in f:
        if REMOVE_OVERLAP:
            f = instancer.instantiateVariableFont(f, dict(axes_items), overlap=instancer.OverlapMode.REMOVE)
        else:
            f = instancer.instantiateVariableFont(f, dict(axes_items))
    return f


def word(path, text, axes, size=200, tracking=0.0, kern=True):
    f = _instance(path, tuple(sorted(axes.items())))
    upm = f["head"].unitsPerEm
    s = size / upm
    gs = f.getGlyphSet()
    cmap = f.getBestCmap()
    hmtx = f["hmtx"]
    out, x = [], 0.0
    for ch in text:
        if ch == " ":
            x += hmtx[cmap[32]][0] * s + tracking
            continue
        g = cmap[ord(ch)]
        pen = _Pen(gs, ntos=_f)
        tp = TransformPen(pen, (s, 0, 0, -s, x, 0))
        gs[g].draw(tp)
        out.append({"char": ch, "x": x, "adv": hmtx[g][0] * s, "d": pen.getCommands()})
        x += hmtx[g][0] * s + tracking
    os2 = f["OS/2"]
    metrics = {"xheight": os2.sxHeight * s, "cap": os2.sCapHeight * s, "asc": f["hhea"].ascent * s, "desc": f["hhea"].descent * s}
    return out, x - tracking, metrics
