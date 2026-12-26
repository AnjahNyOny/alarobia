import type { CleCreation } from "./creations";
import { hauteurPour, type CleObjet } from "./objets";

/**
 * Les images fabriquées à l'avance par `node scripts/creations.mjs` : quelles créations, sous quel nom, à quelle
 * taille. Lu par le script, par les composants et par les tests. N'importe ni les créations ni le moteur : ce module
 * part dans le JavaScript de l'accueil.
 */

export type ImageCreation = { objet: CleObjet | null; creation: CleCreation; nom?: string; couleur?: string };

/** Créations qui n'écrivent aucun prénom : une seule image pour tout le monde (tenu à jour par donnees.test.ts). */
export const CREATIONS_SANS_NOM: readonly CleCreation[] = ["vide", "dada", "mariage", "gateau", "zebu", "tiako", "nosybe", "ecusson"];

/** Largeur des images, en pixels : à peu près deux fois leur plus grande taille à l'écran. */
const LARGEURS: Record<CleObjet, number> = { tshirt: 720, coussin: 720, body: 720, casquette: 720, tasse: 720, tote: 480, gourde: 260, coque: 400, portecles: 480, magique: 720 };
const LARGEUR_ECUSSON = 1200;

/** Dimensions de l'image d'un objet ; `null` : création seule, sans objet (l'écusson brodé). */
export function dimensionsCreation(objet: CleObjet | null): { width: number; height: number } {
  if (!objet) return { width: LARGEUR_ECUSSON, height: LARGEUR_ECUSSON };
  return { width: LARGEURS[objet], height: hauteurPour(objet, LARGEURS[objet]) };
}

const BLANC = "#ffffff";
const couleurDe = (couleur?: string) => (couleur && couleur.toLowerCase() !== BLANC ? couleur.toLowerCase() : "");
const enNomDeFichier = (texte: string) =>
  texte.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** Adresse de l'image d'une création, qu'elle ait été fabriquée ou non (voir `imageFabriquee`). */
export function imageCreation(objet: CleObjet | null, creation: CleCreation, nom = "", couleur?: string): string {
  const morceaux = [objet, creation, CREATIONS_SANS_NOM.includes(creation) ? "" : enNomDeFichier(nom), couleurDe(couleur).slice(1)];
  return `/creations/${morceaux.filter(Boolean).join("-")}.webp`;
}

const ROSE = "#FFD0E4";
const BLEU = "#2F5BEA";
const JAUNE = "#FFC933";
const ORANGE = "#FF5A36";
const VERT = "#0E8F5B";
const NOIR = "#1B1B1B";
const LILAS = "#B9A8F6";

const pour = (nom: string, images: [CleObjet, CleCreation, string?][]): ImageCreation[] =>
  images.map(([objet, creation, couleur]) => ({ objet, creation, couleur, ...(CREATIONS_SANS_NOM.includes(creation) ? {} : { nom }) }));

export const IMAGES_CREATIONS: readonly ImageCreation[] = [
  ...pour("Miora", [
    ["tasse", "photo"],
    ["tote", "letchi"],
    ["gourde", "debout2", ROSE],
    ["coussin", "tiako"],
    ["casquette", "royal", BLEU],
    ["tshirt", "taxi", ROSE],
    ["coussin", "tiako", JAUNE],
    ["casquette", "harona", JAUNE],
    ["coussin", "tresse"],
    ["tshirt", "dada"],
    ["coussin", "mariage"],
    ["tshirt", "zebu", "#F6E7C8"],
    ["tasse", "tiako"],
    ["tote", "orchidee", VERT],
    ["tshirt", "joueur", NOIR],
    ["coque", "papillon", JAUNE],
    ["body", "letchi"],
    ["tshirt", "equipe", ORANGE],
    ["coussin", "tresseb"],
    ["body", "harona"],
    ["coque", "papillon", LILAS],
    ["portecles", "cle"],
    ["magique", "tiako"],
    ["tshirt", "equipe", VERT],
    ["tshirt", "gateau"],
    ["gourde", "debout"],
    ["casquette", "royal", VERT],
  ]),
  ...pour("Neny", [["coussin", "tresse"], ["tote", "orchidee", VERT]]),
  ...pour("Dada", [["casquette", "royal", BLEU], ["tasse", "foot"], ["tasse", "debout"]]),
  ...pour("Zoky", [["tshirt", "equipe", ORANGE], ["gourde", "debout2", ROSE], ["gourde", "debout", JAUNE]]),
  ...pour("Bebe", [["coussin", "tresseb"], ["tasse", "photo"]]),
  ...pour("Hery", [["tshirt", "equipe", VERT], ["gourde", "debout", VERT], ["tasse", "debout"]]),
  ...pour("Tahina", [["tshirt", "equipe", BLEU], ["gourde", "debout", BLEU]]),
  ...pour("Soa", [["tshirt", "equipe", "#7A5CF0"], ["gourde", "debout"], ["tote", "letchi"], ["casquette", "harona", JAUNE]]),
  ...pour("Rivo", [["tshirt", "equipe", NOIR]]),
  { objet: null, creation: "ecusson" },
];

/** Images déjà fabriquées d'une création : prénom → adresse. La clé vide vaut pour une création sans prénom. */
export function imagesParNom(objet: CleObjet | null, creation: CleCreation, couleur?: string): Record<string, string> {
  return Object.fromEntries(
    IMAGES_CREATIONS.filter((i) => i.objet === objet && i.creation === creation && couleurDe(i.couleur) === couleurDe(couleur)).map((i) => [
      i.nom ?? "",
      imageCreation(objet, creation, i.nom, couleur),
    ]),
  );
}

/** Adresse de l'image si elle existe pour ce prénom, écrit exactement ainsi ; sinon `null`, et il faut la peindre. */
export function imageFabriquee(objet: CleObjet | null, creation: CleCreation, nom: string, couleur?: string): string | null {
  return imagesParNom(objet, creation, couleur)[CREATIONS_SANS_NOM.includes(creation) ? "" : nom] ?? null;
}
