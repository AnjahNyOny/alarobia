/**
 * Objets ronds (`Objet.rond`) : la zone d'impression est l'ellipse inscrite dans son rectangle. Ce que l'outil pose doit
 * y tenir entier. Fonctions pures, en % de la zone comme les calques ; `rapport` : hauteur sur largeur de la zone.
 */
import type { Calque, CalqueTexte } from "@/lib/creations/creations";
import type { Boite } from "@/lib/creations/moteur";
import { UNIVERS } from "@/lib/creations/univers";

/** Forme d'une zone d'impression. */
export type Zone = { rapport: number; rond?: boolean };

/** Largeur d'une photo coupée en cercle qui remplit le rond : ce cercle n'occupe que 94 % de son carré (`FORMES`). */
export const PHOTO_PLEINE = 107;

/** Largeur du plus grand rectangle de proportions `forme` (hauteur sur largeur) qui tient dans le rond. */
export const largeurDansRond = (forme: number, rapport: number) => 100 / Math.hypot(1, forme / rapport);

/** Largeur du rond à la hauteur `y`, là où passe encore une bande de `hauteur`. */
export function corde(y: number, hauteur: number): number {
  const loin = (Math.abs(y - 50) + hauteur / 2) / 50;
  return loin >= 1 ? 0 : 100 * Math.sqrt(1 - loin * loin);
}

/** Hauteur de l'encre d'un mot, accents et jambages compris, en part du corps : la plus grande des vingt et une écritures sur de vrais prénoms. */
export const HAUTEUR_ENCRE = 1.2;
const LARGEUR_MAX = 98;
/** Rayon des formes rondes, en part de leur carré : leurs coins sont vides. */
const RAYONS: Partial<Record<string, number>> = { cercle: 0.47, badge: 0.49 };

/** Un point autour du centre de la zone, en part de ses demi-côtés : à plus de 1 du centre, il sort du rond. */
type Point = readonly [u: number, v: number];

/** Les quatre coins d'une boîte tournée, autour de son centre. */
function coins(largeur: number, hauteur: number, rotation: number): Point[] {
  const angle = (rotation * Math.PI) / 180;
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => {
    const [x, y] = [(a * largeur) / 2, (b * hauteur) / 2];
    return [x * cos - y * sin, x * sin + y * cos];
  });
}

/** Place d'un texte quoi qu'on y écrive : aussi large et aussi haut qu'il peut l'être. */
function tailleTexte(c: CalqueTexte, rapport: number): [number, number] {
  const angle = Math.abs(c.rotation ?? 0);
  const large = ((angle > 45 && angle < 135 ? rapport : 1) * (c.largeurMax ?? LARGEUR_MAX) * (c.arc ? 0.92 : 1)) / 100;
  const corps = (rapport * c.taille) / 100;
  const trait = c.contour ? (corps * (c.epaisseur ?? 14)) / 100 : 0;
  return [large + trait, corps * HAUTEUR_ENCRE + (Math.abs(c.arc ?? 0) / 100) * large * 0.42 + trait];
}

/** Contour d'un calque, sans le mesurer. */
function contour(c: Calque, rapport: number): Point[] {
  const cote = c.taille / 100;
  const rayon = c.type === "forme" ? RAYONS[c.forme] : c.type === "photo" ? RAYONS[c.decoupe] : undefined;
  let points: Point[];
  if (rayon) {
    points = Array.from({ length: 48 }, (_, i) => [cote * rayon * Math.cos((i * Math.PI) / 24), cote * rayon * Math.sin((i * Math.PI) / 24)]);
  } else {
    let boite: [number, number] = [cote, cote];
    if (c.type === "texte") boite = tailleTexte(c, rapport);
    if (c.type === "univers") boite = [cote, (cote * UNIVERS[c.design].H) / UNIVERS[c.design].L];
    const pixels = (c as { pixels?: readonly [number, number] }).pixels;
    if (c.type === "photo" && c.decoupe === "libre" && pixels?.[0]) boite = [cote, (cote * pixels[1]) / pixels[0]];
    points = coins(...boite, c.rotation ?? 0);
  }
  return points.map(([x, y]) => [(c.x - 50) / 50 + 2 * x, (c.y - 50) / 50 + (2 * y) / rapport]);
}

/**
 * De combien réduire un dessin, autour du centre, pour qu'il tienne dans le rond ; 1 s'il y tient. `cadre` : demi-côtés de
 * la zone d'où il vient, en part de celle-ci. Un texte, compté plus grand qu'il n'est, n'en sort pas : sans cette borne,
 * les idées aux grandes lettres rétréciraient pour rien.
 */
export function echelleDansRond(calques: readonly Calque[], rapport: number, [largeur, hauteur]: Point = [1, 1]): number {
  const loin = (c: Calque) => contour(c, rapport).map(([u, v]) => (c.type === "texte" ? Math.hypot(Math.min(largeur, Math.abs(u)), Math.min(hauteur, Math.abs(v))) : Math.hypot(u, v)));
  return 1 / Math.max(1, ...calques.flatMap(loin));
}

/** Un dessin réduit autour du centre de la zone. */
export const reduits = <C extends Calque>(calques: readonly C[], echelle: number): readonly C[] =>
  echelle === 1
    ? calques
    : calques.map((c) => ({ ...c, x: 50 + (c.x - 50) * echelle, y: 50 + (c.y - 50) * echelle, taille: c.taille * echelle, ...(c.type === "texte" && { largeurMax: (c.largeurMax ?? LARGEUR_MAX) * echelle }) }));

/** Coins d'une boîte mesurée, autour de son centre, en part des demi-côtés de la zone `L` × `H`. */
const coinsDe = (b: Boite, L: number, H: number): Point[] => coins(b.largeur, b.hauteur, b.rotation).map(([x, y]) => [(2 * x) / L, (2 * y) / H]);

/** Un coin de la boîte sort-il du rond ? `tolerance` : part de la zone qu'on lui passe, de chaque côté. */
export function sortDuRond(b: Boite, L: number, H: number, tolerance = 0.04): boolean {
  const [cu, cv] = [(2 * b.cx) / L - 1, (2 * b.cy) / H - 1];
  return coinsDe(b, L, H).some(([u, v]) => Math.hypot(cu + u, cv + v) > 1 + 2 * tolerance);
}

/** Remet une boîte dans le rond, au milieu en largeur : à la hauteur la plus proche de la sienne, et réduite si même le centre ne suffit pas. */
export function rentrer(b: Boite, L: number, H: number): { y: number; echelle: number } {
  const points = coinsDe(b, L, H);
  const echelle = 1 / Math.max(1, ...points.map(([u, v]) => Math.hypot(u, v)));
  if (echelle < 1) return { y: 50, echelle };
  const jeu = Math.max(0, Math.min(...points.map(([u, v]) => Math.sqrt(1 - u * u) - Math.abs(v))));
  const y = (100 * b.cy) / H;
  return { y: Math.min(50 + 50 * jeu, Math.max(50 - 50 * jeu, y)), echelle: 1 };
}
