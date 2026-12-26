/** Contrôle d'une création contre un produit : à l'ajout au panier, puis à chaque lecture du panier. Fonction pure. */
import { lireCreation, type CreationClient, type ErreurCreation } from "@/lib/creations/format";
import { TOUS_OBJETS } from "@/lib/creations/objets";
import type { ProduitEtabli } from "./produit";

export type RefusCreation = ErreurCreation | "couleur" | "dos";

export function relireCreation(produit: ProduitEtabli, brut: unknown): { ok: true; creation: CreationClient } | { ok: false; erreur: RefusCreation } {
  const lue = lireCreation(brut, produit);
  if (!lue.ok) return lue;
  const { creation } = lue;
  if (!produit.couleurs.some((c) => c === creation.couleur)) return { ok: false, erreur: "couleur" };
  if (creation.dos.calques.length > 0 && !TOUS_OBJETS[produit.objet].dos) return { ok: false, erreur: "dos" };
  return lue;
}
