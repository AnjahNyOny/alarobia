import { describe, expect, it } from "vitest";
import { chasse, LARGEURS, remplir } from "../mot";

describe("chasse", () => {
  it("additionne les chasses d'Archivo et l'approche de chaque lettre", () => {
    // « A » : 746 millièmes à 100 % ; « i » : 288.
    expect(chasse("Ai", 100)).toBeCloseTo(0.746 + 0.288 - 2 * 0.035, 5);
  });

  it("donne à une lettre accentuée la chasse de sa lettre de base", () => {
    expect(chasse("Éloïse", 80)).toBeCloseTo(chasse("Eloise", 80), 10);
  });

  it("compte un caractère absent de la police comme une lettre très large, une seule fois par caractère", () => {
    expect(chasse("🎁", 100)).toBeGreaterThan(chasse("W", 100));
    expect(chasse("🎁", 100)).toBeLessThan(1.5);
  });
});

describe("remplir", () => {
  it("écrit un mot court à pleine largeur, dans la limite de hauteur", () => {
    expect(remplir("Jo", 100, 40)).toEqual({ largeur: 100, corps: 47.2 });
  });

  it("resserre un mot long pour qu'il gagne en hauteur", () => {
    const { largeur, corps } = remplir("Voahirana", 100, 41.6);
    expect(largeur).toBeLessThan(100);
    expect(corps).toBeGreaterThan(100 / chasse("Voahirana", 100));
  });

  it("ne resserre d'un cran que si le corps y gagne plus de 12 %", () => {
    for (const mot of ["Miora", "alarobia", "Tahina", "Andrianampoinimerina"]) {
      let retenu = { largeur: 0, corps: 0 };
      for (const largeur of LARGEURS) {
        const corps = Math.min(40 * 1.18, 100 / chasse(mot, largeur));
        if (corps > retenu.corps * 1.12) retenu = { largeur, corps };
      }
      const obtenu = remplir(mot, 100, 40);
      expect(obtenu.largeur).toBe(retenu.largeur);
      expect(obtenu.corps).toBeCloseTo(retenu.corps, 1);
    }
  });

  it("ne déborde jamais de la boîte", () => {
    for (const mot of ["Jo", "Miora", "Voahirana", "WWWWWWWWWWWWWWWW", "Hery & Soa", "Éloïse"]) {
      const { largeur, corps } = remplir(mot, 100, 41.6);
      expect(corps * chasse(mot, largeur)).toBeLessThanOrEqual(100);
    }
  });

  it("reste un nombre utilisable pour un mot vide", () => {
    expect(remplir("", 100, 40)).toEqual({ largeur: 100, corps: 47.2 });
  });
});
