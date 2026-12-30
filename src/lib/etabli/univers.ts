/** Les designs « univers » dans L'établi : leurs mots de départ, leur place et les couleurs d'objet où ils se lisent. Fonctions pures. */
import { UNIVERS, limiteTexte, type CleUnivers } from "@/lib/creations/univers";
import { contrast, graphemes, textLength } from "@/lib/customization";
import { largeurDansRond } from "./rond";

/** Contraste en dessous duquel une encre se perd dans la matière. */
export const LISIBLE = 1.5;

const couper = (texte: string, max: number) => graphemes(texte).slice(0, Math.max(0, max)).join("");

/** Texte qui porte le prénom : la formule du dessin (« CAPITAINE @ »), ou le prénom seul quand elle ne tient pas. */
export function motDuPrenom(design: CleUnivers, prenom: string, texteMax: number): string {
  const max = limiteTexte(design, 0, texteMax);
  // Une fonction : dans une chaîne de remplacement, « $& » écrit par un visiteur serait interprété.
  const complet = (UNIVERS[design].textes[0].modele ?? "@").replace("@", () => prenom);
  return textLength(complet) <= max ? complet : couper(prenom, max);
}

/** Les textes d'un design qu'on vient de choisir : le prénom, puis les mots du dessin d'origine. */
export const motsDeDepart = (design: CleUnivers, prenom: string, texteMax: number) => UNIVERS[design].textes.map((t, i) => (i === 0 ? motDuPrenom(design, prenom, texteMax) : t.exemple));

const rapportDuDesign = (design: CleUnivers) => UNIVERS[design].H / UNIVERS[design].L;

/**
 * Place d'un design dans une zone (`rapport` : sa hauteur sur sa largeur) : entier, au plus grand, un peu au-dessus du
 * milieu s'il reste de la hauteur. `coeur` : l'objet se porte, un logo de poitrine s'y pose côté cœur. `rond` : entier
 * dans le rond, donc au milieu.
 */
export function poseUnivers(design: CleUnivers, rapport: number, coeur: boolean, rond = false): { x: number; y: number; taille: number } {
  if (coeur && UNIVERS[design].coeur) return { x: 76, y: 16, taille: 34 };
  const r = rapportDuDesign(design);
  if (rond) return { x: 50, y: 50, taille: Math.floor(largeurDansRond(r, rapport)) };
  const taille = Math.min(100, Math.floor((100 * rapport) / r));
  const vide = 1 - ((taille / 100) * r) / rapport;
  return { x: 50, y: Math.round(50 - vide * 20), taille };
}

/** Écart entre la forme d'un design et celle de la zone : 0 s'il la remplit. */
export const ecartDeForme = (design: CleUnivers, rapport: number) => Math.abs(Math.log(rapport / rapportDuDesign(design)));

/** Des traits fins, pas seulement des lettres : il leur faut plus de contraste qu'à un texte. */
const NET = 2;
/** Les encres posées à même l'objet se détachent-elles de sa couleur ? */
export const seLitSur = (design: CleUnivers, matiere: string) => UNIVERS[design].encres.every((encre) => contrast(encre, matiere) >= NET);
