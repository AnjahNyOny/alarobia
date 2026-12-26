import { CADEAUX, prixCreation, type ProduitPersonnalisable } from "@/lib/home";
import type { CleObjet } from "@/lib/creations/objets";

/** Les idées de haronas, réduites aux objets en vente : prix de chacun, somme, et rien pour un harona qui serait vide. */
export function cadeauxEnVente<P extends ProduitPersonnalisable>(enVente: Partial<Record<CleObjet, P>>) {
  return CADEAUX.flatMap((cadeau) => {
    const objets = cadeau.objets.flatMap((modele) => {
      const produit = enVente[modele.objet];
      return produit ? [{ ...modele, produit, prixCents: prixCreation(produit, modele.objet, modele.creation) }] : [];
    });
    return objets.length > 0 ? [{ ...cadeau, objets, totalCents: objets.reduce((somme, o) => somme + o.prixCents, 0) }] : [];
  });
}
