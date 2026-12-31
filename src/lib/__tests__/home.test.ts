import { describe, expect, it } from "vitest";
import { lienFiche } from "../creations/lien";
import { CADEAUX, cochesAuDepart, dateSiCommandeAujourdhui, enListe, enVitrine, HEROS, IDEES, largeurIdeeTel, largeurMemeIdee, produitsParObjet, techniquesMontrees, type ProduitPersonnalisable } from "../home";
import { ligneProduit as produit } from "@/test/produit";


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

describe("enVitrine", () => {
  it("montre chaque modèle comme son produit le rend, avec son prix, et retire les autres", () => {
    const enVente = produitsParObjet([produit("casquette", "cap", { customColors: "blanc,jaune" }), produit("coque", "phonecase")]);
    const idees = enVitrine(enVente, IDEES);
    // Le papillon crème ne se lit pas sur une coque blanche : retiré.
    expect(idees.every((i) => i.objet === "casquette")).toBe(true);
    expect(enVitrine(enVente, HEROS).map((o) => [o.objet, o.couleur, o.imprime, o.prixCents, o.produit.slug])).toEqual([["casquette", "#FFC933", true, 1_300_000, "casquette"]]);
  });
});

describe("techniquesMontrees", () => {
  const cles = (...produits: ProduitPersonnalisable[]) => techniquesMontrees(produitsParObjet(produits)).map((x) => x.cle);
  const surface = { printAreas: [{ label: "", widthMm: 110, heightMm: 67 }] };
  it("ne cite ni broderie ni tressage tant que rien ne se brode ni ne se tresse", () => {
    const sans = cles(produit("c", "cap"), produit("k", "cushion"), produit("t", "mug"));
    expect(sans).toContain("photo");
    expect(sans).not.toContain("brode");
    expect(sans).not.toContain("tresse");
  });
  it("les cite dès qu'elles sont en vente, avec un exemple vraiment brodé", () => {
    expect(cles(produit("c", "cap", { customEmbroidery: true, ...surface }), produit("k", "cushion", { customWeaving: true }))).toEqual(expect.arrayContaining(["brode", "tresse"]));
    const tshirt = techniquesMontrees(produitsParObjet([produit("c", "cap"), produit("s", "tshirt", { customEmbroidery: true, ...surface })])).find((x) => x.cle === "brode");
    expect(tshirt).toMatchObject({ objet: "tshirt", creation: "zebu" });
    // Broderie cochée, mais surface pas encore mesurée : L'établi ne la propose pas.
    expect(cles(produit("c", "cap", { customEmbroidery: true }))).not.toContain("brode");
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

  it("dit la couleur montrée, par son nom, et se tait sur une couleur inconnue", () => {
    expect(lienFiche("casquette", 20, "Miora", "royal", "#FFC933")).toBe("/products/casquette?perso=Miora&idee=royal&couleur=jaune");
    expect(lienFiche("coque", 20, "", undefined, "#1f2547")).toBe("/products/coque?couleur=indigo");
    expect(lienFiche("tasse", 20, "", "maki", "#FFFFFF")).toBe("/products/tasse?idee=maki&couleur=blanc");
    expect(lienFiche("tasse", 20, "", "maki", "#123456")).toBe("/products/tasse?idee=maki");
    expect(lienFiche("tasse", 20, "", "maki", undefined)).toBe("/products/tasse?idee=maki");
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
