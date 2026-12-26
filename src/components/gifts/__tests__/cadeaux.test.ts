import { describe, expect, it } from "vitest";
import { produitsParObjet, type ProduitPersonnalisable } from "@/lib/home";
import { cadeauxEnVente } from "../cadeaux";

const produit = (slug: string, customTemplate: string, priceCents: number): ProduitPersonnalisable => ({
  id: slug, slug, name: slug, priceCents, stock: 5, featured: false, createdAt: new Date("2026-10-01T00:00:00Z"),
  customTemplate, customColors: "blanc", customTextMax: 20, customImage: true, customSurchargeCents: 300_000,
});

describe("cadeauxEnVente", () => {
  it("ne garde que les objets en vente, additionne leurs prix et masque un harona vide", () => {
    const cadeaux = cadeauxEnVente(produitsParObjet([produit("tasse", "mug", 1_200_000), produit("coussin", "cushion", 3_200_000)]));
    // Zoky n'a ni T-shirt ni gourde.
    expect(cadeaux.map((c) => [c.nom, c.objets.map((o) => o.produit.slug), c.totalCents])).toEqual([
      ["Neny", ["coussin", "tasse"], 5_000_000],
      ["Dada", ["tasse"], 1_500_000],
      ["Bebe", ["coussin", "tasse"], 5_000_000],
    ]);
  });
  it("est vide quand rien n'est en vente", () => {
    expect(cadeauxEnVente({})).toEqual([]);
  });
});
