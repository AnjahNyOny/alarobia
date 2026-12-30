import { describe, expect, it } from "vitest";
import { CLES_UNIVERS, UNIVERS, type CleUnivers } from "@/lib/creations/univers";
import { motsDeDepart, poseUnivers, seLitSur } from "../univers";

describe("mots de départ d'un design", () => {
  it("part du prénom, et des autres mots du dessin", () => {
    expect(motsDeDepart("roman-kraken", "Rivo", 40)).toEqual(["CAPITAINE Rivo"]);
    expect(motsDeDepart("jeu-versus", "Hery", 40)).toEqual(["Hery", "LUNDI"]);
  });
  it("garde le prénom entier quand la formule ne tient pas", () => {
    expect(motsDeDepart("roman-kraken", "Fanomezantsoa", 20)).toEqual(["Fanomezantsoa"]);
    expect(motsDeDepart("roman-kraken", "Fanomezantsoa", 6)).toEqual(["Fanome"]);
  });
  it("prend un prénom long sans le couper sur tous les designs", () => {
    for (const cle of CLES_UNIVERS) expect(motsDeDepart(cle, "Fanomezantsoa", 24)[0], cle).toContain("Fanomezantsoa");
  });
});

describe("pose d'un design dans la zone", () => {
  it("le montre entier, au plus grand", () => {
    expect(poseUnivers("jeu-versus", 2, false)).toMatchObject({ taille: 100, x: 50 });
    expect(poseUnivers("pays-rio", 1, false)).toMatchObject({ taille: 38, y: 50 });
  });
  it("monte un peu un dessin plus court que la zone, sans le sortir", () => {
    const { y } = poseUnivers("jeu-versus", 2, false);
    expect(y).toBeLessThan(50);
    expect(y).toBeGreaterThan(21);
  });
  it("pose le logo de société sur le cœur d'un vêtement, en grand ailleurs", () => {
    expect(poseUnivers("societe-polo", 1.4, true).taille).toBeLessThan(40);
    expect(poseUnivers("societe-polo", 1.4, false).taille).toBe(100);
  });
  // Haut, presque carré, large.
  it.each(["pays-rio", "serie-saison", "societe-polo"] as const)("%s tient entier dans un rond, au plus grand et au milieu", (cle) => {
    const r = UNIVERS[cle].H / UNIVERS[cle].L;
    const { x, y, taille } = poseUnivers(cle, 1, false, true);
    expect([x, y]).toEqual([50, 50]);
    const coin = (largeur: number) => Math.hypot(largeur / 100, (largeur * r) / 100);
    expect(coin(taille)).toBeLessThanOrEqual(1);
    expect(coin(taille + 1)).toBeGreaterThan(1);
  });
});

describe("couleur de l'objet", () => {
  const lit = (cle: CleUnivers, couleur: string) => seLitSur(cle, couleur);
  it("sait sur quelle couleur un design se lit", () => {
    expect(lit("manga-regards", "#ffffff")).toBe(false);
    expect(lit("manga-regards", "#1b1b1b")).toBe(true);
    expect(lit("anime-heroine", "#1b1b1b")).toBe(false);
    expect(lit("jeu-rpg", "#ffffff")).toBe(true);
  });
  it.each(CLES_UNIVERS)("%s se lit sur le tissu de sa maquette", (cle) => expect(lit(cle, UNIVERS[cle].tissu)).toBe(true));
});
