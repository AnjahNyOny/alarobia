import type { CleDessin, CleForme, CleTressage } from "./dessins";
import type { ClePolice } from "./polices";
import type { CleUnivers } from "./univers";

/** Place d'un calque dans la zone d'impression : centre en % de la zone, rotation en degrés. */
type Place = { x: number; y: number; rotation?: number };

export type CalqueTexte = Place & {
  type: "texte";
  /** Le texte écrit ; « @ » y est remplacé par le prénom. */
  texte: string;
  police: ClePolice;
  couleur: string;
  /** Corps, en % de la hauteur de la zone ; réduit si le texte dépasse `largeurMax`. */
  taille: number;
  /** Largeur maximale, en % de la zone (98 par défaut) ; de la hauteur si le texte est couché. */
  largeurMax?: number;
  /** Courbure en arc : positive vers le haut, négative vers le bas. */
  arc?: number;
  contour?: string;
  /** Épaisseur du contour, en % du corps (14 par défaut). */
  epaisseur?: number;
};
/** Taille des autres calques : largeur en % de celle de la zone. */
export type CalqueForme = Place & { type: "forme"; forme: CleForme; couleur: string; taille: number; contour?: string; epaisseur?: number };
/** `couleur` : dessin en une seule teinte, au lieu de ses propres couleurs. */
export type CalqueDessin = Place & { type: "dessin"; dessin: CleDessin; taille: number; couleur?: string };
/** `source` : adresse de l'image. `decoupe` : forme qui la rogne, ou « libre » pour la garder entière. */
export type CalquePhoto = Place & { type: "photo"; source: string; decoupe: CleForme | "libre"; taille: number; contour?: string };
/** Un design tout fait (`univers.ts`), toujours imprimé. `textes` : un par texte de sa description, tels qu'ils sont peints. */
export type CalqueUnivers = Place & { type: "univers"; design: CleUnivers; textes: readonly string[]; taille: number };
export type Calque = CalqueTexte | CalqueForme | CalqueDessin | CalquePhoto | CalqueUnivers;

export type Creation = {
  /** Du premier plan le plus bas au plus haut. */
  calques: readonly Calque[];
  /** Brodée au lieu d'être imprimée (les photos restent imprimées). */
  broderie?: boolean;
  /** Motif tressé sur tout l'objet, sous les calques. */
  tressage?: CleTressage;
};

const NOIR = "#111111";
type Reglages<C extends Calque> = Partial<Omit<C, "type">>;
const texte = (mot: string, police: ClePolice, couleur: string, taille: number, x = 50, y = 50, plus: Reglages<CalqueTexte> = {}): CalqueTexte => ({ type: "texte", texte: mot, police, couleur, taille, x, y, ...plus });
const forme = (cle: CleForme, couleur: string, taille: number, x = 50, y = 50, plus: Reglages<CalqueForme> = {}): CalqueForme => ({ type: "forme", forme: cle, couleur, taille, x, y, ...plus });
const dessin = (cle: CleDessin, taille: number, x = 50, y = 50, plus: Reglages<CalqueDessin> = {}): CalqueDessin => ({ type: "dessin", dessin: cle, taille, x, y, ...plus });
const photo = (source: string, decoupe: CalquePhoto["decoupe"], taille: number, x = 50, y = 50, plus: Reglages<CalquePhoto> = {}): CalquePhoto => ({ type: "photo", source, decoupe, taille, x, y, ...plus });

const BRIQUE = "#C23B1E";
const NUIT = "#1F2547";
const CREME = "#FFF4DC";
const FEUILLAGE = "#0E6B47";

/**
 * Les créations montrées sur le site. Trois règles, tirées des références du 26/12/2026 (docs/redesign/references) :
 * le nom est le dessin et remplit la surface, jamais une légende sous un pictogramme ; deux ou trois encres ; les
 * dessins sont d'ici. Un texte court (« Soa ») et un long (« Votre nom ») doivent tenir tous les deux : `largeurMax`.
 */
export const CREATIONS = {
  vide: { calques: [] },
  nom: { calques: [texte("@", "haute", NOIR, 60)] },
  dada: {
    calques: [
      texte("DADA", "haute", BRIQUE, 60, 50, 24),
      texte("COOL", "haute", BRIQUE, 60, 50, 66),
      texte("depuis 1978", "baseball", NUIT, 24, 50, 45, { rotation: -7, contour: "#FFFFFF", epaisseur: 16 }),
      texte("Antananarivo", "enseigne", NUIT, 7, 50, 94),
    ],
  },
  photo: {
    calques: [
      forme("cercle", "#FFC933", 78, 50, 41),
      photo("/objets/photo-plante-detouree.webp", "libre", 62, 50, 41),
      texte("@", "beignet", "#F0378F", 46, 50, 82, { contour: "#FFFFFF", epaisseur: 13, largeurMax: 94 }),
    ],
  },
  royal: {
    broderie: true,
    calques: [texte("@", "baseball", NUIT, 78, 49, 40, { rotation: -7, largeurMax: 92 }), dessin("paraphe", 78, 53, 71, { rotation: -5 })],
  },
  taxi: {
    calques: [dessin("taxi", 100, 50, 47), texte("Direction la plage", "baseball", BRIQUE, 17, 50, 93, { rotation: -3 }), texte("@", "enseigne", NUIT, 13, 50, 32.6, { largeurMax: 58 })],
  },
  equipe: {
    calques: [
      texte("@", "bloc", BRIQUE, 26, 50, 13, { arc: 26 }),
      texte("10", "bloc", NUIT, 66, 50, 59, { contour: NUIT, epaisseur: 15, largeurMax: 90 }),
      texte("10", "bloc", BRIQUE, 66, 50, 59, { contour: "#FFFFFF", epaisseur: 6, largeurMax: 90 }),
    ],
  },
  mariage: {
    calques: [
      dessin("rameaux", 90, 50, 50),
      texte("Hery", "elegante", FEUILLAGE, 22, 50, 31, { largeurMax: 46 }),
      texte("&", "elegante", "#B98A1D", 15, 50, 47),
      texte("Soa", "elegante", FEUILLAGE, 22, 50, 63, { largeurMax: 46 }),
      texte("12 septembre 2026", "elegante", "#B98A1D", 6, 50, 77, { largeurMax: 36 }),
    ],
  },
  gateau: {
    calques: [texte("5", "beignet", "#F0378F", 112, 50, 38), dessin("maki", 60, 50, 57), texte("ans", "beignet", "#2F5BEA", 26, 50, 91)],
  },
  letchi: {
    calques: [dessin("verger", 100, 50, 50), texte("@", "beignet", "#E8264A", 32, 50, 50, { largeurMax: 78 })],
  },
  zebu: {
    broderie: true,
    calques: [dessin("zebu", 88, 50, 35), texte("Mora mora", "western", "#6B2A12", 24, 50, 82)],
  },
  tiako: {
    calques: [
      texte("tiako", "beignet", "#FFB3D1", 38, 50, 16),
      texte("tiako", "beignet", "#F77FB4", 38, 50, 39),
      texte("tiako", "beignet", "#F0378F", 38, 50, 62),
      texte("ianao", "beignet", "#E8203F", 38, 50, 85),
    ],
  },
  joueur: {
    calques: [
      texte("@", "haute", "#FFFFFF", 30, 50, 13, { contour: NOIR, epaisseur: 5 }),
      texte("@", "haute", "#FFFFFF", 30, 50, 38, { contour: NOIR, epaisseur: 5 }),
      texte("@", "haute", "#7A5CF0", 30, 50, 63),
      texte("@", "haute", "#FFFFFF", 30, 50, 88, { contour: NOIR, epaisseur: 5 }),
    ],
  },
  orchidee: {
    broderie: true,
    calques: [dessin("orchidee", 66, 50, 34), texte("@", "elegante", CREME, 36, 50, 84, { largeurMax: 90 })],
  },
  harona: { broderie: true, calques: [dessin("harona", 50, 50, 40), texte("@", "ronde", "#4A3596", 32, 50, 90)] },
  maki: { calques: [dessin("maki", 84, 50, 38), texte("@", "beignet", "#FF7A1F", 34, 50, 88)] },
  papillon: { calques: [dessin("papillon", 98, 50, 36), texte("@", "elegante", CREME, 24, 50, 84, { largeurMax: 88 })] },
  nosybe: {
    calques: [dessin("couchant", 96, 50, 37), dessin("baobabs", 92, 50, 40), texte("NOSY BE", "haute", "#3A1638", 34, 50, 88)],
  },
  cle: { calques: [texte("@", "western", "#5B2B0E", 74, 50, 50, { largeurMax: 88 })] },
  foot: {
    calques: [
      forme("blason", NUIT, 96, 50, 50),
      forme("blason", "#FFC933", 88, 50, 50),
      forme("blason", NUIT, 82, 50, 50),
      texte("FC", "bloc", "#FFC933", 16, 50, 23),
      texte("@", "bloc", "#FFFFFF", 32, 50, 45, { largeurMax: 68 }),
      dessin("ballon", 24, 50, 73),
    ],
  },
  tresse: { tressage: "rose", calques: [forme("losange", "#FFFFFF", 96), texte("@", "elegante", "#7A0A40", 34, 50, 50, { largeurMax: 66 })] },
  tresseb: { tressage: "bleu", calques: [forme("losange", "#FFD21F", 96), texte("@", "elegante", "#0B1A4A", 34, 50, 50, { largeurMax: 66 })] },
  debout: { calques: [texte("@", "haute", "#E8431F", 84, 50, 50, { rotation: -90, largeurMax: 96 })] },
  debout2: { calques: [dessin("marguerites", 100, 50, 15), texte("@", "beignet", "#E8431F", 60, 50, 64, { rotation: -90, largeurMax: 62 })] },
  bois: { calques: [texte("@", "western", "#5B2B0E", 46, 56, 50, { largeurMax: 74 })] },
  ecusson: {
    broderie: true,
    calques: [forme("cercle", "#3A1638", 100), forme("cercle", "#FFC933", 95), forme("cercle", "#FFF4DC", 88), dessin("couchant", 74, 50, 46), dessin("baobabs", 66, 50, 50)],
  },
} as const satisfies Record<string, Creation>;

export type CleCreation = keyof typeof CREATIONS;

/** La création écrit-elle un prénom ? */
export const afficheUnNom = (creation: Creation) => creation.calques.some((c) => c.type === "texte" && c.texte.includes("@"));
