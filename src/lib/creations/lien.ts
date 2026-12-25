import { cleanText, graphemes } from "@/lib/customization";

/** Fiche d'un produit, ouverte sur la personnalisation avec ce prénom, coupé à la longueur que le produit accepte. */
export function lienFiche(slug: string, textMax: number, prenom = "") {
  const texte = graphemes(cleanText(prenom)).slice(0, Math.max(textMax, 0)).join("").trim();
  return `/products/${slug}${texte && `?perso=${encodeURIComponent(texte)}`}`;
}
