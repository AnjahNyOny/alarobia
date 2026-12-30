import type { Template } from "@/lib/customization";

/** Un objet à personnaliser : sa photo détourée et ce que le moteur doit savoir pour y poser une création. */
export type Objet = {
  /** Photo détourée, sur fond transparent. */
  image: string;
  /** Photo du dos, aux mêmes dimensions à peu près ; la même que `image` quand les deux faces se ressemblent. Absente : une seule face. */
  dos?: { image: string; dimensions: readonly [number, number]; zone: readonly [number, number, number, number] };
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
  /** La zone va jusqu'à un cadre ou une couture : le dessin s'arrête net à son bord, sans la petite marge des autres objets. */
  net?: boolean;
  /** Objet rond imprimé jusqu'au bord : la zone est le disque visible, et le dessin s'arrête net à l'ellipse inscrite dedans. */
  rond?: true;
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
  tshirt: {
    image: "/objets/tshirt.webp",
    dimensions: [631, 591],
    zone: [0.29, 0.2, 0.42, 0.62],
    dos: { image: "/objets/tshirt-dos.webp", dimensions: [631, 591], zone: [0.29, 0.2, 0.42, 0.62] },
    modele: "tshirt",
  },
  tote: { image: "/objets/tote.webp", dimensions: [460, 760], zone: [0.1, 0.44, 0.8, 0.5], dos: { image: "/objets/tote.webp", dimensions: [460, 760], zone: [0.1, 0.44, 0.8, 0.5] }, modele: "totebag" },
  casquette: { image: "/objets/casquette.webp", dimensions: [579, 521], zone: [0.2, 0.17, 0.6, 0.42], modele: "cap", fil: 80 },
  coussin: { image: "/objets/coussin.webp", dimensions: [664, 637], zone: [0.13, 0.15, 0.74, 0.68], dos: { image: "/objets/coussin.webp", dimensions: [664, 637], zone: [0.13, 0.15, 0.74, 0.68] }, modele: "cushion" },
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
  body: { image: "/objets/body.webp", dimensions: [662, 737], zone: [0.27, 0.27, 0.46, 0.42], dos: { image: "/objets/body.webp", dimensions: [662, 737], zone: [0.27, 0.27, 0.46, 0.42] }, modele: "babybody" },
  coque: { image: "/objets/coque.webp", dimensions: [347, 703], zone: [0.1, 0.33, 0.8, 0.6], modele: "phonecase" },
  portecles: { image: "/objets/porte-cles.webp", dimensions: [702, 265], zone: [0.4, 0.12, 0.57, 0.76], dos: { image: "/objets/porte-cles.webp", dimensions: [702, 265], zone: [0.4, 0.12, 0.57, 0.76] }, modele: "keychain", fixe: true, fil: 80 },
  magique: { image: "/objets/magique.webp", dimensions: [558, 501], zone: [0.06, 0.2, 0.58, 0.64], modele: "mug", noir: true, fixe: true, courbe: 0.04 },
} as const satisfies Record<string, Objet>;

/** Les autres formes du catalogue : personnalisables dans L'établi, mais jamais montrées sur l'accueil. */
export const AUTRES_OBJETS = {
  short: {
    image: "/objets/short.webp",
    dimensions: [720, 648],
    zone: [0.057, 0.153, 0.877, 0.745],
    dos: { image: "/objets/short-dos.webp", dimensions: [720, 647], zone: [0.057, 0.152, 0.877, 0.746] },
    modele: "short",
  },
  sweat: {
    image: "/objets/sweat.webp",
    dimensions: [720, 709],
    zone: [0.29, 0.336, 0.424, 0.488],
    dos: { image: "/objets/sweat-dos.webp", dimensions: [720, 644], zone: [0.288, 0.283, 0.424, 0.537] },
    modele: "hoodie",
  },
  polo: {
    image: "/objets/polo.webp",
    dimensions: [710, 709],
    zone: [0.243, 0.223, 0.514, 0.643],
    dos: { image: "/objets/polo-dos.webp", dimensions: [710, 708], zone: [0.243, 0.162, 0.514, 0.644] },
    modele: "polo",
  },
  tablier: { image: "/objets/tablier.webp", dimensions: [469, 720], zone: [0.193, 0.411, 0.606, 0.487], modele: "apron" },
  tapis: { image: "/objets/tapis.webp", dimensions: [695, 580], zone: [0.047, 0.061, 0.898, 0.88], modele: "mousepad" },
  sacCordons: {
    image: "/objets/sac-cordons.webp",
    dimensions: [689, 607],
    zone: [0.216, 0.156, 0.557, 0.791],
    dos: { image: "/objets/sac-cordons.webp", dimensions: [689, 607], zone: [0.216, 0.156, 0.557, 0.791] },
    modele: "drawstring",
  },
  sacDos: { image: "/objets/sac-dos.webp", dimensions: [460, 720], zone: [0.183, 0.25, 0.647, 0.496], modele: "backpack" },
  carnet: { image: "/objets/carnet.webp", dimensions: [485, 699], zone: [0.066, 0.085, 0.752, 0.754], modele: "notebook" },
  bougie: { image: "/objets/bougie.webp", dimensions: [463, 612], zone: [0.126, 0.245, 0.778, 0.51], modele: "candle", courbe: 0.02 },
  plaque: { image: "/objets/plaque.webp", dimensions: [515, 689], zone: [0.089, 0.088, 0.82, 0.832], modele: "frame", fixe: true },
  portefeuille: { image: "/objets/portefeuille.webp", dimensions: [580, 463], zone: [0.068, 0.09, 0.861, 0.851], modele: "wallet", fixe: true },
  tshirtAmple: {
    image: "/objets/tshirt-ample.webp",
    dimensions: [720, 562],
    zone: [0.3, 0.2, 0.4, 0.66],
    dos: { image: "/objets/tshirt-ample-dos.webp", dimensions: [720, 564], zone: [0.3, 0.13, 0.4, 0.73] },
    modele: "loosetshirt",
  },
  colRond: {
    image: "/objets/sweat-col-rond.webp",
    dimensions: [720, 663],
    zone: [0.29, 0.24, 0.42, 0.58],
    dos: { image: "/objets/sweat-col-rond-dos.webp", dimensions: [720, 663], zone: [0.29, 0.14, 0.42, 0.68] },
    modele: "crewneck",
  },
  bob: { image: "/objets/bob.webp", dimensions: [720, 528], zone: [0.26, 0.22, 0.48, 0.38], modele: "buckethat", fil: 80 },
  bonnet: { image: "/objets/bonnet.webp", dimensions: [711, 720], zone: [0.17, 0.715, 0.66, 0.22], modele: "beanie", fil: 100 },
  gobelet: {
    image: "/objets/gobelet.webp",
    dimensions: [343, 720],
    zone: [0.15, 0.1, 0.7, 0.72],
    modele: "tumbler",
    courbe: 0.005,
    corps: [[0, 0.046], [0.1, 0.042], [0.2, 0.038], [0.36, 0.0355], [0.62, 0.0355], [0.8, 0.038], [0.9, 0.042], [1, 0.046], [1, 1], [0, 1]],
    maille: 0.045,
  },
  trousse: { image: "/objets/trousse.webp", dimensions: [720, 546], zone: [0.09, 0.2, 0.82, 0.7], modele: "pouch" },
  tshirtEnfant: {
    image: "/objets/tshirt-enfant.webp",
    dimensions: [720, 641],
    zone: [0.27, 0.23, 0.46, 0.62],
    dos: { image: "/objets/tshirt-enfant-dos.webp", dimensions: [720, 640], zone: [0.27, 0.13, 0.46, 0.72] },
    modele: "kidstshirt",
  },
  // Crème à col bordeaux, la photo du vendeur : à proposer en « blanc » seulement, une teinte prendrait aussi le col. Pas de photo du dos.
  poloLong: { image: "/objets/polo-long.webp", dimensions: [689, 720], zone: [0.23, 0.355, 0.53, 0.57], modele: "longpolo" },
  affiche: { image: "/objets/affiche.webp", dimensions: [536, 720], zone: [0.0336, 0.025, 0.9347, 0.9514], modele: "poster", fixe: true, net: true },
  plaid: { image: "/objets/plaid.webp", dimensions: [551, 720], zone: [0.038, 0.031, 0.916, 0.938], modele: "blanket", net: true },
  // Disque mesuré sur la photo (718 px de large), rentré de 3 px pour rester en deçà de sa tranche.
  sousVerre: { image: "/objets/sous-verre.webp", dimensions: [720, 720], zone: [4 / 720, 4 / 720, 712 / 720, 712 / 720], modele: "coaster", rond: true },
  badge: { image: "/objets/badge.webp", dimensions: [720, 718], zone: [4 / 720, 3 / 718, 712 / 720, 712 / 718], modele: "badge", rond: true },
  tapisBureau: { image: "/objets/tapis-bureau.webp", dimensions: [720, 313], zone: [0.014, 0.032, 0.972, 0.936], modele: "deskmat", net: true },
  cleUsb: { image: "/objets/cle-usb.webp", dimensions: [665, 216], zone: [0.527, 0.242, 0.448, 0.517], modele: "usb", fixe: true },
} as const satisfies Record<string, Objet>;

export type CleObjet = keyof typeof OBJETS;
export type CleToutObjet = CleObjet | keyof typeof AUTRES_OBJETS;
export const TOUS_OBJETS: Record<CleToutObjet, Objet> = { ...OBJETS, ...AUTRES_OBJETS };

/**
 * L'objet dessiné d'un gabarit de produit ; chaque gabarit a le sien (catalog-custom.test.ts). Le mug magique partage
 * celui de la tasse : un produit proposé en charbon et pas en blanc prend l'objet noir.
 */
export function objetDuModele(modele: string, couleurs: readonly string[] = []): CleToutObjet | null {
  const sombre = couleurs.includes("charbon") && !couleurs.includes("blanc");
  const cles = (Object.keys(TOUS_OBJETS) as CleToutObjet[]).filter((cle) => TOUS_OBJETS[cle].modele === modele);
  return (sombre && cles.find((cle) => TOUS_OBJETS[cle].noir)) || (cles.find((cle) => !TOUS_OBJETS[cle].noir) ?? null);
}

type Vue = Pick<Objet, "image" | "dimensions" | "zone">;
export type FaceObjet = "devant" | "dos";
/** Photo, dimensions et zone d'une face. */
export const vueDe = (objet: CleToutObjet, face: FaceObjet = "devant"): Vue => (face === "dos" && TOUS_OBJETS[objet].dos) || TOUS_OBJETS[objet];

/**
 * Zone où se pose le dessin, en part de la photo. `rapport` : hauteur sur largeur de la surface que le vendeur a mesurée ;
 * la zone est alors la plus grande à ces proportions, centrée dans celle de la photo. L'aperçu et le fichier
 * d'impression ont ainsi exactement la même forme.
 */
export function zoneUtile(objet: CleToutObjet, face: FaceObjet = "devant", rapport?: number): [number, number, number, number] {
  const { dimensions, zone } = vueDe(objet, face);
  const [x, y, l, h] = zone;
  if (!rapport) return [x, y, l, h];
  const photo = (h * dimensions[1]) / (l * dimensions[0]);
  const [largeur, hauteur] = rapport > photo ? [(l * photo) / rapport, h] : [l, (h * rapport) / photo];
  return [x + (l - largeur) / 2, y + (h - hauteur) / 2, largeur, hauteur];
}

/** Hauteur sur largeur de la zone de la photo, quand le vendeur n'a rien mesuré. */
export function rapportPhoto(objet: CleToutObjet, face: FaceObjet = "devant"): number {
  const { dimensions, zone } = vueDe(objet, face);
  return (zone[3] * dimensions[1]) / (zone[2] * dimensions[0]);
}

/** Hauteur de l'objet dessiné à cette largeur, en pixels entiers. */
export function hauteurPour(objet: CleToutObjet, largeur: number, face: FaceObjet = "devant"): number {
  const [l, h] = vueDe(objet, face).dimensions;
  return Math.round((largeur * h) / l);
}
