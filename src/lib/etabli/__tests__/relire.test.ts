import { describe, expect, it } from "vitest";
import type { LigneProduit } from "../produit";
import { produitEtabli } from "../produit";
import { relireCreation } from "../relire";

const ligne: LigneProduit = {
  id: "p", slug: "t-shirt", name: "T-shirt", priceCents: 100_000, stock: 5,
  customTemplate: "tshirt", customColors: "blanc,jaune", customTextMax: 20, customImage: true, customImageSurchargeCents: 0, customSurchargeCents: 0,
  customPrint: true, customPrintMinDays: 1, customPrintMaxDays: 1,
  customEmbroidery: true, customEmbroideryCents: 500_000, customEmbroideryMinDays: 2, customEmbroideryMaxDays: 3, customThreadAreaCm2: 100, customThreadColors: 3, customThreadAreaCents: 200_000, customThreadColorCents: 100_000,
  customWeaving: false, customWeavingCents: null, customWeavingMinDays: 2, customWeavingMaxDays: 2,
  variants: [], printAreas: [],
};
const coeur = { type: "forme", forme: "coeur", couleur: "#f0378f", taille: 20, x: 20, y: 20 };
const brut = (plus = {}) => ({ couleur: "blanc", devant: { calques: [coeur] }, dos: { calques: [] }, ...plus });
const relire = (creation: unknown, plus: Partial<LigneProduit> = {}) => {
  const lue = relireCreation(produitEtabli({ ...ligne, ...plus })!, creation);
  return lue.ok ? "ok" : lue.erreur;
};

describe("relireCreation", () => {
  it("accepte une création que le produit permet", () => expect(relire(brut())).toBe("ok"));
  it("refuse une couleur que le produit ne propose pas", () => expect(relire(brut({ couleur: "noir" }))).toBe("couleur"));
  it("ne propose que les couleurs du stock quand il est suivi par couleur", () => {
    const variants = [{ id: "v", label: "", color: "noir", stock: 1 }];
    expect(relire(brut({ couleur: "noir" }), { variants })).toBe("ok");
    expect(relire(brut(), { variants })).toBe("couleur");
  });
  it("refuse un dos sur un objet qui n'en a pas", () => {
    const dos = brut({ dos: { calques: [coeur] } });
    expect(relire(dos)).toBe("ok");
    expect(relire(dos, { customTemplate: "mug" })).toBe("dos");
  });
  it("refuse une broderie tant que la surface n'est pas mesurée", () => {
    const brode = brut({ devant: { calques: [coeur], broderie: true } });
    expect(relire(brode)).toBe("technique");
    expect(relire(brode, { printAreas: [{ label: "", widthMm: 300, heightMm: 400 }] })).toBe("ok");
  });
});
