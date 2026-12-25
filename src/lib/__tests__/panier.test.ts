import { describe, expect, it } from "vitest";
import { imageFabriquee } from "../creations/images";
import { PRENOM_DEFAUT } from "../creations/prenom";
import { aProposer, motDuPanier, quiRetient, SUGGESTIONS } from "../panier";

describe("motDuPanier", () => {
  it("prend le prénom du compte", () => {
    expect(motDuPanier("Hery Rakotomalala", ["Miora"])).toBe("Hery");
  });
  it("sans compte, prend le premier texte du panier s'il tient en un mot", () => {
    expect(motDuPanier(undefined, [" Miora ", "Soa"])).toBe("Miora");
    expect(motDuPanier(undefined, ["Direction la plage", "Soa"])).toBeUndefined();
    expect(motDuPanier(undefined, [])).toBeUndefined();
  });
  it("n'écrit pas un mot trop long pour le harona", () => {
    expect(motDuPanier("Andriamampianinarivelo", [])).toBeUndefined();
    expect(motDuPanier("Andriamampianinarivelo Hery", ["Soa"])).toBe("Soa");
    expect(motDuPanier(undefined, ["Andriamampianinarivelo"])).toBeUndefined();
  });
});

describe("quiRetient", () => {
  const article = (nom: string, minDays: number, maxDays: number) => ({ nom, fabrication: { minDays, maxDays } });
  const cafe = article("café", 0, 0);
  const tasse = article("tasse", 1, 1);
  const casquette = article("casquette", 2, 3);
  it("désigne l'article que les autres attendent", () => {
    expect(quiRetient([tasse, casquette, cafe])).toBe(casquette);
    expect(quiRetient([cafe, tasse])).toBe(tasse);
  });
  it("personne quand rien n'attend : un seul article, rien à fabriquer, ou le même temps pour tous", () => {
    expect(quiRetient([casquette])).toBeNull();
    expect(quiRetient([cafe, cafe])).toBeNull();
    expect(quiRetient([tasse, { ...tasse }])).toBeNull();
  });
});

describe("aProposer", () => {
  const produit = (customTemplate: string, o: object = {}) => ({
    id: customTemplate, slug: customTemplate, name: customTemplate, priceCents: 1_000_000, stock: 5, featured: false, createdAt: new Date(0),
    customTemplate, customColors: "", customTextMax: 20, customImage: true, customSurchargeCents: 200_000, ...o,
  });
  const tous = ["cushion", "totebag", "bottle", "phonecase", "cap", "mug", "tshirt", "babybody"].map((m) => produit(m));

  it("propose quatre objets au plus, avec leur prix personnalisé", () => {
    const quatre = aProposer(tous, []);
    expect(quatre).toHaveLength(4);
    expect(quatre.find((o) => o.objet === "tote")?.prixCents).toBe(1_200_000);
  });
  it("laisse de côté ce qui est déjà au panier", () => {
    expect(aProposer(tous, ["cushion", "totebag"]).map((o) => o.produit.customTemplate)).not.toEqual(expect.arrayContaining(["cushion"]));
    expect(aProposer(tous, ["cushion", "totebag"])).toHaveLength(4);
  });
  it("ne propose que ce qui est en vente et en stock", () => {
    expect(aProposer([produit("mug"), produit("cap", { stock: 0 }), produit("candle")], []).map((o) => o.objet)).toEqual(["tasse"]);
    expect(aProposer([], [])).toEqual([]);
  });
  it("chaque création a son image au prénom par défaut", () => {
    for (const s of SUGGESTIONS) expect(imageFabriquee(s.objet, s.creation, PRENOM_DEFAUT, "couleur" in s ? s.couleur : undefined)).not.toBeNull();
  });
});
