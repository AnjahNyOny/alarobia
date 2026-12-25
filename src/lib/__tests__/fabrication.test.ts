import { describe, expect, it } from "vitest";
import { aFabriquerPour, datePromise, joursDeFabrication, plusLong, techniquesDe } from "../fabrication";

const texte = { type: "texte", texte: "Miora", police: "enseigne", couleur: "#111111", taille: 50, x: 50, y: 50 };
const creation = (o: object = {}) => JSON.stringify({ couleur: "blanc", tressage: null, devant: { calques: [texte], broderie: false }, dos: { calques: [], broderie: false }, ...o });

const produit = {
  customTemplate: "cap", customSurchargeCents: 0, customPrint: true, customPrintMinDays: 1, customPrintMaxDays: 1,
  customEmbroidery: true, customEmbroideryCents: 500_000, customEmbroideryMinDays: 2, customEmbroideryMaxDays: 3, customThreadAreaCm2: 100, customThreadColors: 3, customThreadAreaCents: 0, customThreadColorCents: 0,
  customWeaving: false, customWeavingCents: null, customWeavingMinDays: 2, customWeavingMaxDays: 2,
};
const jours = (minDays: number, maxDays: number) => ({ fabrication: { minDays, maxDays } });

describe("techniquesDe", () => {
  it("rien sans personnalisation, l'impression pour l'ancien format", () => {
    expect(techniquesDe(null)).toEqual([]);
    expect(techniquesDe({ format: 1, data: null })).toEqual(["impression"]);
  });
  it("lit les techniques d'une création de L'établi", () => {
    expect(techniquesDe({ format: 2, data: creation({ devant: { calques: [texte], broderie: true } }) })).toEqual(["broderie"]);
    expect(techniquesDe({ format: 2, data: creation() })).toEqual(["impression"]);
  });
  it("une création illisible compte comme une impression", () => {
    expect(techniquesDe({ format: 2, data: "{" })).toEqual(["impression"]);
    expect(techniquesDe({ format: 2, data: null })).toEqual(["impression"]);
  });
});

describe("joursDeFabrication", () => {
  it("prend les jours réglés par le vendeur", () => {
    expect(joursDeFabrication(produit, null)).toEqual({ minDays: 0, maxDays: 0 });
    expect(joursDeFabrication(produit, { format: 1, data: null })).toEqual({ minDays: 1, maxDays: 1 });
    expect(joursDeFabrication(produit, { format: 2, data: creation({ devant: { calques: [texte], broderie: true } }) })).toEqual({ minDays: 2, maxDays: 3 });
  });
});

describe("la date promise", () => {
  const jeudi = new Date(2026, 11, 24);
  it("compte l'objet le plus long, puis la livraison, sans les dimanches", () => {
    // Vendredi, samedi, lundi pour fabriquer, mardi et mercredi pour livrer.
    expect(datePromise(jeudi, [jours(1, 1), jours(2, 3)], { minDays: 1, maxDays: 2 })).toEqual(new Date(2026, 11, 30));
  });
  it("sans rien à fabriquer, seulement la livraison", () => {
    expect(datePromise(jeudi, [jours(0, 0)], { minDays: 1, maxDays: 2 })).toEqual(new Date(2026, 11, 26));
    expect(plusLong([jours(0, 0)])).toBeNull();
    expect(aFabriquerPour(jeudi, { minDays: 0, maxDays: 0 })).toBeNull();
  });
  it("fixe le jour de fin de fabrication", () => {
    expect(aFabriquerPour(jeudi, { minDays: 2, maxDays: 3 })).toEqual(new Date(2026, 11, 28));
  });
});
