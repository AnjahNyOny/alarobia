import type { Vignette } from "@/components/admin/produits";
import { objetDuModele, TOUS_OBJETS } from "./creations/objets";
import { colorsOf } from "./variants";

/** Image d'un produit dans une liste du back-office : l'objet détouré quand son gabarit en a un, sinon sa première photo. */
export function vignetteDe(p: { customTemplate: string; customColors: string; variants: readonly { color: string }[]; images: readonly { url: string }[] }): Vignette {
  const couleurs = colorsOf(p.variants);
  const objet = objetDuModele(p.customTemplate, couleurs.length ? couleurs : p.customColors.split(",").map((c) => c.trim()));
  if (objet) {
    const { image, dimensions } = TOUS_OBJETS[objet];
    return { src: image, largeur: dimensions[0], hauteur: dimensions[1], detouree: true };
  }
  return p.images[0] ? { src: p.images[0].url, largeur: 180, hauteur: 180, detouree: false } : null;
}
