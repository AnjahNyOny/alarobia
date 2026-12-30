import { describe, expect, it } from "vitest";
import { prixBroderieCents } from "../creations/broderie";
import { lienFiche } from "../creations/lien";
import { CADEAUX, cochesAuDepart, dateSiCommandeAujourdhui, enListe, HEROS, IDEES, largeurIdeeTel, largeurMemeIdee, prixCreation, produitsParObjet, type ProduitPersonnalisable } from "../home";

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

describe("produitsParObjet", () => {
  it("rattache chaque gabarit à son objet et ignore ceux que l'accueil ne montre pas", () => {
    const trouves = produitsParObjet([produit("tasse", "mug"), produit("sac", "totebag"), produit("short", "short"), produit("savon", "")]);
    expect(trouves.tasse?.slug).toBe("tasse");
    expect(trouves.tote?.slug).toBe("sac");
    expect(Object.keys(trouves).sort()).toEqual(["tasse", "tote"]);
  });

  it("laisse de côté un produit épuisé", () => {
    expect(produitsParObjet([produit("tasse", "mug", { stock: 0 })])).toEqual({});
    expect(produitsParObjet([produit("a", "mug", { stock: 0, featured: true }), produit("b", "mug")]).tasse?.slug).toBe("b");
  });

  it("préfère l'objet blanc, celui des photos, même à un produit mis en avant", () => {
    const trouves = produitsParObjet([produit("magique", "mug", { customColors: "charbon", featured: true, priceCents: 1 }), produit("vato", "mug", { customColors: "blanc,indigo" })]);
    expect(trouves.tasse?.slug).toBe("vato");
  });

  it("ne prend pas le mug magique, noir, pour une tasse", () => {
    const trouves = produitsParObjet([produit("magique", "mug", { customColors: "charbon" })]);
    expect(trouves.tasse).toBeUndefined();
    expect(trouves.magique?.slug).toBe("magique");
    expect(produitsParObjet([produit("vato", "mug")]).magique).toBeUndefined();
  });

  it("puis le produit mis en avant, même plus cher", () => {
    const trouves = produitsParObjet([produit("enfant", "tshirt", { priceCents: 2_000_000 }), produit("essentiel", "tshirt", { priceCents: 2_500_000, featured: true })]);
    expect(trouves.tshirt?.slug).toBe("essentiel");
  });

  it("puis le moins cher, puis le plus ancien, quel que soit l'ordre de lecture", () => {
    const [cher, recent, ancien] = [
      produit("coffret", "mug", { priceCents: 2_400_000, createdAt: new Date("2025-01-01") }),
      produit("recent", "mug", { priceCents: 1_200_000, createdAt: new Date("2026-12-01") }),
      produit("ancien", "mug", { priceCents: 1_200_000, createdAt: new Date("2026-09-01") }),
    ];
    for (const liste of [[cher, recent, ancien], [ancien, recent, cher], [recent, cher, ancien]]) expect(produitsParObjet(liste).tasse?.slug).toBe("ancien");
  });
});

describe("prixCreation", () => {
  const casquette = produit("casquette", "cap", { priceCents: 2_400_000, customSurchargeCents: 400_000 });

  it("ajoute le supplément d'impression à une création imprimée ou tressée", () => {
    expect(prixCreation(produit("tasse", "mug", { priceCents: 1_200_000 }), "tasse", "photo")).toBe(1_500_000);
    expect(prixCreation(produit("coussin", "cushion", { priceCents: 3_200_000, customSurchargeCents: 400_000 }), "coussin", "tresse")).toBe(3_600_000);
  });

  it("ajoute la broderie, et non l'impression, à une création brodée", () => {
    expect(prixCreation(casquette, "casquette", "royal")).toBe(2_900_000);
    expect(prixCreation(casquette, "casquette", "harona")).toBe(3_000_000);
  });

  it("compte la broderie au prix de base quand elle n'est pas dans la table", () => {
    expect(prixBroderieCents("gourde", "royal")).toBe(500_000);
  });
});

describe("cochesAuDepart", () => {
  it("coche tout sauf le T-shirt", () => {
    expect(cochesAuDepart(["tasse", "tshirt", "tote"])).toEqual(["tasse", "tote"]);
  });
  it("coche le T-shirt s'il est seul", () => {
    expect(cochesAuDepart(["tshirt"])).toEqual(["tshirt"]);
    expect(cochesAuDepart([])).toEqual([]);
  });
});

describe("lienFiche", () => {
  it("porte le prénom, nettoyé et encodé", () => {
    expect(lienFiche("tasse", 20, "  Miora & Soa ")).toBe("/products/tasse?perso=Miora%20%26%20Soa");
  });
  it("s'en passe si le champ est vide ou si l'objet n'accepte pas de texte", () => {
    expect(lienFiche("tasse", 20, "   ")).toBe("/products/tasse");
    expect(lienFiche("tasse", 0, "Miora")).toBe("/products/tasse");
    expect(lienFiche("tasse", 20)).toBe("/products/tasse");
  });
  it("coupe à la longueur acceptée sans casser un émoji", () => {
    expect(lienFiche("tasse", 3, "Miora")).toBe("/products/tasse?perso=Mio");
    expect(lienFiche("tasse", 2, "a👩‍👧b")).toBe(`/products/tasse?perso=${encodeURIComponent("a👩‍👧")}`);
  });

  it("ouvre sur une idée précise, avec ou sans prénom", () => {
    expect(lienFiche("tshirt", 20, "Miora", "taxi")).toBe("/products/tshirt?perso=Miora&idee=taxi");
    expect(lienFiche("tshirt", 20, " ", "taxi")).toBe("/products/tshirt?idee=taxi");
  });
});

describe("dateSiCommandeAujourdhui", () => {
  const zone = { minDays: 1, maxDays: 2 };
  const iso = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].join("-");

  it("ajoute un jour ouvré de fabrication au délai le plus long de la zone", () => {
    // Lundi 21 décembre 2026 : fabrication mardi, livraison jeudi au plus tard.
    expect(iso(dateSiCommandeAujourdhui(new Date(2026, 11, 21, 15), zone))).toBe("2026-12-24");
  });
  it("saute le dimanche", () => {
    // Jeudi 24 : vendredi, samedi, puis lundi 28.
    expect(iso(dateSiCommandeAujourdhui(new Date(2026, 11, 24), zone))).toBe("2026-12-28");
  });
  it("passe d'une année à l'autre", () => {
    expect(iso(dateSiCommandeAujourdhui(new Date(2026, 11, 30), zone))).toBe("2027-1-2");
  });
});

describe("enListe", () => {
  it("met un, deux ou trois éléments en liste", () => {
    expect(enListe([], "et")).toBe("");
    expect(enListe(["une tasse"], "et")).toBe("une tasse");
    expect(enListe(["un sac", "une tasse"], "et")).toBe("un sac et une tasse");
    expect(enListe(["un coussin", "un sac", "une tasse"], "et")).toBe("un coussin, un sac et une tasse");
  });
});

describe("largeurMemeIdee", () => {
  it("rend la largeur de l'idée qui montre la même image, pour ne la télécharger qu'une fois", () => {
    expect(largeurMemeIdee(HEROS.find((o) => o.objet === "tshirt")!)).toBe(largeurIdeeTel(IDEES[0]));
    const tasse = CADEAUX[0].objets.find((o) => o.objet === "tasse")!;
    expect(largeurMemeIdee(tasse)).toBe(148);
  });

  it("ne rend rien si l'image diffère : autre dessin, autre couleur, ou prénom écrit dessus", () => {
    expect(largeurMemeIdee({ objet: "coussin", creation: "tiako" })).toBeUndefined();
    expect(largeurMemeIdee({ objet: "tasse", creation: "tiako", couleur: "#FFC933" })).toBeUndefined();
    // Même sac, mais l'un au prénom de Neny, l'autre à celui du visiteur : deux fichiers.
    expect(largeurMemeIdee({ objet: "tote", creation: "orchidee", couleur: "#0E8F5B" })).toBeUndefined();
  });
});
