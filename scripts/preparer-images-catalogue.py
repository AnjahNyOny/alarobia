#!/usr/bin/env python3
"""
Homogénéise les photos studio du catalogue personnalisable Alarobia :
- recadrage carré 960×960 JPEG progressif optimisé (~25-60 ko) ;
- harmonisation douce du fond studio sur #f0efea (identique à tshirt-front.jpg) ;
- extraction optionnelle du contour `body` + polygone `silhouette` en coordonnées 0..100
  pour calibrer `src/lib/customizer/mockup.ts`.

Exemples :
  python3 scripts/preparer-images-catalogue.py prep source.png public/mockups/bottle-front.jpg
  python3 scripts/preparer-images-catalogue.py prep source.png public/mockups/bottle-back.jpg --mirror
  python3 scripts/preparer-images-catalogue.py contour public/mockups/bottle-front.jpg 10
"""
import json
import math
import os
import sys
from collections import deque
from PIL import Image, ImageDraw, ImageOps

TARGET_SIZE = 960
TARGET_BG = (240, 239, 234)  # #f0efea


def corner_bg(im: Image.Image):
    w, h = im.size
    pts = [
        (5, 5), (w - 6, 5), (5, h - 6), (w - 6, h - 6),
        (w // 2, 5), (w // 2, h - 6), (5, h // 2), (w - 6, h // 2),
    ]
    rs, gs, bs = [], [], []
    for x, y in pts:
        r, g, b = im.getpixel((x, y))
        rs.append(r); gs.append(g); bs.append(b)
    rs.sort(); gs.sort(); bs.sort()
    m = len(rs) // 2
    return (rs[m], gs[m], bs[m])


def prepare_square_jpeg(src_path: str, dst_path: str, mirror: bool = False, match_bg: bool = True):
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    if w != h:
        side = min(w, h)
        left = (w - side) // 2
        top = (h - side) // 2
        im = im.crop((left, top, left + side, top + side))
    im = im.resize((TARGET_SIZE, TARGET_SIZE), Image.Resampling.LANCZOS)
    if mirror:
        im = ImageOps.mirror(im)

    if match_bg:
        bg = corner_bg(im)
        dr = max(-22, min(22, TARGET_BG[0] - bg[0]))
        dg = max(-22, min(22, TARGET_BG[1] - bg[1]))
        db = max(-22, min(22, TARGET_BG[2] - bg[2]))
        if abs(dr) > 2 or abs(dg) > 2 or abs(db) > 2:
            px = im.load()
            for y in range(TARGET_SIZE):
                for x in range(TARGET_SIZE):
                    r, g, b = px[x, y]
                    dist = math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2)
                    if dist < 26:
                        t = max(0.0, 1.0 - dist / 26.0)
                        px[x, y] = (
                            max(0, min(255, int(round(r + dr * t)))),
                            max(0, min(255, int(round(g + dg * t)))),
                            max(0, min(255, int(round(b + db * t)))),
                        )

    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    im.save(dst_path, "JPEG", quality=85, optimize=True, progressive=True)
    size_kb = os.path.getsize(dst_path) / 1024
    print(f"OK {dst_path} ({size_kb:.1f} KB, bg={corner_bg(im)})")


def extract_contour(img_path: str, threshold: float = 10.0, rows: int = 12):
    S = 200
    im = Image.open(img_path).convert("RGB").resize((S, S), Image.Resampling.BILINEAR)
    bg = corner_bg(im)
    px = im.load()

    def is_bg_color(x, y):
        r, g, b = px[x, y]
        return math.sqrt((r - bg[0]) ** 2 + (g - bg[1]) ** 2 + (b - bg[2]) ** 2) < threshold

    visited = [[False] * S for _ in range(S)]
    q = deque()
    for i in range(S):
        for x, y in [(i, 0), (i, S - 1), (0, i), (S - 1, i)]:
            if not visited[y][x] and is_bg_color(x, y):
                visited[y][x] = True
                q.append((x, y))

    while q:
        x, y = q.popleft()
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < S and 0 <= ny < S and not visited[ny][nx] and is_bg_color(nx, ny):
                visited[ny][nx] = True
                q.append((nx, ny))

    fg = [(x, y) for y in range(S) for x in range(S) if not visited[y][x]]
    if not fg:
        return None
    xs = [p[0] for p in fg]
    ys = [p[1] for p in fg]
    min_x, max_x = min(xs), max(xs)
    min_y, max_y = min(ys), max(ys)

    left_pts, right_pts = [], []
    for i in range(rows + 1):
        y = min_y + int(round((max_y - min_y) * (i / rows)))
        row_xs = [x for x in range(min_x, max_x + 1) if not visited[y][x]]
        if row_xs:
            left_pts.append([round(row_xs[0] * 100 / S, 1), round(y * 100 / S, 1)])
            right_pts.append([round(row_xs[-1] * 100 / S, 1), round(y * 100 / S, 1)])

    return {
        "body": {
            "x": round(min_x * 100 / S, 1),
            "y": round(min_y * 100 / S, 1),
            "width": round((max_x - min_x) * 100 / S, 1),
            "height": round((max_y - min_y) * 100 / S, 1),
        },
        "silhouette": right_pts + list(reversed(left_pts)),
    }


def draw_debug(img_path: str, out_path: str, poly, zone=None):
    im = Image.open(img_path).convert("RGB")
    w, h = im.size
    draw = ImageDraw.Draw(im)
    if poly:
        draw.polygon([(x * w / 100, y * h / 100) for x, y in poly], outline=(0, 90, 255), width=3)
    if zone:
        x0, y0 = zone["x"] * w / 100, zone["y"] * h / 100
        x1, y1 = (zone["x"] + zone["width"]) * w / 100, (zone["y"] + zone["height"]) * h / 100
        draw.rectangle([x0, y0, x1, y1], outline=(230, 30, 30), width=4)
    im.save(out_path, "JPEG", quality=82)


if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: preparer-images-catalogue.py prep <src> <dst> [--mirror] | contour <img.jpg> [threshold]")
        sys.exit(1)
    cmd = sys.argv[1]
    if cmd == "prep":
        prepare_square_jpeg(sys.argv[2], sys.argv[3], mirror="--mirror" in sys.argv)
    elif cmd == "contour":
        thr = float(sys.argv[3]) if len(sys.argv) > 3 else 10.0
        print(json.dumps(extract_contour(sys.argv[2], threshold=thr)))
