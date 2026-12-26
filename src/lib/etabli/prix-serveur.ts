import "server-only";
import "./fil-serveur";
import type { CreationClient } from "@/lib/creations/format";
import { devis, type Devis } from "./prix";
import { surfaceDe, type ProduitEtabli } from "./produit";

// Le panier est relu à chaque page, et mesurer le fil d'une broderie prend quelques millisecondes : on garde les derniers
// devis. La clé contient tout ce dont le prix dépend, un réglage changé par le vendeur donne donc un nouveau calcul.
const MAX_DEVIS = 300;
const connus = new Map<string, Devis>();

/** `devis`, avec les tables de lettres du serveur et une mémoire bornée. Le résultat est partagé : ne pas le modifier. */
export function devisServeur(p: ProduitEtabli, creation: CreationClient, taille: string): Devis {
  const { devant, dos, tressage } = creation;
  const cle = JSON.stringify([devant, dos, tressage, surfaceDe(p, taille), p.techniques, p.priceCents, p.photoCents]);
  const resultat = connus.get(cle) ?? devis(p, creation, taille);
  // Remis à la fin : c'est le plus ancien utilisé qui part.
  connus.delete(cle);
  connus.set(cle, resultat);
  if (connus.size > MAX_DEVIS) connus.delete(connus.keys().next().value!);
  return resultat;
}
