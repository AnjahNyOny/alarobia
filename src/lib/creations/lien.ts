import { cleCouleur } from "@/lib/colors";
import { cleanText, graphemes } from "@/lib/customization";
import type { CleCreation } from "./creations";

/**
 * Fiche d'un produit, ouverte dans L'établi avec ce prénom, coupé à la longueur que le produit accepte, cette création
 * déjà posée sur l'objet, et l'objet dans cette couleur (en hexadécimal, comme `Modele.couleur`).
 */
export function lienFiche(slug: string, textMax: number, prenom = "", idee?: CleCreation, couleur?: string) {
  const texte = graphemes(cleanText(prenom)).slice(0, Math.max(textMax, 0)).join("").trim();
  const cle = cleCouleur(couleur);
  const reglages = [texte && `perso=${encodeURIComponent(texte)}`, idee && `idee=${idee}`, cle && `couleur=${cle}`].filter(Boolean).join("&");
  return `/products/${slug}${reglages && `?${reglages}`}`;
}
