/**
 * Surface de fil et nombre de couleurs d'une broderie, dont dépend son prix. Le navigateur l'affiche et le serveur la
 * recalcule : ils doivent trouver le même nombre. Tout est donc du calcul pur, sans canevas ni police, et sans les
 * fonctions (`Math.sin`, `Math.hypot`…) dont le dernier chiffre change d'un navigateur à l'autre. Restent les quatre
 * opérations et la racine carrée, exactes partout.
 *
 * Les places, tailles et tracés sont ceux de `dessinerCalque` et `boiteTexte` (creations/moteur.ts) : un changement
 * là-bas se reporte ici. Seul écart : une police qui varie le dessin d'une lettre selon ses voisines (Manuscrite) n'en a ici
 * qu'un par lettre.
 */
import type { Calque, CalqueTexte } from "@/lib/creations/creations";
import { DESSINS, FORMES, type Couche } from "@/lib/creations/dessins";
import type { ClePolice } from "@/lib/creations/polices";
import { TABLES, type TableGlyphes } from "./glyphes";

/** `cm2` : surface couverte, entière, superpositions comptées une fois. `couleurs` : teintes de fil distinctes. */
export type Fil = { cm2: number; couleurs: number };

/** Polygone fermé : x, y, x, y… */
type Contour = readonly number[];
/** [a, b, c, d, e, f], comme `DOMMatrix`. */
type Matrice = readonly [number, number, number, number, number, number];

// ---------------------------------------------------------------- Géométrie

/** Sinus et cosinus d'un angle en radians, par leur développement (exact à 1e-12 près, identique partout). */
function sinCos(angle: number): [sin: number, cos: number] {
  const tour = 2 * Math.PI;
  const a = angle - tour * Math.floor(angle / tour + 0.5);
  let [sin, cos, terme] = [0, 0, 1];
  // `terme` vaut ± aⁿ / n! : pairs pour le cosinus, impairs pour le sinus, signes alternés de deux en deux.
  for (let n = 0; n < 28; n += 2) {
    cos += terme;
    terme *= a / (n + 1);
    sin += terme;
    terme *= -a / (n + 2);
  }
  return [sin, cos];
}

const rotation = (degres: number): Matrice => {
  const [s, c] = sinCos((degres * Math.PI) / 180);
  return [c, s, -s, c, 0, 0];
};
/** `m` appliquée après `n`, comme deux transformations successives d'un canevas. */
const puis = (m: Matrice, n: Matrice): Matrice => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

function transformer(contour: Contour, m: Matrice): number[] {
  const sortie = new Array<number>(contour.length);
  for (let i = 0; i < contour.length; i += 2) {
    sortie[i] = m[0] * contour[i] + m[2] * contour[i + 1] + m[4];
    sortie[i + 1] = m[1] * contour[i] + m[3] * contour[i + 1] + m[5];
  }
  return sortie;
}

const ARGUMENTS: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, Q: 4, C: 6, S: 4, A: 7, Z: 0 };
/** Segments par courbe des formes : l'écart au tracé vrai reste sous 0,05 % de la largeur du dessin. */
const PAS = 16;

/** Découpe un tracé SVG en polygones. Commandes connues : M L H V Q C S A Z, absolues ou relatives. */
function aplatir(trace: string): number[][] {
  const contours: number[][] = [];
  let points: number[] = [];
  let [x, y] = [0, 0];
  /** Dernière poignée d'une courbe cubique, que « S » prolonge. */
  let poignee: [number, number] | null = null;
  const vers = (nx: number, ny: number) => {
    points.push(nx, ny);
    [x, y] = [nx, ny];
  };
  for (const [, lettre, reste] of trace.matchAll(/([a-zA-Z])([^a-zA-Z]*)/g)) {
    const commande = lettre.toUpperCase();
    const nombre = ARGUMENTS[commande];
    const v = (reste.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? []).map(Number);
    if (nombre === undefined || (nombre ? v.length === 0 || v.length % nombre !== 0 : v.length > 0)) throw new Error(`Tracé SVG non reconnu : ${lettre}${reste}`);
    if (commande === "Z") {
      [x, y] = points;
      poignee = null;
      continue;
    }
    for (let i = 0; i < v.length; i += nombre) {
      const [dx, dy] = lettre === commande ? [0, 0] : [x, y];
      const [x0, y0] = [x, y];
      let suivante: [number, number] | null = null;
      if (commande === "H") vers(v[i] + dx, y);
      else if (commande === "V") vers(x, v[i] + dy);
      else if (commande === "A") arc(points, x0, y0, v[i], v[i + 1], v[i + 2], v[i + 3] !== 0, v[i + 4] !== 0, v[i + 5] + dx, v[i + 6] + dy);
      else {
        const p = v.slice(i, i + nombre).map((n, j) => n + (j % 2 ? dy : dx));
        if (commande === "M" && i === 0) contours.push((points = []));
        if (commande === "Q") {
          for (let k = 1; k <= PAS; k++) {
            const [t, u] = [k / PAS, 1 - k / PAS];
            points.push(u * u * x0 + 2 * u * t * p[0] + t * t * p[2], u * u * y0 + 2 * u * t * p[1] + t * t * p[3]);
          }
        } else if (commande === "C" || commande === "S") {
          if (commande === "S") p.unshift(...(poignee ? [2 * x0 - poignee[0], 2 * y0 - poignee[1]] : [x0, y0]));
          for (let k = 1; k <= PAS; k++) {
            const [t, u] = [k / PAS, 1 - k / PAS];
            const [a, b, c, d] = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
            points.push(a * x0 + b * p[0] + c * p[2] + d * p[4], a * y0 + b * p[1] + c * p[3] + d * p[5]);
          }
          suivante = [p[2], p[3]];
        } else vers(p[0], p[1]);
      }
      [x, y] = points.slice(-2);
      poignee = suivante;
    }
  }
  return contours;
}

/** Arc d'ellipse droite, coupé en deux jusqu'à des cordes assez courtes : aucun angle à calculer. */
function arc(points: number[], x0: number, y0: number, rx: number, ry: number, incline: number, grand: boolean, horaire: boolean, x1: number, y1: number) {
  if (incline !== 0) throw new Error("Tracé SVG non reconnu : arc incliné");
  // Dans le repère où l'ellipse est un cercle de rayon 1.
  const [ax, ay, bx, by] = [x0 / rx, y0 / ry, x1 / rx, y1 / ry];
  const [dx, dy] = [bx - ax, by - ay];
  const corde = Math.sqrt(dx * dx + dy * dy);
  if (corde === 0) return;
  // Corde plus longue que le diamètre : le rayon grandit, comme le veut SVG.
  const rayon = Math.max(1, corde / 2);
  const recul = (Math.sqrt(Math.max(0, rayon * rayon - (corde * corde) / 4)) / corde) * (grand === horaire ? 1 : -1);
  const [cx, cy] = [(ax + bx) / 2 + dy * recul, (ay + by) / 2 - dx * recul];
  const sens = horaire ? 1 : -1;
  const couper = (ux: number, uy: number, vx: number, vy: number, reste: number) => {
    if (reste > 0) {
      // Le milieu de l'arc est dans la direction perpendiculaire à sa corde, du côté du parcours.
      const [ex, ey] = [vx - ux, vy - uy];
      const l = (sens * rayon) / Math.sqrt(ex * ex + ey * ey);
      const [mx, my] = [ey * l, -ex * l];
      couper(ux, uy, mx, my, reste - 1);
      couper(mx, my, vx, vy, reste - 1);
    } else points.push((cx + vx) * rx, (cy + vy) * ry);
  };
  couper(ax - cx, ay - cy, bx - cx, by - cy, rx > 10 ? 6 : 4);
}

const formes = new Map<string | Couche, number[][]>();

/** Polygones d'une forme ou d'une couche de dessin, dans son carré de 100 × 100. Calculés une fois. */
function contoursDe(forme: string | Couche): number[][] {
  const connus = formes.get(forme);
  if (connus) return connus;
  let contours: number[][];
  if (typeof forme === "string") contours = aplatir(forme);
  else {
    const source = aplatir(forme.trace);
    const matrices = forme.tours
      ? forme.tours.map((angle) => puis(puis([1, 0, 0, 1, 50, 50], rotation(angle)), [1, 0, 0, 1, -50, -50]))
      : [forme.matrice ?? ([1, 0, 0, 1, 0, 0] as const)];
    contours = matrices.flatMap((m) => source.map((c) => transformer(c, m)));
  }
  formes.set(forme, contours);
  return contours;
}

// ---------------------------------------------------------------- Lettres

/** `rang` : place de la lettre de base dans les approches, de l'espace au tilde ; -1 pour un autre caractère. */
type Glyphe = { chasse: number; contours: Contour[]; haut: number; bas: number; rang: number };
type Police = { table: TableGlyphes; glyphes: Map<string, Glyphe>; approches: Map<number, number[]> };

const polices = new Map<ClePolice, Police>();

/** Met des tables à disposition de `mesurerFil`. */
export function enregistrerGlyphes(tables: Partial<Record<ClePolice, TableGlyphes>>) {
  for (const [cle, table] of Object.entries(tables) as [ClePolice, TableGlyphes][]) if (!polices.has(cle)) polices.set(cle, { table, glyphes: new Map(), approches: new Map() });
}

/** Vrai si `mesurerFil` peut mesurer des textes dans ces polices. Toujours faux au rendu sur le serveur d'un composant client. */
export const glyphesPrets = (cles: readonly ClePolice[]) => cles.every((cle) => polices.has(cle));

/** Charge les tables qui manquent, une requête par police. À attendre avant `mesurerFil` dans le navigateur. */
export async function chargerGlyphes(cles: readonly ClePolice[]): Promise<void> {
  await Promise.all([...new Set(cles)].filter((cle) => !polices.has(cle)).map(async (cle) => enregistrerGlyphes({ [cle]: (await TABLES[cle]()).default })));
}

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/** Relit une suite de nombres écrite par scripts/glyphes.mjs. */
function lireNombres(ecrit: string): number[] {
  const nombres: number[] = [];
  let [valeur, decalage] = [0, 0];
  for (const signe of ecrit) {
    const cinq = BASE64.indexOf(signe);
    valeur |= (cinq & 31) << decalage;
    decalage += 5;
    if (cinq & 32) continue;
    nombres.push(valeur & 1 ? -(valeur >> 1) : valeur >> 1);
    [valeur, decalage] = [0, 0];
  }
  return nombres;
}

/** Contour écrit en déplacements depuis (x, y). */
function lireContour(ecrit: string, x: number, y: number): number[] {
  const points = [x, y];
  for (const deplacement of lireNombres(ecrit)) points.push(points[points.length - 2] + deplacement);
  return points;
}

/** Caractère que rien ne remplace (idéogramme, émoji) : un pavé de la hauteur d'une capitale. */
const PAVE: Glyphe = { chasse: 600, contours: [[0, 0, 600, 0, 600, -700, 0, -700]], haut: -700, bas: 0, rang: -1 };
const VIDE: Glyphe = { chasse: 0, contours: [], haut: 0, bas: 0, rang: -1 };
/** Accents à combiner, liants et sélecteurs de variante, teintes de peau : ils n'occupent pas de place à eux. */
const SANS_PLACE = /^[\u0300-\u036f\u200b-\u200f\u2060\ufe00-\ufe0f\u{1f3fb}-\u{1f3ff}]$/u;

/**
 * Lettre absente de la table : sa lettre sans accent, sinon le pavé. Le même repli partout, donc le même prix.
 * `fin` : la lettre termine un mot, certaines écritures liées lui donnent alors une autre forme.
 */
function glypheDe({ table, glyphes }: Police, caractere: string, fin: boolean): Glyphe {
  const cle = fin ? `${caractere} ` : caractere;
  const connu = glyphes.get(cle);
  if (connu) return connu;
  const base = caractere.normalize("NFD").charAt(0);
  const lire = (source: Record<string, number[]>, c: string) => (Object.hasOwn(source, c) ? source[c] : undefined);
  const ligne = [caractere, base].map((c) => (fin && lire(table.finales, c)) || lire(table.glyphes, c)).find((l) => l);
  let glyphe = SANS_PLACE.test(caractere) ? VIDE : PAVE;
  if (ligne) {
    const contours: number[][] = [];
    let [haut, bas] = [Infinity, -Infinity];
    for (let i = 1; i < ligne.length; i += 3) {
      const contour = lireContour(table.contours[ligne[i]], ligne[i + 1], ligne[i + 2]);
      for (let j = 1; j < contour.length; j += 2) {
        haut = Math.min(haut, contour[j]);
        bas = Math.max(bas, contour[j]);
      }
      contours.push(contour);
    }
    glyphe = { chasse: ligne[0], contours, haut, bas, rang: base >= " " && base <= "~" ? base.charCodeAt(0) - 32 : -1 };
  }
  glyphes.set(cle, glyphe);
  return glyphe;
}

/** Écart à ajouter entre deux lettres voisines (« AV » se resserre). */
function approche({ table, approches }: Police, { rang }: Glyphe, suivant: Glyphe | undefined): number {
  if (rang < 0 || !suivant || suivant.rang < 0) return 0;
  let ligne = approches.get(rang);
  if (!ligne) approches.set(rang, (ligne = lireNombres(table.approches[rang])));
  return ligne[suivant.rang];
}

/** Lettres d'un texte et épaisseur de son contour, placées dans la zone. Même calcul que `boiteTexte` et `dessinerTexte`. */
function lettresDe(calque: CalqueTexte, L: number, H: number): { lettres: number[][][]; corps: number } {
  const police = polices.get(calque.police);
  if (!police) throw new Error(`Contours de la police « ${calque.police} » absents : attendre chargerGlyphes, ou importer fil-serveur`);
  const caracteres = [...calque.texte.normalize("NFC").trim().replace(/\s/g, " ")];
  // Une lettre termine un mot si aucune autre ne la suit.
  const glyphes = caracteres.map((c, i) => glypheDe(police, c, !/^[a-z]/i.test((caracteres[i + 1] ?? "").normalize("NFD"))));
  const chasses = glyphes.map((g, i) => g.chasse + approche(police, g, glyphes[i + 1]));
  const large = Math.max(10, chasses.reduce((n, c) => n + c, 0)) / 1000;
  const angle = calque.rotation ?? 0;
  const couche = Math.abs(angle) > 45 && Math.abs(angle) < 135;
  const place = ((couche ? H : L) * (calque.largeurMax ?? 98) * (calque.arc ? 0.92 : 1)) / 100;
  const corps = Math.min((H * calque.taille) / 100, place / large);
  const visibles = glyphes.filter((g) => g.contours.length);
  const milieu = visibles.length ? (-(Math.min(...visibles.map((g) => g.haut)) + Math.max(...visibles.map((g) => g.bas))) * corps) / 2000 : 0;
  const repere = puis([1, 0, 0, 1, (L * calque.x) / 100, (H * calque.y) / 100], rotation(angle));
  const echelle = corps / 1000;
  const largeur = large * corps;
  let position = -largeur / 2;
  // Sur un arc, le moteur écrit les lettres une à une : chacune est seule, l'approche ne compte que dans la longueur totale.
  const poses = calque.arc ? caracteres.map((c) => glypheDe(police, c, true)) : glyphes;
  const lettres = poses.map((g, i) => {
    const chasse = g.chasse * echelle;
    let pose: Matrice = [echelle, 0, 0, echelle, position, milieu];
    if (calque.arc) {
      const sens = calque.arc < 0 ? -1 : 1;
      const ouverture = (Math.abs(calque.arc) / 100) * Math.PI;
      const rayon = largeur / ouverture;
      const decalage = (sens * rayon * (1 - sinCos(ouverture / 2)[1])) / 2;
      const [s, c] = sinCos((position + chasse / 2) / rayon);
      pose = puis([c, s * sens, -s * sens, c, rayon * s, sens * rayon * (1 - c) - decalage + milieu], [echelle, 0, 0, echelle, -chasse / 2, 0]);
    }
    position += calque.arc ? chasse : chasses[i] * echelle;
    const m = puis(repere, pose);
    return g.contours.map((contour) => transformer(contour, m));
  });
  return { lettres, corps };
}

// ---------------------------------------------------------------- Balayage

/** Lignes de balayage : quatre par colonne d'une grille de 240, entre deux bornes pour les zones très longues ou très plates. */
const lignesPour = (L: number, H: number) => Math.min(1920, Math.max(480, Math.round((960 * H) / L)));

/**
 * Zone de `L` × `H` lue ligne par ligne. Chaque tracé y laisse des intervalles, exacts en largeur et rognés à la zone ;
 * leur réunion donne la surface, donc une superposition ne compte qu'une fois.
 */
function zone(L: number, H: number) {
  const nombre = lignesPour(L, H);
  const pas = H / nombre;
  const lignes: [number, number][][] = Array.from({ length: nombre }, () => []);
  const croisements: number[][] = Array.from({ length: nombre }, () => []);
  /** Première ligne dont le milieu est à `y` ou plus bas. */
  const ligne = (y: number) => Math.min(nombre, Math.max(0, Math.ceil(y / pas - 0.5)));

  /** Renvoie vrai si l'intervalle touche la zone. */
  const poser = (k: number, debut: number, fin: number): boolean => {
    const [a, b] = [Math.max(0, debut), Math.min(L, fin)];
    if (b <= a) return false;
    const dernier = lignes[k][lignes[k].length - 1];
    // Les bouts d'un contour se suivent : les réunir tout de suite évite d'en trier des milliers.
    if (dernier && a <= dernier[1] && b >= dernier[0]) {
      dernier[0] = Math.min(dernier[0], a);
      dernier[1] = Math.max(dernier[1], b);
    } else lignes[k].push([a, b]);
    return true;
  };

  /** Intérieur d'un tracé, règle « non nulle ». */
  function remplir(contours: readonly Contour[]): boolean {
    let [premiere, derniere] = [nombre, 0];
    for (const c of contours) {
      for (let i = 0; i < c.length; i += 2) {
        const j = i + 2 < c.length ? i + 2 : 0;
        const descend = c[i + 1] < c[j + 1];
        const [xa, ya, xb, yb] = descend ? [c[i], c[i + 1], c[j], c[j + 1]] : [c[j], c[j + 1], c[i], c[i + 1]];
        const [de, a] = [ligne(ya), ligne(yb)];
        if (de >= a) continue;
        premiere = Math.min(premiere, de);
        derniere = Math.max(derniere, a);
        const pente = (xb - xa) / (yb - ya);
        for (let k = de; k < a; k++) croisements[k].push(xa + ((k + 0.5) * pas - ya) * pente, descend ? 1 : -1);
      }
    }
    let touche = false;
    for (let k = premiere; k < derniere; k++) {
      const x = croisements[k];
      // Tri par insertion des couples (abscisse, sens) : quelques-uns par ligne.
      for (let i = 2; i < x.length; i += 2) {
        const [abscisse, sens] = [x[i], x[i + 1]];
        let j = i - 2;
        for (; j >= 0 && x[j] > abscisse; j -= 2) [x[j + 2], x[j + 3]] = [x[j], x[j + 1]];
        [x[j + 2], x[j + 3]] = [abscisse, sens];
      }
      let tours = 0;
      let debut = 0;
      for (let i = 0; i < x.length; i += 2) {
        if (tours === 0) debut = x[i];
        tours += x[i + 1];
        if (tours === 0 && poser(k, debut, x[i])) touche = true;
      }
      x.length = 0;
    }
    return touche;
  }

  /** Trait d'épaisseur 2 × `r` le long des contours fermés, angles ronds : chaque segment est une gélule. */
  function tracer(contours: readonly Contour[], r: number): boolean {
    let touche = false;
    if (r <= 0) return false;
    for (const c of contours) {
      for (let i = 0; i < c.length; i += 2) {
        const j = i + 2 < c.length ? i + 2 : 0;
        const [xa, ya, xb, yb] = [c[i], c[i + 1], c[j], c[j + 1]];
        const longueur = Math.sqrt((xb - xa) * (xb - xa) + (yb - ya) * (yb - ya));
        // Côtés de la gélule, écartés du segment de `r` à la perpendiculaire.
        const [nx, ny] = longueur ? [((ya - yb) * r) / longueur, ((xb - xa) * r) / longueur] : [0, 0];
        const fin = ligne(Math.max(ya, yb) + r);
        for (let k = ligne(Math.min(ya, yb) - r); k < fin; k++) {
          const y = (k + 0.5) * pas;
          let gauche = Infinity;
          let droite = -Infinity;
          for (let bout = 0; bout < 2; bout++) {
            const d = y - (bout ? yb : ya);
            if (d > r || d < -r) continue;
            const demi = Math.sqrt(r * r - d * d);
            const x = bout ? xb : xa;
            gauche = Math.min(gauche, x - demi);
            droite = Math.max(droite, x + demi);
          }
          for (let cote = -1; cote < 2 && ya !== yb; cote += 2) {
            const t = (y - ya - cote * ny) / (yb - ya);
            if (t < 0 || t > 1) continue;
            const x = xa + cote * nx + t * (xb - xa);
            gauche = Math.min(gauche, x);
            droite = Math.max(droite, x);
          }
          if (poser(k, gauche, droite)) touche = true;
        }
      }
    }
    return touche;
  }

  /** Surface de la réunion, dans l'unité de `L` et `H`. */
  function surface(): number {
    let total = 0;
    for (const intervalles of lignes) {
      intervalles.sort((a, b) => a[0] - b[0]);
      let atteint = 0;
      for (const [a, b] of intervalles) {
        if (b <= atteint) continue;
        total += b - Math.max(a, atteint);
        atteint = b;
      }
    }
    return total * pas;
  }

  return { remplir, tracer, surface };
}

// ---------------------------------------------------------------- Mesure

/**
 * Fil d'une face brodée sur une zone de `largeurMm` × `hauteurMm`. Les photos et les designs tout faits ne se brodent pas : ils ne
 * comptent jamais. Une teinte compte dès qu'elle est posée dans la zone, même recouverte ensuite.
 * Lève une erreur si la table d'une police manque : jamais de prix faux.
 */
export function mesurerFil(calques: readonly Calque[], largeurMm: number, hauteurMm: number): Fil {
  const teintes = new Set<string>();
  const { remplir, tracer, surface } = zone(largeurMm, hauteurMm);
  const compter = (couleur: string, pose: boolean) => {
    if (pose) teintes.add(couleur.toLowerCase());
  };
  for (const calque of calques) {
    if (calque.type === "photo" || calque.type === "univers") continue;
    if (calque.type === "texte") {
      const { lettres, corps } = lettresDe(calque, largeurMm, hauteurMm);
      const rayon = (corps * (calque.epaisseur ?? 14)) / 200;
      for (const lettre of lettres) {
        if (calque.contour) compter(calque.contour, tracer(lettre, rayon));
        compter(calque.couleur, remplir(lettre));
      }
      continue;
    }
    // Formes et dessins s'écrivent dans un carré de 100 × 100, centré sur leur place.
    const echelle = (largeurMm * calque.taille) / 10_000;
    const repere = puis(puis([1, 0, 0, 1, (largeurMm * calque.x) / 100, (hauteurMm * calque.y) / 100], rotation(calque.rotation ?? 0)), [echelle, 0, 0, echelle, -50 * echelle, -50 * echelle]);
    const placer = (forme: string | Couche) => contoursDe(forme).map((c) => transformer(c, repere));
    if (calque.type === "forme") {
      const contours = placer(FORMES[calque.forme]);
      compter(calque.couleur, remplir(contours));
      if (calque.contour) compter(calque.contour, tracer(contours, ((calque.epaisseur ?? 5) * echelle) / 2));
    } else {
      for (const couche of DESSINS[calque.dessin] as readonly Couche[]) compter(calque.couleur ?? couche.couleur, remplir(placer(couche)));
    }
  }
  return { cm2: Math.round(surface() / 100), couleurs: teintes.size };
}
