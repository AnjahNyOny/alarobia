import { cleanText, graphemes } from "@/lib/customization";
import type { CleCreation } from "./creations";

/**
 * Fiche d'un produit, ouverte dans L'établi avec ce prénom, coupé à la longueur que le produit accepte, et cette création
 * déjà posée sur l'objet.
 */
export function lienFiche(slug: string, textMax: number, prenom = "", idee?: CleCreation) {
  const texte = graphemes(cleanText(prenom)).slice(0, Math.max(textMax, 0)).join("").trim();
  const reglages = [texte && `perso=${encodeURIComponent(texte)}`, idee && `idee=${idee}`].filter(Boolean).join("&");
  return `/products/${slug}${reglages && `?${reglages}`}`;
}
