import { describe, expect, it } from "vitest";
import { produitEtabli, type LigneProduit } from "../etabli/produit";
import { ajouterGeste, broderieCachee, compterFiltres, dansFiltre, prixBoutique, stockAffiche, type Geste } from "../liste-produits";

const cellule = (label: string, color: string, stock: number) => ({ id: `${label}${color}`, label, color, stock });
const produit = (p: Partial<LigneProduit & { status: string }> = {}) => ({
  id: "p", slug: "p", name: "P", status: "ACTIVE", priceCents: 2_500_000, stock: 50,
  customTemplate: "tshirt", customColors: "blanc", customTextMax: 20, customImage: true, customSurchargeCents: 500_000, customImageSurchargeCents: 0,
  customPrint: true, customPrintMinDays: 1, customPrintMaxDays: 1,
  customEmbroidery: true, customEmbroideryCents: 1_000_000, customEmbroideryMinDays: 2, customEmbroideryMaxDays: 3,
  customThreadAreaCm2: 100, customThreadColors: 3, customThreadAreaCents: 0, customThreadColorCents: 0,
  customWeaving: false, customWeavingCents: null, customWeavingMinDays: 2, customWeavingMaxDays: 2,
  variants: [], printAreas: [{ label: "", widthMm: 280, heightMm: 350 }],
  ...p,
});

describe("filtres de la liste", () => {
  it("un produit archivé ne sort que dans ses archives", () => {
    const p = produit({ status: "ARCHIVED", stock: 0 });
    expect(dansFiltre(p, "archive")).toBe(true);
    for (const f of ["tout", "perso", "marche", "bas", "brouillon"] as const) expect(dansFiltre(p, f)).toBe(false);
  });

  it("bientôt épuisé : le total, ou le total d'une seule taille, toutes couleurs réunies", () => {
    expect(dansFiltre(produit({ stock: 5 }), "bas")).toBe(true);
    expect(dansFiltre(produit({ stock: 6 }), "bas")).toBe(false);
    expect(dansFiltre(produit({ stock: 43, variants: [cellule("M", "", 40), cellule("XL", "", 3)] }), "bas")).toBe(true);
    expect(dansFiltre(produit({ stock: 46, variants: [cellule("M", "", 40), cellule("XL", "blanc", 3), cellule("XL", "noir", 3)] }), "bas")).toBe(false);
    // Une couleur basse s'écrit sur la ligne, elle ne met pas l'objet parmi les bientôt épuisés.
    expect(dansFiltre(produit({ stock: 40, variants: [cellule("", "blanc", 40), cellule("", "noir", 0)] }), "bas")).toBe(false);
  });

  it("compte chaque filtre", () => {
    const liste = [produit(), produit({ customTemplate: "", stock: 2 }), produit({ status: "DRAFT" }), produit({ status: "ARCHIVED" })];
    expect(compterFiltres(liste)).toEqual({ tout: 3, perso: 2, marche: 1, bas: 1, brouillon: 1, archive: 1 });
  });
});

describe("prixBoutique", () => {
  it("imprimé, avec le prix de départ de la broderie", () => {
    expect(prixBoutique(produit())).toEqual({ cents: 3_000_000, technique: "impression", brodeCents: 3_500_000 });
  });
  it("une broderie que le client ne voit pas n'a pas de prix", () => {
    expect(prixBoutique(produit({ printAreas: [] }))).toEqual({ cents: 3_000_000, technique: "impression", brodeCents: null });
  });
  it("sans impression, le prix de la technique proposée", () => {
    expect(prixBoutique(produit({ customPrint: false }))).toEqual({ cents: 3_500_000, technique: "broderie", brodeCents: null });
    expect(prixBoutique(produit({ customPrint: false, customEmbroidery: false, customWeaving: true }))).toEqual({ cents: 3_000_000, technique: "tressage", brodeCents: null });
  });
  it("un objet vendu tel quel garde son prix", () => {
    expect(prixBoutique(produit({ customTemplate: "" }))).toEqual({ cents: 2_500_000, technique: null, brodeCents: null });
  });
});

describe("broderieCachee", () => {
  const tailles = ["M", "XL", "XXL"].map((l) => cellule(l, "", 3));
  const area = (label: string) => ({ label, widthMm: 280, heightMm: 350 });
  it("nomme les tailles à mesurer", () => {
    expect(broderieCachee(produit({ variants: tailles, printAreas: [area("M")] }))).toEqual(["XL", "XXL"]);
    expect(broderieCachee(produit({ printAreas: [] }))).toEqual([""]);
  });
  it("rien à dire quand la broderie est coupée ou que l'objet ne se brode pas", () => {
    expect(broderieCachee(produit({ customEmbroidery: false, printAreas: [] }))).toEqual([]);
    expect(broderieCachee(produit({ customTemplate: "mug", printAreas: [] }))).toEqual([]);
  });
  it("suit exactement ce que L'établi propose", () => {
    for (const printAreas of [[], [area("M")], [area("")], ["M", "XL", "XXL"].map(area)])
      for (const variants of [[], tailles]) {
        const p = produit({ variants, printAreas });
        expect(broderieCachee(p).length === 0).toBe(produitEtabli(p)!.techniques.broderie !== null);
      }
  });
});

describe("gestes en attente sur une case", () => {
  const geste = (g: Partial<Geste>) => ({ cle: "a", delta: 0, ...g }) as Geste;
  it("des clics rapides ne font qu'un envoi", () => {
    const file = [1, 1, -1].reduce<Geste[]>((f, delta) => ajouterGeste(f, geste({ delta }), false), []);
    expect(file).toEqual([{ cle: "a", delta: 1 }]);
  });
  it("un clic ne se joint pas à l'envoi déjà parti, ni à celui d'une autre case", () => {
    expect(ajouterGeste([geste({ delta: 1 })], geste({ delta: 1 }), true)).toHaveLength(2);
    expect(ajouterGeste([geste({ delta: 1 })], geste({ cle: "b", delta: 1 }), false)).toHaveLength(2);
  });
  it("affiche le stock tel qu'il sera, jamais sous zéro", () => {
    expect(stockAffiche(3, [geste({ delta: -5 }), geste({ delta: 2 })], "a")).toBe(2);
    expect(stockAffiche(3, [geste({ delta: 1 }), { cle: "a", stock: 20, avant: 4 }, geste({ delta: 1 }), geste({ cle: "b", delta: 9 })], "a")).toBe(21);
  });
  it("des clics groupés passent le plancher comme un par un", () => {
    // 1 en stock : trois « moins » puis un « plus » donnent 1, pas 0.
    const file = [-1, -1, -1, 1].reduce<Geste[]>((f, delta) => (delta < 0 && stockAffiche(1, f, "a") === 0 ? f : ajouterGeste(f, geste({ delta }), false)), []);
    expect(stockAffiche(1, file, "a")).toBe(1);
  });
});
