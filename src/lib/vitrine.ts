import { CREATIONS, type CleCreation, type Creation } from "./creations/creations";
import type { CreationClient } from "./creations/format";
import { TOUS_OBJETS, type CleObjet, type CleToutObjet } from "./creations/objets";
import { PRENOM_DEFAUT } from "./creations/prenom";
import { cleCouleur } from "./colors";
import type { ColorKey } from "./customization";
import { couleurDe, demarrer, estBrode, tailleDe, teinte, tressageDe, versCreation, type Contexte, type Etat } from "./etabli/atelier";
import { devisServeur } from "./etabli/prix-serveur";
import { produitEtabli, type LigneProduit, type ProduitEtabli } from "./etabli/produit";

/**
 * Ce que la boutique peut montrer d'un produit : même objet, même couleur, même dessin, même technique et même prix que
 * L'établi après le clic. On ouvre L'établi comme le ferait le lien, et on ne garde que ce qu'il rend tel quel.
 * Lu par le serveur seulement.
 */

export type ProduitPersonnalisable = LigneProduit & { featured: boolean; createdAt: Date };

/** Un objet et sa création, tels qu'on voudrait les montrer. `couleur` de l'objet en hexadécimal ; blanc sans elle. */
export type Modele<O extends CleToutObjet = CleObjet> = { objet: O; creation: CleCreation; couleur?: string };

/** Ce qu'on montre vraiment, à donner à `<Creation>` (`imprime`) et à `lienFiche` (`creation`, `couleur`). */
export type Montre<O extends CleToutObjet = CleObjet> = Modele<O> & {
  /** Dessin pensé brodé, montré imprimé : ce produit ne se brode pas (encore). */
  imprime?: true;
  /** Objet et création, le prix que L'établi affiche à l'ouverture. */
  prixCents: number;
};

/** L'établi montre-t-il exactement cette création, sans changer une encre ni la technique ? */
function rend(etat: Etat, ctx: Contexte, p: ProduitEtabli, creation: Creation): boolean {
  // Une photo d'exemple ne se pose jamais : L'établi ouvre l'onglet Photo.
  if (creation.calques.some((c) => c.type === "photo")) return p.photos;
  const encre = (c: { couleur?: string }) => c.couleur ?? "";
  const poses = etat.dessin.faces.devant;
  return (
    poses.length === creation.calques.length &&
    poses.every((c, i) => c.type === creation.calques[i].type && encre(c as { couleur?: string }) === encre(creation.calques[i] as { couleur?: string })) &&
    tressageDe(etat, ctx) === (creation.tressage ?? null) &&
    (creation.broderie === true || !estBrode(etat, ctx))
  );
}

/**
 * Le modèle tel que ce produit le rend, ou `null` s'il ne le peut pas. Couleur du modèle si le produit la propose, sinon
 * blanc, sinon la sienne ; dessin brodé seulement si la broderie se vend, sinon imprimé.
 */
export function montrable<O extends CleToutObjet>(produit: LigneProduit, { objet, creation: cle, couleur }: Modele<O>): Montre<O> | null {
  const p = produitEtabli(produit);
  if (p?.objet !== objet) return null;
  const creation: Creation = CREATIONS[cle];
  const ctx: Contexte = { produits: [p], prenom: PRENOM_DEFAUT, exemple: "" };
  const ouvrir = (teinte: ColorKey | "") => demarrer(ctx, p.id, { perso: PRENOM_DEFAUT, idee: cle, couleur: teinte });
  const dOffice = couleurDe(ouvrir(""), ctx);
  const voulue = cleCouleur(couleur);
  const choix = TOUS_OBJETS[objet].fixe ? [dOffice] : [voulue ?? "blanc", "blanc" as const, dOffice];
  for (const cleTeinte of new Set(choix)) {
    const etat = ouvrir(cleTeinte);
    if (couleurDe(etat, ctx) !== cleTeinte || !rend(etat, ctx, p, creation)) continue;
    const client = versCreation(etat, ctx);
    const photo = creation.calques.some((c) => c.type === "photo");
    const paye = photo ? ({ ...client, devant: { broderie: false, calques: creation.calques } } as CreationClient) : client;
    return {
      objet,
      creation: cle,
      couleur: TOUS_OBJETS[objet].fixe || (cleTeinte === "blanc" && dOffice === "blanc") ? undefined : cleTeinte === voulue ? couleur : teinte(cleTeinte),
      ...(creation.broderie && !estBrode(etat, ctx) && { imprime: true as const }),
      prixCents: devisServeur(p, paye, tailleDe(etat, ctx)).unitaireCents,
    };
  }
  return null;
}

/** Montrée sur l'objet blanc quand le produit ne peut pas donner la création prévue (tressage fermé, couleur absente). */
const REMPLACANTES: Partial<Record<CleObjet, CleCreation>> = { coussin: "tiako", tote: "letchi", coque: "maki" };

/** `montrable`, ou une autre création du même objet là où l'image n'est liée à aucun titre. */
export function montrableOuAutre(produit: LigneProduit, modele: Modele): Montre | null {
  const autre = REMPLACANTES[modele.objet];
  return montrable(produit, modele) ?? (autre ? montrable(produit, { objet: modele.objet, creation: autre }) : null);
}

export type TechniquesVendues = {
  /** Ce qui se vend en plus de l'impression ; choisit la phrase dans les messages. */
  autres: "aucune" | "broderie" | "tressage" | "deux";
  /** La broderie la moins chère, par face ; `null` si rien ne se brode. */
  broderieDes: number | null;
  tressage: boolean;
};

/** Techniques qu'un client peut vraiment commander aujourd'hui, au-delà de l'impression. */
export function techniquesVendues(produits: readonly LigneProduit[]): TechniquesVendues {
  const techniques = produits.flatMap((p) => (p.stock > 0 ? (produitEtabli(p)?.techniques ?? []) : []));
  const broderies = techniques.flatMap((t) => t.broderie?.cents ?? []);
  const tressage = techniques.some((t) => t.tressage);
  const broderieDes = broderies.length > 0 ? Math.min(...broderies) : null;
  return { autres: broderieDes !== null ? (tressage ? "deux" : "broderie") : tressage ? "tressage" : "aucune", broderieDes, tressage };
}
