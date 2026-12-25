import { describe, expect, it } from "vitest";
import { imageFabriquee } from "@/lib/creations/images";
import { OBJETS, type CleObjet } from "@/lib/creations/objets";
import type { ProduitPersonnalisable } from "@/lib/home";
import { EXEMPLES, objetDuProduit } from "../exemples";

describe("objet montré", () => {
  const produit = (customTemplate: string, customColors = "blanc") => ({ customTemplate, customColors }) as ProduitPersonnalisable;
  it("retrouve l'objet dessiné d'un produit, ou rien", () => {
    expect(objetDuProduit(produit("bottle"))).toBe("gourde");
    expect(objetDuProduit(produit("mug", "charbon"))).toBe("magique");
    expect(objetDuProduit(produit("short"))).toBeNull();
    expect(objetDuProduit(produit(""))).toBeNull();
  });
  it("a pour chaque objet une création dont l'image est déjà fabriquée", () => {
    for (const objet of Object.keys(OBJETS) as CleObjet[]) {
      const { creation, nom, couleur } = EXEMPLES[objet];
      expect(imageFabriquee(objet, creation, nom, couleur), objet).not.toBeNull();
    }
  });
});
