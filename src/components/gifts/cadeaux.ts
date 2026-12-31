import type { CleObjet } from "@/lib/creations/objets";
import { CADEAUX, enVitrine, type ProduitPersonnalisable } from "@/lib/home";
import { montrableOuAutre } from "@/lib/vitrine";

/** Les idées de haronas, réduites aux objets en vente, tels qu'ils se vendent : prix de chacun, somme, et rien pour un harona qui serait vide. */
export function cadeauxEnVente<P extends ProduitPersonnalisable>(enVente: Partial<Record<CleObjet, P>>) {
  return CADEAUX.flatMap((cadeau) => {
    const objets = enVitrine(enVente, cadeau.objets, montrableOuAutre);
    return objets.length > 0 ? [{ ...cadeau, objets, totalCents: objets.reduce((somme, o) => somme + o.prixCents, 0) }] : [];
  });
}
