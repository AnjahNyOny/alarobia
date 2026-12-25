import { describe, expect, it } from "vitest";
import { fondUni, opaqueBounds, removeSolidBackgroundPixels } from "../detourage";

describe("removeSolidBackgroundPixels", () => {
  it("efface un fond blanc connecté aux bords et conserve le sujet coloré au centre (ainsi qu'un îlot blanc fermé à l'intérieur)", () => {
    const w = 12;
    const h = 12;
    const rgba = new Uint8ClampedArray(w * h * 4);
    // Tout blanc au départ
    for (let i = 0; i < w * h; i++) {
      rgba[i * 4] = 255;
      rgba[i * 4 + 1] = 255;
      rgba[i * 4 + 2] = 255;
      rgba[i * 4 + 3] = 255;
    }
    // Carré rouge (3..8, 3..8) avec un trou blanc fermé (5..6, 5..6)
    for (let y = 3; y <= 8; y++) {
      for (let x = 3; x <= 8; x++) {
        const insideHole = x >= 5 && x <= 6 && y >= 5 && y <= 6;
        if (insideHole) continue;
        const o = (y * w + x) * 4;
        rgba[o] = 180;
        rgba[o + 1] = 30;
        rgba[o + 2] = 20;
      }
    }

    const res = removeSolidBackgroundPixels(rgba, w, h, 30);
    // Coin (0,0) effacé
    expect(res[3]).toBe(0);
    // Sujet rouge (4,4) conservé opaque
    expect(res[(4 * w + 4) * 4 + 3]).toBe(255);
    // Îlot blanc fermé (5,5) conservé (non connecté aux bords)
    expect(res[(5 * w + 5) * 4 + 3]).toBe(255);

    const bounds = opaqueBounds(res, w, h, 0);
    expect(bounds).toEqual({ x: 3, y: 3, width: 6, height: 6 });
  });
});

describe("fondUni", () => {
  const image = (couleur: (x: number, y: number) => number, cote = 40) => {
    const rgba = new Uint8ClampedArray(cote * cote * 4);
    for (let i = 0; i < cote * cote; i++) {
      const v = couleur(i % cote, Math.floor(i / cote));
      rgba.set([v, v, v, 255], i * 4);
    }
    return fondUni(rgba, cote, cote);
  };

  it("reconnaît un sujet posé sur un fond uni, même s'il touche un peu le bord", () => {
    expect(image((x, y) => (x > 10 && x < 30 && y > 10 && y < 30 ? 20 : 250))).toBe(true);
    expect(image((x, y) => (x > 18 && x < 23 && y > 10 ? 20 : 250 - (x % 3)))).toBe(true);
  });

  it("refuse une vraie photo, dont le bord change de couleur", () => {
    expect(image((x, y) => ((x * 7 + y * 13) % 256))).toBe(false);
    expect(image((_, y) => (y < 20 ? 220 : 60))).toBe(false);
  });
});
