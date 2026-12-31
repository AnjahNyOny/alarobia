import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../customization";
import { CREATIONS, type Creation } from "../creations/creations";
import { TOUS_OBJETS, type CleToutObjet } from "../creations/objets";
import { imageFabriquee } from "../creations/images";
import { CREATIONS_AUTRES, CREATIONS_BOUTIQUE, estVitrine, groupeDe, GROUPES, OCCASIONS, rangerVitrine } from "../catalogue";
import type { ProduitPersonnalisable } from "../home";
import { ligneProduit as produit } from "@/test/produit";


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
    expect(cartes.map((c) => c.modele?.objet)).toEqual(["tshirt", "tasse", "sweat", "tasse", "polo", undefined]);
    expect(cartes.map((c) => c.epuise)).toEqual([false, false, false, false, false, true]);
  });

  it("donne le prix de L'établi : la broderie seulement si elle se vend, le supplément d'une face sinon", () => {
    const prix = (p: ProduitPersonnalisable) => rangerVitrine([p])[0].prixCents;
    expect(prix(produit("tasse", "mug"))).toBe(1_300_000);
    expect(prix(produit("casquette", "cap"))).toBe(1_300_000);
    expect(prix(produit("casquette", "cap", { customEmbroidery: true, printAreas: [{ label: "", widthMm: 110, heightMm: 67 }] }))).toBe(1_500_000);
    expect(prix(produit("short", "short"))).toBe(1_300_000);
    expect(prix(produit("short", "short", { customSurchargeCents: -5, stock: 0 }))).toBe(1_000_000);
  });
});

describe("création de chaque carte", () => {
  const modele = (p: ProduitPersonnalisable) => rangerVitrine([p])[0].modele;
  it("prend la couleur que le produit propose, et s'imprime tant qu'il ne se brode pas", () => {
    expect(modele(produit("c", "cap", { customColors: "blanc,jaune" }))).toMatchObject({ creation: "royal", couleur: "#FFC933", imprime: true });
    expect(modele(produit("c", "cap"))).toMatchObject({ creation: "royal", couleur: undefined, imprime: true });
  });
  it("change de dessin quand le produit ne peut pas donner celui de la maquette", () => {
    expect(modele(produit("c", "cushion"))?.creation).toBe("tiako");
    expect(modele(produit("c", "cushion", { customWeaving: true }))?.creation).toBe("tresse");
    expect(modele(produit("c", "phonecase"))?.creation).toBe("maki");
  });
});

describe("créations montrées", () => {
  it("chaque objet personnalisable a la sienne, avec son image : plus de carré gris au catalogue", () => {
    const maquette = new Set<string>(CREATIONS_BOUTIQUE.map((m) => m.objet));
    for (const objet of Object.keys(TOUS_OBJETS) as CleToutObjet[]) {
      if (maquette.has(objet)) continue;
      const autre = CREATIONS_AUTRES[objet];
      expect(autre, objet).toBeDefined();
      const brode = Boolean((CREATIONS[autre!.creation] as Creation).broderie);
      expect(imageFabriquee(objet, autre!.creation, "Miora", autre!.couleur, brode), objet).not.toBeNull();
      expect(rangerVitrine([produit(objet, TOUS_OBJETS[objet].modele)])[0].modele, objet).toMatchObject({ objet, creation: autre!.creation });
    }
  });
  it("un second produit du même objet montre un autre dessin", () => {
    const [un, deux] = rangerVitrine([produit("tasse", "mug"), produit("coffret", "mug", { priceCents: 2_000_000 })]).map((c) => c.modele!);
    expect(un.objet).toBe(deux.objet);
    expect(un.creation).not.toBe(deux.creation);
  });
  it("ont toutes leur image pour « Miora » : rien à peindre à l'arrivée", () => {
    for (const m of [...CREATIONS_BOUTIQUE, ...OCCASIONS]) {
      expect(CREATIONS[m.creation]).toBeDefined();
      expect(imageFabriquee(m.objet, m.creation, "Miora", "couleur" in m ? m.couleur : undefined), `${m.objet} ${m.creation}`).not.toBeNull();
    }
  });
});
