import type { CleCreation } from "@/lib/creations/creations";
import { OBJETS, type CleObjet } from "@/lib/creations/objets";
import { correspond, type ProduitPersonnalisable } from "@/lib/home";

/** L'objet dessiné qui représente un produit ; `null` : on montre sa photo. */
export const objetDuProduit = (produit: ProduitPersonnalisable): CleObjet | null => (Object.keys(OBJETS) as CleObjet[]).find((cle) => correspond(produit, cle)) ?? null;

/** La création montrée sur chaque objet : son image est déjà fabriquée (creations/images.ts). */
export const EXEMPLES: Record<CleObjet, { creation: CleCreation; nom: string; couleur?: string }> = {
  gourde: { creation: "debout", nom: "Soa" },
  tote: { creation: "letchi", nom: "Soa" },
  tasse: { creation: "foot", nom: "Dada" },
  coussin: { creation: "tresse", nom: "Neny" },
  tshirt: { creation: "taxi", nom: "Miora", couleur: "#FFD0E4" },
  casquette: { creation: "royal", nom: "Miora", couleur: "#2F5BEA" },
  body: { creation: "letchi", nom: "Miora" },
  coque: { creation: "papillon", nom: "Miora", couleur: "#B9A8F6" },
  portecles: { creation: "cle", nom: "Miora" },
  magique: { creation: "tiako", nom: "" },
};
