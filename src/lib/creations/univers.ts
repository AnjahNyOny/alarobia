import { katakana } from "./katakana";
import { POLICES_UNIVERS, TEXTES_UNIVERS } from "./univers-textes.js";

export { POLICES_UNIVERS };

/**
 * Les designs « univers » (docs/redesign/univers) : un dessin fabriqué à l'avance en image, et des textes vivants posés
 * dans leurs boîtes. Les données sont dans `univers-textes.js`, les images dans `public/univers`
 * (`node scripts/univers/couches.mjs`), la peinture dans `moteur-univers.ts`.
 */

/** Largeur (gauche, milieu, droite) puis hauteur (haut, milieu, bas). */
export type Ancre = `${"g" | "m" | "d"}${"h" | "m" | "b"}`;
export type Degrade = { arrets: readonly (readonly [number, string])[]; /** Étendue autour de la ligne de base, pour un corps de 100. */ haut: number; bas: number };
/** Un passage d'encre. `epaisseur` : celle du trait, pour un corps de 100. `rond` : angles du contour. */
export type Passe = { encre: string | Degrade; contour?: string; epaisseur?: number; rond?: true; dy?: number };
/** `y` : ligne de base du premier signe. `couche` : nombre de signes à partir duquel le texte se couche le long de la colonne. */
export type Colonne = { x: number; y: number; taille: number; pas: number; place: number; centre?: boolean; couche?: number };
/** `sens` : 1 au-dessus du centre, -1 en dessous. `longueur` : celle que le texte occupe le long du cercle. */
export type Arc = { x: number; y: number; rayon: number; sens: 1 | -1; taille: number; longueur: number };
export type Ligne = { x: number; y: number; taille: number; largeur: number };

/** `etire` : déformation permise (1,5 par défaut). */
type Pose = { boite: readonly [number, number, number, number]; etire?: number; ancre?: Ancre } | { ligne: Ligne } | { colonne: Colonne } | { arc: Arc };
export type TexteDessine = Pose & {
  police: ClePoliceUnivers;
  /** Tel qu'il est écrit sur la maquette. */
  exemple: string;
  passes: readonly Passe[];
  /** Espace ajouté entre deux lettres, pour un corps de 100. */
  approche?: number;
  /** Encre usée : force (0 à 1) et finesse du grain, celles du filtre des maquettes. */
  usure?: readonly [number, number];
};
export type RoleTexte = "prenom" | "adversaire" | "titre" | "sousTitre" | "phrase" | "niveau" | "numero" | "ligne1" | "ligne2";
/** `modele` : ce que devient le texte avec le prénom de « C'est pour qui ? », à la place du « @ ». */
export type TexteModifiable = TexteDessine & { role: RoleTexte; max: number; modele?: string; majuscules?: boolean };
/** Écrit en katakana à partir d'un autre texte ; le client ne l'écrit pas. */
export type TexteDerive = TexteDessine & { de: number; suffixe?: string };

export type DescriptionUnivers = {
  L: number;
  H: number;
  /** Couleur de l'objet sur la maquette. */
  tissu: string;
  /** Encres posées à même l'objet : elles doivent s'en détacher. */
  encres: readonly string[];
  /** Le premier porte le prénom. */
  textes: readonly TexteModifiable[];
  derives?: readonly TexteDerive[];
  /** Un élément du dessin passe devant les textes : il a sa propre image. */
  dessus?: true;
  /** Logo de poitrine : posé petit, côté cœur, sur un vêtement. */
  coeur?: true;
};

export type ClePoliceUnivers = keyof typeof POLICES_UNIVERS;

export type CleUnivers = keyof typeof TEXTES_UNIVERS;
export const UNIVERS: Record<CleUnivers, DescriptionUnivers> = TEXTES_UNIVERS;
export const CLES_UNIVERS = Object.keys(UNIVERS) as CleUnivers[];
export const estUnivers = (cle: string): cle is CleUnivers => Object.hasOwn(UNIVERS, cle);

/** Textes tels qu'ils sont peints et commandés : en capitales là où le dessin les écrit ainsi. */
export const enCapitales = (design: CleUnivers, textes: readonly string[]) => textes.map((t, i) => (UNIVERS[design].textes[i]?.majuscules ? t.toUpperCase() : t));

/** Longueur maximale d'un texte : la plus courte de celle du dessin et de celle que le produit accepte. */
export const limiteTexte = (design: CleUnivers, rang: number, texteMax: number) => Math.min(UNIVERS[design].textes[rang].max, texteMax);

/** Tout ce que le dessin écrit : les textes du client, dans l'ordre, puis ceux qui en découlent. Vide : rien n'est peint. */
export function motsPeints(design: CleUnivers, textes: readonly string[]): { textes: string[]; derives: string[] } {
  const d = UNIVERS[design];
  const ecrits = enCapitales(design, d.textes.map((_, i) => textes[i] ?? ""));
  const derives = (d.derives ?? []).map(({ de, suffixe = "" }) => {
    const lu = katakana(ecrits[de]);
    return lu ? lu + suffixe : "";
  });
  return { textes: ecrits, derives };
}

export type TailleUnivers = "ecran" | "impression";
/** Images d'un design : le dessin sans ses textes, et ce qui passe devant eux. */
export function imagesUnivers(design: CleUnivers, taille: TailleUnivers = "ecran"): { dessous: string; dessus: string | null } {
  const suffixe = taille === "impression" ? "-grand" : "";
  return { dessous: `/univers/${design}${suffixe}.webp`, dessus: UNIVERS[design].dessus ? `/univers/${design}-dessus${suffixe}.webp` : null };
}
/** Avec le prénom d'exemple, sur la couleur de la maquette. */
export const vignetteUnivers = (design: CleUnivers) => `/univers/${design}-vignette.webp`;
/** Manques de l'encre : carré qui se répète, opaque là où l'encre reste. */
export const IMAGE_USURE = "/univers/usure.webp";
