import { describe, expect, it } from "vitest";
import { tailleImpression } from "../impression";

describe("taille du fichier d'impression", () => {
  it("donne 150 points par pouce au moins à la surface mesurée", () => {
    const { largeur, hauteur } = tailleImpression({ widthMm: 300, heightMm: 410 }, 2);
    expect(hauteur).toBe(Math.ceil((410 / 25.4) * 150));
    expect(largeur / (300 / 25.4)).toBeGreaterThanOrEqual(149.9);
  });

  it("garde le grand côté entre 1600 et 4096 pixels, aux proportions de la surface", () => {
    expect(tailleImpression({ widthMm: 80, heightMm: 60 }, 1)).toEqual({ largeur: 1600, hauteur: 1200 });
    expect(tailleImpression({ widthMm: 900, heightMm: 450 }, 1)).toEqual({ largeur: 4096, hauteur: 2048 });
  });

  it("sans surface mesurée, prend les proportions de la photo", () => {
    expect(tailleImpression(null, 0.5)).toEqual({ largeur: 2400, hauteur: 1200 });
    expect(tailleImpression(null, 2)).toEqual({ largeur: 1200, hauteur: 2400 });
  });
});
