import type { Template } from "@/lib/customization";

/** Un objet à personnaliser : sa photo détourée et ce que le moteur doit savoir pour y poser une création. */
export type Objet = {
  /** Photo détourée, sur fond transparent. */
  image: string;
  /** Largeur et hauteur de la photo, en pixels. */
  dimensions: readonly [number, number];
  /** Zone d'impression : gauche, haut, largeur, hauteur, en part de la photo. */
  zone: readonly [number, number, number, number];
  /** `customTemplate` du produit au catalogue. */
  modele: Template;
  /** Objet noir : seul un produit proposé en charbon, et pas en blanc, le porte (le mug magique partage le gabarit de la tasse). */
  noir?: boolean;
  /** Objet qui garde sa couleur et sa matière : ni teinte ni tressage, et l'impression y reste franche. */
  fixe?: boolean;
  /** Objet rond : flèche de la courbe du dessin, en part de la hauteur. */
  courbe?: number;
  /** Contour de la partie qui prend la couleur (le reste garde celle de la photo : anse, bouchon). */
  corps?: readonly (readonly [number, number])[];
  /** Broderie : nombre de fils dans la largeur de la zone (120 par défaut). */
  fil?: number;
  /** Tressage : taille d'une maille, en part de la largeur (0.024 par défaut). */
  maille?: number;
};

export const OBJETS = {
  tasse: {
    image: "/objets/tasse.webp",
    dimensions: [497, 451],
    zone: [0.07, 0.2, 0.58, 0.64],
    modele: "mug",
    courbe: 0.045,
    corps: [[0, 0.085], [0.2, 0.115], [0.38, 0.12], [0.56, 0.115], [0.705, 0.085], [0.7, 0.9], [0.66, 1], [0, 1]],
  },
  tshirt: { image: "/objets/tshirt.webp", dimensions: [631, 591], zone: [0.29, 0.2, 0.42, 0.62], modele: "tshirt" },
  tote: { image: "/objets/tote.webp", dimensions: [460, 760], zone: [0.1, 0.44, 0.8, 0.5], modele: "totebag" },
  casquette: { image: "/objets/casquette.webp", dimensions: [579, 521], zone: [0.2, 0.17, 0.6, 0.42], modele: "cap", fil: 80 },
  coussin: { image: "/objets/coussin.webp", dimensions: [664, 637], zone: [0.13, 0.15, 0.74, 0.68], modele: "cushion" },
  gourde: {
    image: "/objets/gourde.webp",
    dimensions: [217, 723],
    zone: [0.1, 0.27, 0.8, 0.66],
    modele: "bottle",
    courbe: 0.012,
    corps: [[0, 0.115], [1, 0.115], [1, 1], [0, 1]],
    fil: 60,
    maille: 0.045,
  },
  body: { image: "/objets/body.webp", dimensions: [662, 737], zone: [0.27, 0.27, 0.46, 0.42], modele: "babybody" },
  coque: { image: "/objets/coque.webp", dimensions: [347, 703], zone: [0.1, 0.33, 0.8, 0.6], modele: "phonecase" },
  portecles: { image: "/objets/porte-cles.webp", dimensions: [702, 265], zone: [0.4, 0.12, 0.57, 0.76], modele: "keychain", fixe: true, fil: 80 },
  magique: { image: "/objets/magique.webp", dimensions: [558, 501], zone: [0.06, 0.2, 0.58, 0.64], modele: "mug", noir: true, fixe: true, courbe: 0.04 },
} as const satisfies Record<string, Objet>;

export type CleObjet = keyof typeof OBJETS;

/** Hauteur de l'objet dessiné à cette largeur, en pixels entiers. */
export function hauteurPour(objet: CleObjet, largeur: number): number {
  const [l, h] = OBJETS[objet].dimensions;
  return Math.round((largeur * h) / l);
}
