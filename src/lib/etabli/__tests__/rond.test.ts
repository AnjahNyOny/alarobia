import { describe, expect, it } from "vitest";
import type { Calque } from "@/lib/creations/creations";
import { FORMES } from "@/lib/creations/dessins";
import type { Boite } from "@/lib/creations/moteur";
import { corde, echelleDansRond, largeurDansRond, PHOTO_PLEINE, reduits, rentrer, sortDuRond } from "../rond";

const boite = (plus: Partial<Boite> = {}): Boite => ({ cx: 50, cy: 50, largeur: 40, hauteur: 20, rotation: 0, ...plus });
const forme = (plus: Partial<Extract<Calque, { type: "forme" }>> = {}): Calque => ({ type: "forme", forme: "carre", couleur: "#111111", taille: 100, x: 50, y: 50, ...plus });
const texte = (plus: Partial<Extract<Calque, { type: "texte" }>> = {}): Calque => ({ type: "texte", texte: "Soa", police: "haute", couleur: "#111111", taille: 20, x: 50, y: 50, ...plus });

describe("rectangle au plus grand dans un rond", () => {
  it("un carré y prend 1/√2 de la largeur ; plus il est haut, plus il est étroit", () => {
    expect(largeurDansRond(1, 1)).toBeCloseTo(70.71, 2);
    expect(largeurDansRond(3 / 4, 1)).toBeCloseTo(80, 5);
    expect(largeurDansRond(4 / 3, 1)).toBeCloseTo(60, 5);
  });
  it("suit une ellipse : un rectangle à ses proportions en prend toujours 1/√2", () => {
    expect(largeurDansRond(2, 2)).toBeCloseTo(70.71, 2);
  });
});

describe("largeur du rond à une hauteur", () => {
  it("entière au milieu pour un trait, plus courte vers le haut et pour un texte plus haut", () => {
    expect(corde(50, 0)).toBe(100);
    expect(corde(20, 0)).toBeCloseTo(80, 5);
    expect(corde(80, 0)).toBeCloseTo(80, 5);
    expect(corde(30, 20)).toBeCloseTo(80, 5);
    expect(corde(0, 10)).toBe(0);
  });
});

describe("réduire un dessin pour qu'il tienne dans le rond", () => {
  it("un carré plein se réduit à 1/√2, un dessin déjà dedans ne bouge pas", () => {
    expect(echelleDansRond([forme()], 1)).toBeCloseTo(Math.SQRT1_2, 5);
    expect(echelleDansRond([forme({ taille: 40 })], 1)).toBe(1);
    expect(echelleDansRond([], 1)).toBe(1);
  });
  it("un cercle plein remplit déjà le rond", () => expect(echelleDansRond([forme({ forme: "cercle" })], 1)).toBeCloseTo(1, 5));
  it("compte la rotation et le décentrage", () => {
    expect(echelleDansRond([forme({ taille: 70, rotation: 45 })], 1)).toBe(1);
    expect(echelleDansRond([forme({ taille: 60, x: 20 })], 1)).toBeLessThan(echelleDansRond([forme({ taille: 60 })], 1));
  });
  it("prend un texte à sa plus grande largeur : le prénom peut changer ensuite", () => {
    expect(echelleDansRond([texte({ largeurMax: 98, taille: 60 })], 1)).toBeLessThan(0.9);
    expect(echelleDansRond([texte({ largeurMax: 50, taille: 60 })], 1)).toBe(1);
    // Couché, sa longueur suit la hauteur.
    expect(echelleDansRond([texte({ largeurMax: 98, taille: 40, rotation: -90 })], 1)).toBeCloseTo(echelleDansRond([texte({ largeurMax: 98, taille: 40 })], 1), 5);
  });
  it("rentre entier ce qui débordait de l'autre zone", () => expect(echelleDansRond([forme({ taille: 200 })], 1)).toBeCloseTo(Math.SQRT1_2 / 2, 5));
  it("un texte, compté au plus large et au plus haut, ne dépasse pas la zone d'où il vient", () => {
    const grand = texte({ taille: 100, largeurMax: 120 });
    expect(echelleDansRond([grand], 1)).toBeCloseTo(Math.SQRT1_2, 5);
    expect(echelleDansRond([grand], 1, [0.6, 0.8])).toBeCloseTo(1, 5);
  });
  it("rapproche du centre et réduit tout du même facteur", () => {
    expect(reduits([texte({ x: 30, y: 90, taille: 20, largeurMax: 60 }), forme()], 0.5)).toMatchObject([{ x: 40, y: 70, taille: 10, largeurMax: 30 }, { x: 50, y: 50, taille: 50 }]);
    expect(reduits([texte()], 0.5)).toMatchObject([{ largeurMax: 49 }]);
  });
});

describe("un texte sorti du rond", () => {
  it("se juge à ses coins, tournés, avec 4 % de tolérance", () => {
    expect(sortDuRond(boite({ largeur: 60, hauteur: 80 }), 100, 100)).toBe(false);
    expect(sortDuRond(boite({ largeur: 64, hauteur: 84 }), 100, 100)).toBe(false);
    expect(sortDuRond(boite({ largeur: 66, hauteur: 88 }), 100, 100)).toBe(true);
    // Au bord d'un carré, mais hors du rond qu'il contient.
    expect(sortDuRond(boite({ cx: 80, cy: 90 }), 100, 100)).toBe(true);
    const long = { largeur: 90, hauteur: 10, cy: 80 };
    expect(sortDuRond(boite(long), 100, 100)).toBe(true);
    expect(sortDuRond(boite({ ...long, rotation: 90, cy: 50 }), 100, 100)).toBe(false);
  });
  it("suit l'ellipse d'une surface qui n'est pas carrée", () => {
    expect(sortDuRond(boite({ cx: 100, cy: 50, largeur: 120, hauteur: 60 }), 200, 100)).toBe(false);
    expect(sortDuRond(boite({ cx: 100, cy: 50, largeur: 120, hauteur: 95 }), 200, 100)).toBe(true);
  });

  const place = (b: Boite, L = 100, H = 100) => {
    const { y, echelle } = rentrer(b, L, H);
    return { y, echelle, b: { ...b, cx: L / 2, cy: (y * H) / 100, largeur: b.largeur * echelle, hauteur: b.hauteur * echelle } };
  };
  it("revient au milieu en largeur sans quitter sa hauteur quand il y tient", () => {
    expect(rentrer(boite({ cx: 95, cy: 70 }), 100, 100)).toEqual({ y: 70, echelle: 1 });
  });
  it("se rapproche du centre juste assez, sans réduire", () => {
    const { y, echelle, b } = place(boite({ cy: 95 }));
    expect(echelle).toBe(1);
    expect(y).toBeGreaterThan(75);
    expect(sortDuRond({ ...b, largeur: b.largeur * 0.999, hauteur: b.hauteur * 0.999 }, 100, 100, 0)).toBe(false);
  });
  it.each([0, 30, 45, 90, -120])("trop grand, tourné de %i° : au centre et réduit, il tient sans tolérance", (rotation) => {
    const { y, echelle, b } = place(boite({ cy: 80, largeur: 130, hauteur: 50, rotation }));
    expect(y).toBe(50);
    expect(echelle).toBeLessThan(1);
    expect(sortDuRond({ ...b, largeur: b.largeur * 0.999, hauteur: b.hauteur * 0.999 }, 100, 100, 0)).toBe(false);
  });
});

it("la photo pleine recouvre tout le rond : le cercle de découpe n'occupe pas tout son carré", () => {
  const rayon = 50 - Number(/^M([\d.]+)/.exec(FORMES.cercle)![1]);
  expect((rayon * PHOTO_PLEINE) / 100).toBeGreaterThanOrEqual(50);
  expect((rayon * (PHOTO_PLEINE - 1)) / 100).toBeLessThan(50);
});
