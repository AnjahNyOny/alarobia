import { describe, expect, it } from "vitest";
import { CADRE_HARONA } from "../harona";
import { PANIER } from "../panier";

/** Les points d'un tracé en M, L et Q (coordonnées absolues). */
const points = (d: string) => {
  const n = d.match(/-?\d+(\.\d+)?/g)!.map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[2 * i], y: n[2 * i + 1] }));
};

describe("panier des pages", () => {
  it("tient dans le cadre du logo : rien n'est coupé par la vue", () => {
    for (const d of [PANIER.corps, PANIER.dedans]) {
      for (const { x, y } of points(d)) {
        expect(x).toBeGreaterThanOrEqual(CADRE_HARONA.x);
        expect(x).toBeLessThanOrEqual(CADRE_HARONA.x + CADRE_HARONA.largeur);
        expect(y).toBeGreaterThanOrEqual(CADRE_HARONA.y);
      }
    }
  });

  it("est symétrique : silhouette centrée, tressage d'un seul côté de l'axe", () => {
    const xs = points(PANIER.corps).map((p) => p.x);
    expect(Math.min(...xs) + Math.max(...xs)).toBeCloseTo(256, 0);
    expect(Math.min(...points(PANIER.losanges + PANIER.losangesVifs).map((p) => p.x))).toBeGreaterThan(128);
  });

  it("a sept pointes à l'avant, les plus hautes sur les côtés", () => {
    const bord = points(PANIER.corps).slice(0, 15);
    const pointes = bord.filter((p, i) => i > 0 && i < 14 && p.y < bord[i - 1].y && p.y < bord[i + 1].y);
    expect(pointes).toHaveLength(7);
    expect(pointes[0].y).toBeLessThan(pointes[3].y);
  });
});
