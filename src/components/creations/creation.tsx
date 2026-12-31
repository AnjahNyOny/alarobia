import Image from "next/image";
import type { CleCreation } from "@/lib/creations/creations";
import { CREATIONS_SANS_NOM, dimensionsCreation, imageCreation, imageFabriquee, imagesParNom } from "@/lib/creations/images";
import { TOUS_OBJETS, type CleToutObjet } from "@/lib/creations/objets";
import { PRENOM_DEFAUT } from "@/lib/creations/prenom";
import { cn } from "@/lib/utils";
import { CreationVivante } from "./creation-vivante";

export type CreationProps = {
  /** `null` : la création seule, sans objet (seul l'écusson brodé existe ainsi). */
  objet: CleToutObjet | null;
  creation: CleCreation;
  /** Couleur de l'objet, en hexadécimal ; blanc par défaut. */
  couleur?: string;
  /** Imprimée, même si le dessin a été pensé brodé. */
  imprime?: boolean;
  /** Prénom fixe. Sans lui, la création suit celui de `PrenomProvider`. */
  nom?: string;
  alt: string;
  sizes: string;
  /** Image visible dès l'arrivée sur la page : préchargée. */
  priority?: boolean;
  className?: string;
};

/**
 * Un objet personnalisé. Au repos, c'est une image fabriquée à l'avance (scripts/creations.mjs) : aucun moteur chargé,
 * aucun décalage. Seul un prénom sans image fait venir le moteur, qui peint à la place (creation-vivante.tsx).
 */
export function Creation({ objet, creation, couleur, imprime, nom, alt, sizes, priority, className }: CreationProps) {
  const taille = dimensionsCreation(objet);
  const suitLePrenom = nom === undefined && !CREATIONS_SANS_NOM.includes(creation);
  const image = objet && !suitLePrenom ? imageFabriquee(objet, creation, nom ?? "", couleur, imprime) : null;
  if (!objet || image) return <Image src={image ?? imageCreation(null, creation)} alt={alt} {...taille} sizes={sizes} preload={priority} className={cn("block h-auto w-full", className)} />;
  const images = imagesParNom(objet, creation, couleur, imprime);
  return (
    <CreationVivante
      // Un autre objet, dessin ou couleur repart de sa propre image.
      key={`${objet}-${creation}-${couleur}-${imprime}`}
      {...{ objet, creation, couleur, imprime, nom, alt, sizes, priority, className, taille, images }}
      // Sans image à ce prénom : l'objet nu, plutôt que le prénom d'un autre.
      depart={images[nom ?? PRENOM_DEFAUT] ?? TOUS_OBJETS[objet].image}
    />
  );
}
