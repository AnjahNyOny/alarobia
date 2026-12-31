import type { CleCreation } from "./creations";
import { hauteurPour, type CleToutObjet } from "./objets";

/**
 * Les images fabriquées à l'avance par `node scripts/creations.mjs` : quelles créations, sous quel nom, à quelle
 * taille. Lu par le script, par les composants et par les tests. N'importe ni les créations ni le moteur : ce module
 * part dans le JavaScript de l'accueil.
 */

export type ImageCreation = { objet: CleToutObjet | null; creation: CleCreation; nom?: string; couleur?: string; /** Un dessin pensé brodé, montré imprimé (`Montre`, vitrine.ts). */ imprime?: true };

/** Créations qui n'écrivent aucun prénom : une seule image pour tout le monde (tenu à jour par donnees.test.ts). */
export const CREATIONS_SANS_NOM: readonly CleCreation[] = ["vide", "dada", "mariage", "gateau", "zebu", "tiako", "nosybe", "ecusson"];

/** Largeur des images, en pixels : à peu près deux fois leur plus grande taille à l'écran. */
const LARGEURS: Partial<Record<CleToutObjet, number>> = { tshirt: 720, coussin: 720, body: 720, casquette: 720, tasse: 720, tote: 480, gourde: 260, coque: 400, portecles: 480, magique: 720 };
/** Les objets qui ne se montrent qu'au catalogue : deux fois leur largeur dans une carte. */
const LARGEUR_AUTRES = 560;
const LARGEUR_ECUSSON = 1200;

/** Dimensions de l'image d'un objet ; `null` : création seule, sans objet (l'écusson brodé). */
export function dimensionsCreation(objet: CleToutObjet | null): { width: number; height: number } {
  if (!objet) return { width: LARGEUR_ECUSSON, height: LARGEUR_ECUSSON };
  const width = LARGEURS[objet] ?? LARGEUR_AUTRES;
  return { width, height: hauteurPour(objet, width) };
}

const BLANC = "#ffffff";
const couleurDe = (couleur?: string) => (couleur && couleur.toLowerCase() !== BLANC ? couleur.toLowerCase() : "");
const enNomDeFichier = (texte: string) =>
  texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Adresse de l'image d'une création, qu'elle ait été fabriquée ou non (voir `imageFabriquee`). */
export function imageCreation(objet: CleToutObjet | null, creation: CleCreation, nom = "", couleur?: string, imprime = false): string {
  const morceaux = [objet, creation, CREATIONS_SANS_NOM.includes(creation) ? "" : enNomDeFichier(nom), couleurDe(couleur).slice(1), imprime && "imprime"];
  return `/creations/${morceaux.filter(Boolean).join("-")}.webp`;
}

const ROSE = "#FFD0E4";
const JAUNE = "#FFC933";
const VERT = "#0E8F5B";
const LILAS = "#B9A8F6";
const VANILLE = "#EADFC4";
const NUIT = "#1F2547";

const pour = (nom: string, images: [CleToutObjet, CleCreation, string?][], imprime?: true): ImageCreation[] =>
  images.map(([objet, creation, couleur]) => ({ objet, creation, couleur, ...(imprime && { imprime }), ...(CREATIONS_SANS_NOM.includes(creation) ? {} : { nom }) }));

export const IMAGES_CREATIONS: readonly ImageCreation[] = [
  ...pour("Miora", [
    ["tasse", "photo"],
    ["tote", "letchi"],
    ["gourde", "debout2", ROSE],
    ["coussin", "tiako"],
    ["casquette", "royal", JAUNE],
    ["tshirt", "taxi"],
    ["coussin", "tiako", JAUNE],
    ["casquette", "harona", ROSE],
    ["coussin", "tresse"],
    ["tshirt", "dada"],
    ["coussin", "mariage"],
    ["tshirt", "zebu"],
    ["tasse", "tiako"],
    ["tote", "orchidee", VERT],
    ["tshirt", "joueur"],
    ["coque", "papillon", NUIT],
    ["body", "letchi"],
    ["tshirt", "equipe"],
    ["coussin", "tresseb"],
    ["body", "maki"],
    ["tasse", "maki"],
    ["tasse", "joueur"],
    ["coque", "maki"],
    ["portecles", "cle"],
    ["magique", "tiako"],
    ["tshirt", "gateau"],
    ["tshirt", "nosybe"],
    ["gourde", "debout"],
  ]),
  // Le reste du catalogue (`CREATIONS_AUTRES`, catalogue.ts).
  ...pour("Miora", [
    ["tshirtAmple", "nosybe"],
    ["tshirtEnfant", "maki"],
    ["polo", "foot"],
    ["sweat", "equipe"],
    ["colRond", "dada"],
    ["bonnet", "nom"],
    ["sacCordons", "joueur"],
    ["tablier", "letchi"],
    ["gobelet", "debout2"],
    ["bougie", "letchi"],
    ["plaque", "mariage"],
    ["affiche", "taxi"],
    ["plaid", "letchi"],
    ["sousVerre", "nom"],
    ["badge", "nom"],
    ["carnet", "joueur"],
    ["trousse", "letchi"],
    ["tapis", "tiako"],
    ["tapisBureau", "nom"],
    ["cleUsb", "cle"],
  ]),
  ...pour("Miora", [["poloLong", "royal"], ["short", "royal"], ["bob", "royal"], ["sacDos", "harona"], ["portefeuille", "royal"]], true),
  ...pour("Neny", [["coussin", "tresse"], ["tote", "orchidee", VERT]]),
  ...pour("Dada", [["casquette", "royal", JAUNE], ["tasse", "foot"], ["tasse", "debout"]]),
  ...pour("Zoky", [["tshirt", "equipe"], ["gourde", "debout2", ROSE], ["gourde", "debout", JAUNE]]),
  ...pour("Bebe", [["coussin", "tresseb"], ["tasse", "maki"]]),
  ...pour("Hery", [["tshirt", "equipe"], ["gourde", "debout", LILAS], ["tasse", "debout"]]),
  ...pour("Tahina", [["tshirt", "equipe"], ["gourde", "debout", VANILLE]]),
  ...pour("Soa", [["tshirt", "equipe"], ["gourde", "debout"], ["tote", "letchi"], ["casquette", "harona", ROSE]]),
  ...pour("Rivo", [["tshirt", "equipe"]]),
  { objet: null, creation: "ecusson" },
  // Les dessins brodés, imprimés : tant que la broderie n'est pas en vente.
  ...pour("Miora", [["casquette", "royal", JAUNE], ["casquette", "harona", ROSE], ["tshirt", "zebu"], ["tote", "orchidee", VERT]], true),
  ...pour("Neny", [["tote", "orchidee", VERT]], true),
  ...pour("Dada", [["casquette", "royal", JAUNE]], true),
  ...pour("Soa", [["casquette", "harona", ROSE]], true),
];

/** Images déjà fabriquées d'une création : prénom → adresse. La clé vide vaut pour une création sans prénom. */
export function imagesParNom(objet: CleToutObjet | null, creation: CleCreation, couleur?: string, imprime = false): Record<string, string> {
  return Object.fromEntries(
    IMAGES_CREATIONS.filter((i) => i.objet === objet && i.creation === creation && couleurDe(i.couleur) === couleurDe(couleur) && Boolean(i.imprime) === imprime).map((i) => [
      i.nom ?? "",
      imageCreation(objet, creation, i.nom, couleur, imprime),
    ]),
  );
}

/** Adresse de l'image si elle existe pour ce prénom, écrit exactement ainsi ; sinon `null`, et il faut la peindre. */
export function imageFabriquee(objet: CleToutObjet | null, creation: CleCreation, nom: string, couleur?: string, imprime = false): string | null {
  return imagesParNom(objet, creation, couleur, imprime)[CREATIONS_SANS_NOM.includes(creation) ? "" : nom] ?? null;
}
