import type { CleCreation } from "@/lib/creations/creations";
import { lienFiche } from "@/lib/creations/lien";
import { OBJETS, type CleObjet } from "@/lib/creations/objets";
import { correspond, type ProduitPersonnalisable } from "@/lib/home";
import { montrable, montrableOuAutre, type Montre } from "@/lib/vitrine";

/** L'objet dessiné qui représente un produit, s'il en a un. */
const objetDuProduit = (produit: ProduitPersonnalisable): CleObjet | null => (Object.keys(OBJETS) as CleObjet[]).find((cle) => correspond(produit, cle)) ?? null;

/** La création à montrer sur chaque objet : son image est déjà fabriquée (creations/images.ts). */
export const EXEMPLES: Record<CleObjet, { creation: CleCreation; nom: string; couleur?: string }> = {
  gourde: { creation: "debout", nom: "Soa" },
  tote: { creation: "letchi", nom: "Soa" },
  tasse: { creation: "foot", nom: "Dada" },
  coussin: { creation: "tresse", nom: "Neny" },
  tshirt: { creation: "taxi", nom: "Miora" },
  casquette: { creation: "royal", nom: "Miora", couleur: "#FFC933" },
  body: { creation: "letchi", nom: "Miora" },
  coque: { creation: "papillon", nom: "Miora", couleur: "#1F2547" },
  portecles: { creation: "cle", nom: "Miora" },
  magique: { creation: "tiako", nom: "" },
};

export type Exemple = Montre & { nom: string };

/** L'objet dessiné et sa création, tels que ce produit les rend ; `null` : on montre sa photo. */
export function exempleDe(produit: ProduitPersonnalisable): Exemple | null {
  const objet = objetDuProduit(produit);
  if (!objet) return null;
  const { nom, ...modele } = EXEMPLES[objet];
  const montre = montrableOuAutre(produit, { objet, ...modele });
  return montre && { ...montre, nom };
}

/** Fiche d'un produit, ouverte sur l'exemple montré. */
export const lienExemple = (produit: ProduitPersonnalisable, exemple: Exemple | null) =>
  exemple ? lienFiche(produit.slug, produit.customTextMax, exemple.nom, exemple.creation, exemple.couleur) : `/products/${produit.slug}`;

/** L'éventail de gourdes : inclinaison en degrés, descente en % de la hauteur. */
export const EVENTAIL = [
  { nom: "Soa", creation: "debout", rotation: -8, y: 6 },
  { nom: "Miora", creation: "debout2", couleur: "#FFD0E4", rotation: -3, y: 1.2 },
  { nom: "Hery", creation: "debout", couleur: "#B9A8F6", rotation: 2, y: 0 },
  { nom: "Tahina", creation: "debout", couleur: "#EADFC4", rotation: 6, y: 2 },
  { nom: "Zoky", creation: "debout", couleur: "#FFC933", rotation: 10, y: 8 },
] as const;

/** Les gourdes de l'éventail, chacune dans une couleur que le produit propose. */
export const eventailDe = (produit: ProduitPersonnalisable) =>
  EVENTAIL.flatMap((g) => {
    const montre = montrable(produit, { objet: "gourde", ...g });
    return montre ? [{ ...g, ...montre }] : [];
  });
