import { graphemes } from "@/lib/customization";
import type { CalqueUnivers } from "./creations";
import { chargerEcritures } from "./polices";
import { IMAGE_USURE, imagesUnivers, motsPeints, POLICES_UNIVERS, UNIVERS, type Arc, type Colonne, type Passe, type TailleUnivers, type TexteDessine } from "./univers";
import { ajusterBoite, MILIEU, placerVertical } from "./univers-textes.js";

/**
 * Peint un design « univers » : son dessin en image, puis ses textes à leur place, comme les maquettes validées
 * (scripts/univers/outils.js). Chargé par le moteur seulement quand une création en contient un.
 */

type Images = ReadonlyMap<string, HTMLImageElement>;
type Pinceau = CanvasRenderingContext2D;
type Ecrit = { texte: TexteDessine; mot: string };

function ecrits({ design, textes }: CalqueUnivers): Ecrit[] {
  const d = UNIVERS[design];
  const mots = motsPeints(design, textes);
  return [...d.textes.map((texte, i) => ({ texte, mot: mots.textes[i].trim() })), ...(d.derives ?? []).map((texte, i) => ({ texte, mot: mots.derives[i] }))].filter((e) => e.mot !== "");
}

/** Images dont un design a besoin. Celles de l'impression, trois fois plus grandes, ne servent qu'au fichier du vendeur. */
export function sourcesUnivers(calque: CalqueUnivers, taille: TailleUnivers): string[] {
  const { dessous, dessus } = imagesUnivers(calque.design, taille);
  return [dessous, ...(dessus ? [dessus] : []), ...(UNIVERS[calque.design].textes.some((t) => t.usure) ? [IMAGE_USURE] : [])];
}

export const chargerUnivers = (calque: CalqueUnivers) => Promise.all(ecrits(calque).map(({ texte, mot }) => chargerEcritures([POLICES_UNIVERS[texte.police]], mot)));

const police = (t: TexteDessine, corps: number) => `${POLICES_UNIVERS[t.police].graisse} ${corps}px "${POLICES_UNIVERS[t.police].famille}", sans-serif`;

// ---------------------------------------------------------------- Encre

function encre(g: Pinceau, { encre: e }: Passe): string | CanvasGradient {
  if (typeof e === "string") return e;
  const degrade = g.createLinearGradient(0, -e.haut, 0, e.bas);
  for (const [place, couleur] of e.arrets) degrade.addColorStop(place, couleur);
  return degrade;
}

/** Chaque passage : tout le contour, puis tout le remplissage. `tracer` écrit le mot, au corps 100. */
function passer(g: Pinceau, passes: readonly Passe[], echelle: { x: number; y: number }, tracer: (ecrire: (mot: string, x: number, y: number) => void) => void) {
  for (const p of passes) {
    g.save();
    g.translate(0, p.dy ?? 0);
    g.scale(echelle.x, echelle.y);
    if (p.contour) {
      g.strokeStyle = p.contour;
      g.lineWidth = p.epaisseur ?? 0;
      g.lineJoin = p.rond ? "round" : "miter";
      g.miterLimit = 4;
      tracer((mot, x, y) => g.strokeText(mot, x, y));
    }
    g.fillStyle = encre(g, p);
    tracer((mot, x, y) => g.fillText(mot, x, y));
    g.restore();
  }
}

/** Un mot au corps 100 : son encre autour de l'origine, et ses lettres une à une s'il est espacé (Safari n'a pas `letterSpacing`). */
function mesurer(g: Pinceau, mot: string, approche: number) {
  const m = g.measureText(mot);
  const encre = { gauche: m.actualBoundingBoxLeft, droite: m.actualBoundingBoxRight, haut: m.actualBoundingBoxAscent, bas: m.actualBoundingBoxDescent };
  if (!approche) return { ...encre, tracer: (ecrire: (mot: string, x: number, y: number) => void) => ecrire(mot, 0, 0) };
  const signes = graphemes(mot);
  const places = signes.map((_, i) => g.measureText(signes.slice(0, i).join("")).width + i * approche);
  return { ...encre, droite: encre.droite + approche * (signes.length - 1), tracer: (ecrire: (mot: string, x: number, y: number) => void) => signes.forEach((s, i) => ecrire(s, places[i], 0)) };
}

// ---------------------------------------------------------------- Places

function dansUneBoite(g: Pinceau, t: TexteDessine, mot: string, boite: readonly [number, number, number, number], etire: number, ancre: Parameters<typeof ajusterBoite>[4]) {
  g.font = police(t, 100);
  g.textAlign = "left";
  const m = mesurer(g, mot, t.approche ?? 0);
  const { sx, sy, x, y } = ajusterBoite(Math.max(1, m.gauche + m.droite), Math.max(1, m.haut + m.bas), boite, etire, ancre);
  g.save();
  g.translate(x + m.gauche * sx, y + m.haut * sy);
  passer(g, t.passes, { x: sx, y: sy }, m.tracer);
  g.restore();
}

/** Petits kana : dans une colonne, ils se rangent en haut à droite de leur case. */
const PETITS = "ァィゥェォッャュョ";

function enColonne(g: Pinceau, t: TexteDessine, mot: string, c: Colonne) {
  const signes = graphemes(mot);
  if (signes.length >= (c.couche ?? Infinity)) {
    // Trop long pour se lire debout : le mot se couche le long de la colonne, comme sur une enseigne.
    const haut = c.y - MILIEU * c.taille - (c.taille * c.pas) / 2;
    g.save();
    g.translate(c.x, haut + c.place / 2);
    g.rotate(Math.PI / 2);
    dansUneBoite(g, t, mot, [-0.47 * c.place, -0.43 * c.taille, 0.94 * c.place, 0.86 * c.taille], 1.5, "mm");
    g.restore();
    return;
  }
  const { taille, lignes } = placerVertical(signes.length, c);
  const k = taille / 100;
  g.font = police(t, 100);
  signes.forEach((signe, i) => {
    g.save();
    const petit = PETITS.includes(signe) ? 0.12 * taille : 0;
    g.translate(c.x + petit, lignes[i] - petit);
    if (signe === "ー") {
      g.textAlign = "left";
      g.translate(0, -MILIEU * taille);
      g.rotate(Math.PI / 2);
      const m = g.measureText(signe);
      passer(g, t.passes, { x: k, y: k }, (ecrire) => ecrire(signe, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2));
    } else {
      g.textAlign = "center";
      passer(g, t.passes, { x: k, y: k }, (ecrire) => ecrire(signe, 0, 0));
    }
    g.restore();
  });
}

/** Lettres posées une à une le long d'un cercle, étirées pour occuper la longueur prévue. */
function enArc(g: Pinceau, t: TexteDessine, mot: string, a: Arc) {
  g.font = police(t, 100);
  g.textAlign = "center";
  const signes = graphemes(mot);
  const fins = signes.map((_, i) => g.measureText(signes.slice(0, i + 1).join("")).width);
  const naturelle = (fins[fins.length - 1] * a.taille) / 100;
  const voulue = a.longueur / naturelle;
  // Un mot court garde ses proportions ; un mot long se resserre un peu, puis le corps baisse.
  const etire = Math.min(1.5, Math.max(0.75, voulue));
  const corps = a.taille * Math.min(1, voulue / etire);
  const sx = (corps / 100) * etire;
  const total = fins[fins.length - 1] * sx;
  signes.forEach((signe, i) => {
    const milieu = (((i ? fins[i - 1] : 0) + fins[i]) / 2) * sx - total / 2;
    const angle = milieu / a.rayon;
    g.save();
    g.translate(a.x + a.rayon * Math.sin(angle), a.y - a.sens * a.rayon * Math.cos(angle));
    g.rotate(a.sens * angle);
    passer(g, t.passes, { x: sx, y: corps / 100 }, (ecrire) => ecrire(signe, 0, 0));
    g.restore();
  });
}

function ecrire(g: Pinceau, t: TexteDessine, mot: string) {
  if ("boite" in t) dansUneBoite(g, t, mot, t.boite, t.etire ?? 1.5, t.ancre ?? "mm");
  else if ("colonne" in t) enColonne(g, t, mot, t.colonne);
  else if ("arc" in t) enArc(g, t, mot, t.arc);
  else {
    const { x, y, taille, largeur } = t.ligne;
    g.font = police(t, 100);
    g.textAlign = "left";
    const k = Math.min(taille / 100, largeur / Math.max(1, g.measureText(mot).width));
    g.save();
    g.translate(x, y);
    passer(g, t.passes, { x: k, y: k }, (e) => e(mot, 0, 0));
    g.restore();
  }
}

// ---------------------------------------------------------------- Usure

const grains = new Map<number, HTMLCanvasElement>();
/** Côté du grain, en unités du dessin, pour une finesse de 0,05 (scripts/univers/couches.mjs). */
const COTE_GRAIN = 400;

/** Le grain commun, seuillé à la force voulue : le calcul du filtre des maquettes (`usure`, scripts/univers/outils.js). */
function grain(image: HTMLImageElement, force: number): HTMLCanvasElement {
  let canvas = grains.get(force);
  if (canvas) return canvas;
  canvas = document.createElement("canvas");
  canvas.width = image.width;
  canvas.height = image.height;
  const g = canvas.getContext("2d")!;
  g.drawImage(image, 0, 0);
  const pixels = g.getImageData(0, 0, canvas.width, canvas.height);
  const reste = 11.1 + (1 - force) * 1.8;
  for (let i = 0; i < pixels.data.length; i += 4) pixels.data[i + 3] = 255 * (reste - (16 * pixels.data[i]) / 255);
  g.putImageData(pixels, 0, 0);
  grains.set(force, canvas);
  return canvas;
}

/** Écrit à part, ronge l'encre, puis pose le tout : le dessin déjà peint, dessous, n'est pas touché. */
function ecrireUse(g: Pinceau, t: TexteDessine, mot: string, [force, finesse]: readonly [number, number], image: HTMLImageElement, H: number) {
  const { a, b } = g.getTransform();
  const echelle = Math.hypot(a, b);
  const [x, y, l, h] = "boite" in t ? t.boite : "colonne" in t ? [t.colonne.x - t.colonne.taille, 0, 2 * t.colonne.taille, H] : [0, 0, 1000, H];
  const marge = 30;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.ceil((l + 2 * marge) * echelle));
  canvas.height = Math.max(1, Math.ceil((h + 2 * marge) * echelle));
  const o = canvas.getContext("2d")!;
  o.scale(echelle, echelle);
  o.translate(marge - x, marge - y);
  ecrire(o, t, mot);
  const motif = o.createPattern(grain(image, force), "repeat")!;
  motif.setTransform(new DOMMatrix().scale((COTE_GRAIN / image.width) * (0.05 / finesse)));
  o.globalCompositeOperation = "destination-in";
  o.fillStyle = motif;
  o.fillRect(x - marge, y - marge, l + 2 * marge, h + 2 * marge);
  g.drawImage(canvas, x - marge, y - marge, canvas.width / echelle, canvas.height / echelle);
}

// ---------------------------------------------------------------- Calque

/** Dessine dans un repère centré sur le calque ; `largeur` en pixels. */
export function dessinerUnivers(g: Pinceau, calque: CalqueUnivers, largeur: number, taille: TailleUnivers, chargees: Images) {
  const { L, H } = UNIVERS[calque.design];
  const { dessous, dessus } = imagesUnivers(calque.design, taille);
  g.save();
  g.scale(largeur / L, largeur / L);
  g.translate(-L / 2, -H / 2);
  const poser = (source: string | null) => {
    const image = source && chargees.get(source);
    if (image) g.drawImage(image, 0, 0, L, H);
  };
  g.imageSmoothingQuality = "high";
  poser(dessous);
  for (const { texte, mot } of ecrits(calque)) {
    const use = texte.usure && chargees.get(IMAGE_USURE);
    if (use) ecrireUse(g, texte, mot, texte.usure!, use, H);
    else ecrire(g, texte, mot);
  }
  poser(dessus);
  g.restore();
}
