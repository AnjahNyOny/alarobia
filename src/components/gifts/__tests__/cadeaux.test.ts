import { describe, expect, it } from "vitest";
import { produitsParObjet } from "@/lib/home";
import { ligneProduit } from "@/test/produit";
import { cadeauxEnVente } from "../cadeaux";

const produit = (slug: string, customTemplate: string, priceCents: number) => ligneProduit(slug, customTemplate, { priceCents });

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
  it("montre un coussin qui ne se tresse pas avec un dessin imprimé", () => {
    const [neny] = cadeauxEnVente(produitsParObjet([produit("coussin", "cushion", 3_200_000)]));
    expect(neny.objets[0]).toMatchObject({ objet: "coussin", creation: "tiako", couleur: undefined });
  });
  it("est vide quand rien n'est en vente", () => {
    expect(cadeauxEnVente({})).toEqual([]);
  });
});
