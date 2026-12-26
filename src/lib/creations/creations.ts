import type { CleDessin, CleForme, CleTressage } from "./dessins";
import type { ClePolice } from "./polices";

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
export type Calque = CalqueTexte | CalqueForme | CalqueDessin | CalquePhoto;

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

/** Les créations montrées sur le site. */
export const CREATIONS = {
  vide: { calques: [] },
  nom: { calques: [texte("@", "enseigne", NOIR, 40)] },
  dada: { calques: [dessin("couchant", 74, 50, 52), texte("Dada cool", "groovy", "#FF5A36", 22, 50, 20, { arc: 30 }), texte("depuis 1978", "manuscrite", NOIR, 15, 50, 91)] },
  photo: { calques: [photo("/objets/photo-plante.webp", "fleur", 78, 50, 42, { contour: "#F0378F" }), texte("@", "tropical", "#F0378F", 24, 50, 87, { contour: "#FFFFFF", epaisseur: 18 })] },
  royal: { broderie: true, calques: [forme("couronne", "#FFC933", 34, 50, 22), texte("@", "festival", "#F0378F", 44, 50, 66)] },
  taxi: { calques: [dessin("taxi", 74, 50, 48), texte("Direction la plage", "marqueur", NOIR, 12, 50, 89), texte("@", "enseigne", "#4A3596", 14, 50, 10)] },
  equipe: { calques: [texte("@", "enseigne", "#FFFFFF", 17, 50, 13, { arc: 22 }), texte("10", "enseigne", "#FFFFFF", 62, 50, 58, { contour: "#FF5A36", epaisseur: 9 })] },
  mariage: { calques: [dessin("anneaux", 40, 50, 25), texte("Hery & Soa", "calligraphie", "#8A3412", 34, 50, 64), texte("12 septembre 2026", "affiche", "#8A3412", 9, 50, 90)] },
  gateau: {
    calques: [
      dessin("gateau", 58, 50, 40),
      texte("5 ans !", "bd", "#2F5BEA", 24, 50, 83, { rotation: -6, contour: "#FFFFFF", epaisseur: 16 }),
      forme("etoile", "#FFC933", 13, 14, 20, { rotation: -14 }),
      forme("etoile", "#F0378F", 10, 87, 30, { rotation: 12 }),
    ],
  },
  letchi: {
    calques: [
      dessin("letchi", 36, 24, 24, { rotation: -12 }),
      dessin("letchi", 30, 76, 20, { rotation: 20 }),
      dessin("letchi", 30, 20, 76, { rotation: 14 }),
      dessin("letchi", 36, 77, 78, { rotation: -16 }),
      texte("@", "groovy", "#0E8F5B", 26, 50, 51),
    ],
  },
  zebu: { broderie: true, calques: [dessin("zebu", 58, 50, 38), texte("Mora mora", "western", "#8A3412", 20, 50, 88)] },
  tiako: { calques: [forme("coeur", "#F0378F", 92), texte("Tiako", "groovy", "#FFFFFF", 21, 50, 33), texte("ianao", "groovy", "#FFFFFF", 17, 50, 53)] },
  joueur: { calques: [forme("eclair", "#FFC933", 62, 50, 46, { rotation: 8 }), texte("JOUEUR 1", "pixel", "#B9A8F6", 14, 50, 50, { contour: NOIR, epaisseur: 30 }), texte("@", "pixel", "#FFFFFF", 8, 50, 92)] },
  orchidee: { broderie: true, calques: [dessin("orchidee", 50, 50, 34), texte("@", "calligraphie", "#F0378F", 34, 50, 80)] },
  harona: { broderie: true, calques: [dessin("harona", 46, 50, 34), texte("@", "ronde", "#4A3596", 26, 50, 86)] },
  papillon: { calques: [dessin("papillon", 70, 50, 40), texte("@", "gothique", NOIR, 26, 50, 86)] },
  nosybe: { calques: [texte("NOSY BE", "disco", "#F0378F", 30, 50, 20), dessin("couchant", 58, 50, 64)] },
  cle: { calques: [forme("coeur", "#FF5A36", 62, 21), texte("@", "enseigne", NOIR, 46, 66, 50, { largeurMax: 58 })] },
  foot: { calques: [dessin("ballon", 58, 50, 40), texte("@", "bd", "#0E8F5B", 26, 50, 85)] },
  tresse: { tressage: "rose", calques: [forme("losange", "#FFFFFF", 92), texte("@", "enseigne", "#7A0A40", 22, 50, 50, { largeurMax: 62 })] },
  tresseb: { tressage: "bleu", calques: [forme("losange", "#FFD21F", 92), texte("@", "enseigne", "#0B1A4A", 22, 50, 50, { largeurMax: 62 })] },
  debout: { calques: [texte("@", "festival", "#FF5A36", 78, 50, 50, { rotation: -90, largeurMax: 86 })] },
  debout2: { calques: [forme("soleil", "#FFC933", 70, 50, 16), texte("@", "bulles", "#2F5BEA", 80, 50, 62, { rotation: -90, largeurMax: 66 })] },
  bois: { calques: [texte("@", "western", "#5B2B0E", 46, 56, 50, { largeurMax: 74 })] },
  ecusson: { broderie: true, calques: [forme("badge", "#FFD0E4", 98), forme("badge", "#F0378F", 90), forme("cercle", "#FFF4C9", 78), dessin("harona", 54, 50, 49)] },
} as const satisfies Record<string, Creation>;

export type CleCreation = keyof typeof CREATIONS;

/** La création écrit-elle un prénom ? */
export const afficheUnNom = (creation: Creation) => creation.calques.some((c) => c.type === "texte" && c.texte.includes("@"));
