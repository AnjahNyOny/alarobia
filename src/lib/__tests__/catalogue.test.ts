import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../customization";
import { CREATIONS } from "../creations/creations";
import { imageFabriquee } from "../creations/images";
import { CREATIONS_BOUTIQUE, estVitrine, groupeDe, GROUPES, OCCASIONS, rangerVitrine } from "../catalogue";
import type { ProduitPersonnalisable } from "../home";

const produit = (slug: string, customTemplate: string, plus: Partial<ProduitPersonnalisable> = {}): ProduitPersonnalisable => ({
  id: slug,
  slug,
  name: slug,
  priceCents: 1_000_000,
  stock: 5,
  featured: false,
  createdAt: new Date("2026-10-01T00:00:00Z"),
  customTemplate,
  customColors: "blanc",
  customTextMax: 20,
  customImage: true,
  customSurchargeCents: 300_000,
  ...plus,
});

describe("groupeDe", () => {
  it.each(TEMPLATES)("range le gabarit %s dans une puce", (gabarit) => {
    expect(GROUPES).toContain(groupeDe(gabarit));
  });

  it("suit la maquette, et met un gabarit inconnu dans les petits objets", () => {
    expect(["tshirt", "totebag", "cap", "mug", "cushion", "bottle", "babybody", "phonecase", "keychain"].map(groupeDe)).toEqual([
      "porter", "porter", "porter", "maison", "maison", "maison", "bebe", "petits", "petits",
    ]);
    expect(["loosetshirt", "crewneck", "buckethat", "beanie", "tumbler", "pouch"].map(groupeDe)).toEqual(["porter", "porter", "porter", "porter", "maison", "petits"]);
    expect(["poster", "blanket", "coaster", "deskmat", "badge", "kidstshirt", "longpolo"].map(groupeDe)).toEqual(["maison", "maison", "maison", "maison", "petits", "porter", "porter"]);
    expect(groupeDe("inconnu")).toBe("petits");
    expect(groupeDe("toString")).toBe("petits");
  });
});

describe("estVitrine", () => {
  it("vrai sans paramètre, ou avec des paramètres vides ou étrangers à la liste", () => {
    for (const sp of [{}, { q: "  " }, { min: "", max: "" }, { page: "1" }, { page: "abc" }, { utm_source: "facebook" }]) expect(estVitrine(sp)).toBe(true);
  });

  it.each([{ q: "thé" }, { category: "cuisine" }, { sort: "newest" }, { sort: "featured" }, { min: "10" }, { max: "10" }, { stock: "1" }, { sale: "1" }, { page: "2" }])("faux avec %o", (sp) => {
    expect(estVitrine(sp)).toBe(false);
  });
});

describe("rangerVitrine", () => {
  it("montre chaque produit une fois : créations dans l'ordre de la maquette, puis les autres, puis les épuisés", () => {
    const cartes = rangerVitrine([
      produit("epuise", "tshirt", { stock: 0, featured: true }),
      produit("polo", "polo"),
      produit("tasse", "mug"),
      produit("coffret", "mug", { priceCents: 2_000_000 }),
      produit("sweat", "hoodie", { featured: true }),
      produit("shirt", "tshirt"),
      produit("savon", ""),
    ]);
    expect(cartes.map((c) => c.produit.slug)).toEqual(["shirt", "tasse", "sweat", "coffret", "polo", "epuise"]);
    expect(cartes.map((c) => c.modele?.objet)).toEqual(["tshirt", "tasse", undefined, undefined, undefined, undefined]);
    expect(cartes.map((c) => c.epuise)).toEqual([false, false, false, false, false, true]);
  });

  it("additionne la broderie pour une création brodée, le supplément d'une face sinon", () => {
    const prix = (p: ProduitPersonnalisable) => rangerVitrine([p])[0].prixCents;
    expect(prix(produit("tasse", "mug"))).toBe(1_300_000);
    expect(prix(produit("casquette", "cap"))).toBe(1_500_000);
    expect(prix(produit("short", "short"))).toBe(1_300_000);
    expect(prix(produit("short", "short", { customSurchargeCents: -5 }))).toBe(1_000_000);
  });
});

describe("créations montrées", () => {
  it("ont toutes leur image pour « Miora » : rien à peindre à l'arrivée", () => {
    for (const m of [...CREATIONS_BOUTIQUE, ...OCCASIONS]) {
      expect(CREATIONS[m.creation]).toBeDefined();
      expect(imageFabriquee(m.objet, m.creation, "Miora", "couleur" in m ? m.couleur : undefined), `${m.objet} ${m.creation}`).not.toBeNull();
    }
  });
});
