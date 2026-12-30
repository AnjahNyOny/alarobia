import { prixBroderieCents } from "./creations/broderie";
import { CREATIONS, type CleCreation, type Creation } from "./creations/creations";
import type { ColorisHarona } from "./creations/harona";
import { CREATIONS_SANS_NOM } from "./creations/images";
import { OBJETS, type CleObjet, type Objet } from "./creations/objets";
import { customizerOptions } from "./customization";
import { estimateDelivery, type DeliveryDelay } from "./shipping";

/** Ce que l'accueil montre et comment il le relie aux produits réellement en vente. Lu par le serveur seulement. */

export type ProduitPersonnalisable = {
  id: string;
  slug: string;
  name: string;
  priceCents: number;
  stock: number;
  featured: boolean;
  createdAt: Date;
  customTemplate: string;
  customColors: string;
  customTextMax: number;
  customImage: boolean;
  customSurchargeCents: number;
};

/** Le mug magique a le gabarit de la tasse : c'est la couleur proposée qui les distingue. */
const estNoir = (p: ProduitPersonnalisable) => {
  const couleurs = customizerOptions(p)?.colors ?? [];
  return couleurs.includes("charbon") && !couleurs.includes("blanc");
};
export const correspond = (p: ProduitPersonnalisable, cle: CleObjet) => {
  const objet: Objet = OBJETS[cle];
  return p.customTemplate === objet.modele && (objet.modele !== "mug" || estNoir(p) === Boolean(objet.noir));
};

const accepteLeBlanc = (p: ProduitPersonnalisable) => customizerOptions(p)?.colors.includes("blanc") ?? false;

/** Le meilleur produit d'abord : blanc comme sur les photos, mis en avant, le moins cher, puis le plus ancien. */
const parPreference = (a: ProduitPersonnalisable, b: ProduitPersonnalisable) =>
  Number(accepteLeBlanc(b)) - Number(accepteLeBlanc(a)) ||
  Number(b.featured) - Number(a.featured) ||
  a.priceCents - b.priceCents ||
  a.createdAt.getTime() - b.createdAt.getTime() ||
  (a.id < b.id ? -1 : 1);

/** Le produit qui représente chaque objet dessiné. Plusieurs produits partagent un gabarit (tasse, mug magique…) ; un objet sans produit en stock est absent. */
export function produitsParObjet<P extends ProduitPersonnalisable>(produits: readonly P[]): Partial<Record<CleObjet, P>> {
  const tries = produits.filter((p) => p.stock > 0).sort(parPreference);
  const cles = Object.keys(OBJETS) as CleObjet[];
  return Object.fromEntries(cles.flatMap((cle) => tries.filter((p) => correspond(p, cle)).slice(0, 1).map((p) => [cle, p])));
}

/** Prix d'une création sur une face : l'objet, plus la broderie si elle est brodée, l'impression sinon. */
export function prixCreation(produit: Pick<ProduitPersonnalisable, "priceCents" | "customSurchargeCents">, objet: CleObjet, creation: CleCreation) {
  const { broderie }: Creation = CREATIONS[creation];
  return produit.priceCents + (broderie ? prixBroderieCents(objet, creation) : Math.max(produit.customSurchargeCents, 0));
}

/** Objets déjà dans le harona à l'arrivée : tous sauf le T-shirt, à moins qu'il ne soit seul. */
export const cochesAuDepart = (objets: readonly CleObjet[]) => (objets.length > 1 ? objets.filter((o) => o !== "tshirt") : [...objets]);

/** Jours ouvrés pour fabriquer un objet imprimé, avant de le livrer. */
const FABRICATION_IMPRIME = 1;

/** Jour de livraison au plus tard d'un objet imprimé commandé `aujourdhui` (date du calendrier malgache). */
export function dateSiCommandeAujourdhui(aujourdhui: Date, zone: DeliveryDelay) {
  return estimateDelivery(aujourdhui, { minDays: zone.minDays + FABRICATION_IMPRIME, maxDays: zone.maxDays + FABRICATION_IMPRIME });
}

/** « un coussin, un sac et une tasse ». `et` est traduit par l'appelant. */
export const enListe = (elements: readonly string[], et: string) =>
  elements.length < 2 ? elements.join("") : `${elements.slice(0, -1).join(", ")} ${et} ${elements.at(-1)}`;

const JAUNE = "#FFC933";
const ROSE = "#FFD0E4";
const VERT = "#0E8F5B";
const NUIT = "#1F2547";

export type Modele = { objet: CleObjet; creation: CleCreation; couleur?: string };

/** Le harona du héros, dans l'ordre des puces. Place en part de la largeur du harona (dessiné à 640 px), `plan` : ordre d'empilement. */
export const HEROS = [
  { objet: "tasse", creation: "photo", x: 216, y: 58, largeur: 190, rotation: -6, plan: 4 },
  { objet: "tshirt", creation: "dada", x: 40, y: -292, largeur: 300, rotation: -4, plan: 1 },
  { objet: "tote", creation: "letchi", x: 6, y: -196, largeur: 232, rotation: -10, plan: 2 },
  { objet: "casquette", creation: "royal", couleur: JAUNE, x: 404, y: 46, largeur: 220, rotation: 9, plan: 5 },
  { objet: "coussin", creation: "tiako", x: 376, y: -160, largeur: 262, rotation: 11, plan: 1 },
  { objet: "gourde", creation: "debout2", couleur: ROSE, x: 272, y: -216, largeur: 98, rotation: 4, plan: 3 },
] as const satisfies readonly (Modele & { x: number; y: number; largeur: number; rotation: number; plan: number })[];
export const LARGEUR_HEROS = 640;

export const TECHNIQUES = [
  { cle: "texte", objet: "tshirt", creation: "taxi" },
  { cle: "photo", objet: "tasse", creation: "photo" },
  { cle: "dessin", objet: "tote", creation: "letchi" },
  { cle: "forme", objet: "coussin", creation: "tiako", couleur: JAUNE },
  { cle: "brode", objet: "casquette", creation: "harona", couleur: ROSE },
  { cle: "tresse", objet: "coussin", creation: "tresse" },
] as const satisfies readonly (Modele & { cle: string })[];

/** Les idées ; `x`, `y` et `largeur` : leur place sur ordinateur quand elles y sont toutes (maquette de 1440 px). */
export const IDEES = [
  { cle: "dada", objet: "tshirt", creation: "dada", x: 40, y: 330, largeur: 360 },
  { cle: "mariage", objet: "coussin", creation: "mariage", x: 450, y: 300, largeur: 330 },
  { cle: "zebu", objet: "tshirt", creation: "zebu", x: 850, y: 90, largeur: 330 },
  { cle: "tiako", objet: "tasse", creation: "tiako", x: 1200, y: 250, largeur: 200 },
  { cle: "orchidee", objet: "tote", creation: "orchidee", couleur: VERT, x: 70, y: 800, largeur: 235 },
  { cle: "joueur", objet: "tshirt", creation: "joueur", x: 380, y: 800, largeur: 350 },
  { cle: "papillon", objet: "coque", creation: "papillon", couleur: NUIT, x: 1215, y: 640, largeur: 150 },
  { cle: "letchi", objet: "body", creation: "letchi", x: 810, y: 730, largeur: 320 },
] as const satisfies readonly (Modele & { cle: string; x: number; y: number; largeur: number })[];

/** Largeur d'une idée sur téléphone, en pixels : sa part des 236 px de la vignette (`w-59`, idees.tsx). */
export const largeurIdeeTel = ({ largeur }: { largeur: number }) => Math.round(Math.min(1, largeur / 320) * 236);

/**
 * Largeur à demander sur téléphone pour une image que les idées montrent aussi, plus grande : la même, pour que le
 * navigateur ne télécharge qu'un fichier. `undefined` si aucune idée n'a cette image ; un prénom en fait une autre.
 */
export function largeurMemeIdee({ objet, creation, couleur }: Modele): number | undefined {
  if (!CREATIONS_SANS_NOM.includes(creation)) return undefined;
  const idee = (IDEES as readonly (Modele & { largeur: number })[]).find((i) => i.objet === objet && i.creation === creation && i.couleur === couleur);
  return idee && largeurIdeeTel(idee);
}

type Cadeau = { nom: string; coloris: ColorisHarona; encre: string; largeur: number; objets: readonly (Modele & { x: number; y: number; largeur: number; rotation: number })[] };

/** Des idées de haronas, une par personne. Les objets sont placés en pixels dans un harona de `largeur`. */
export const CADEAUX: readonly Cadeau[] = [
  {
    nom: "Neny",
    coloris: "rose",
    encre: "#ffffff",
    largeur: 330,
    objets: [
      { objet: "coussin", creation: "tresse", x: 178, y: -66, rotation: 10, largeur: 154 },
      { objet: "tote", creation: "orchidee", couleur: VERT, x: 4, y: -124, rotation: -9, largeur: 122 },
      { objet: "tasse", creation: "tiako", x: 112, y: 20, rotation: 4, largeur: 104 },
    ],
  },
  {
    nom: "Dada",
    coloris: "vert",
    encre: "#ffffff",
    largeur: 290,
    objets: [
      { objet: "casquette", creation: "royal", couleur: JAUNE, x: -6, y: -34, rotation: -8, largeur: 164 },
      { objet: "tasse", creation: "foot", x: 168, y: -4, rotation: 8, largeur: 112 },
    ],
  },
  {
    nom: "Zoky",
    coloris: "bleu",
    encre: "#ffffff",
    largeur: 380,
    objets: [
      { objet: "tshirt", creation: "equipe", x: 44, y: -88, rotation: -5, largeur: 250 },
      { objet: "gourde", creation: "debout2", couleur: ROSE, x: 262, y: -128, rotation: 9, largeur: 66 },
    ],
  },
  {
    nom: "Bebe",
    coloris: "jaune",
    encre: "#111111",
    largeur: 310,
    objets: [
      { objet: "coussin", creation: "tresseb", x: 14, y: -66, rotation: -7, largeur: 170 },
      { objet: "tasse", creation: "photo", x: 190, y: 0, rotation: 7, largeur: 110 },
    ],
  },
];

/** Textiles qu'on peut broder ; la casquette d'abord, c'est elle qu'ouvre le bouton. */
export const A_BRODER = ["casquette", "tshirt", "tote", "coussin", "body"] as const satisfies readonly CleObjet[];
