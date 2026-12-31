import { describe, expect, it } from "vitest";
import { imageFabriquee } from "@/lib/creations/images";
import { OBJETS, type CleObjet } from "@/lib/creations/objets";
import { ligneProduit } from "@/test/produit";
import { eventailDe, EXEMPLES, exempleDe, lienExemple } from "../exemples";

describe("objet montré", () => {
  const produit = (customTemplate: string, customColors = "blanc") => ligneProduit("p", customTemplate, { customColors });
  it("retrouve l'objet dessiné d'un produit, ou rien", () => {
    expect(exempleDe(produit("bottle"))?.objet).toBe("gourde");
    expect(exempleDe(produit("mug", "charbon"))?.objet).toBe("magique");
    expect(exempleDe(produit("short"))).toBeNull();
    expect(exempleDe(produit(""))).toBeNull();
  });
  it("ouvre la fiche sur l'exemple montré, dans sa couleur ; sur la fiche seule sans exemple", () => {
    const casquette = produit("cap", "blanc,jaune,rose");
    const exemple = exempleDe(casquette)!;
    const { creation, nom, couleur } = EXEMPLES.casquette;
    expect(exemple).toMatchObject({ creation, nom, couleur });
    expect(lienExemple(casquette, exemple)).toMatch(new RegExp(`^/products/p\\?perso=${nom}&idee=${creation}&couleur=`));
    expect(lienExemple(produit("short"), null)).toBe("/products/p");
  });
  it("ne met dans l'éventail que des gourdes en vente", () => {
    expect(eventailDe(produit("bottle", "blanc,rose,jaune,lilas,vanille")).map((g) => g.couleur)).toEqual([undefined, "#FFD0E4", "#B9A8F6", "#EADFC4", "#FFC933"]);
    expect(eventailDe(produit("bottle")).every((g) => g.couleur === undefined)).toBe(true);
  });
  it("a pour chaque objet une création dont l'image est déjà fabriquée", () => {
    for (const objet of Object.keys(OBJETS) as CleObjet[]) {
      const { creation, nom, couleur } = EXEMPLES[objet];
      expect(imageFabriquee(objet, creation, nom, couleur), objet).not.toBeNull();
    }
  });
});
