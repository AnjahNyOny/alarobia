import Image from "next/image";
import { objetDuModele, TOUS_OBJETS } from "@/lib/creations/objets";
import { cn } from "@/lib/utils";

export type ProduitEnImage = { customTemplate: string; customColors: string; images: { url: string }[] };

/**
 * Un produit en petit : l'objet détouré s'il se personnalise, sinon sa première photo en carré arrondi. `className` borne
 * sa hauteur et sa largeur. Décoratif : le nom du produit ou du rayon est écrit à côté.
 */
export function ImageProduit({ produit, taille, className, photoClassName }: { produit: ProduitEnImage; /** Plus grande largeur affichée, en pixels. */ taille: number; className: string; photoClassName: string }) {
  const objet = objetDuModele(produit.customTemplate, produit.customColors.split(","));
  if (objet) {
    const { image, dimensions } = TOUS_OBJETS[objet];
    return <Image src={image} alt="" width={dimensions[0]} height={dimensions[1]} sizes={`${taille}px`} className={cn("h-auto w-auto object-contain", className)} />;
  }
  const photo = produit.images[0]?.url;
  if (!photo) return <span aria-hidden className={cn("block rounded-[1.125rem] bg-muted", photoClassName)} />;
  return <Image src={photo} alt="" width={taille} height={taille} sizes={`${taille}px`} className={cn("rounded-[1.125rem] object-cover", photoClassName)} />;
}
