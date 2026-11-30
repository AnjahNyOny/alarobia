import { cleanText, resolveColor, type Design, type FontKey, type Side, type SideDesign, type Template } from "../customization";

/**
 * Mise en place des textes et des images dans la zone imprimable d'un gabarit.
 *
 * Fonction pure, en millimètres : le même calcul sert à l'aperçu photo-réaliste et aux fichiers
 * d'impression (`components/customizer/texture.ts` le peint à l'échelle voulue). Ce que le client
 * voit est donc exactement ce que le vendeur imprime.
 */

/** Zone imprimable maximale de chaque gabarit, en millimètres. Les mockups et les fichiers d'impression s'y conforment. */
export const PRINT_ZONES: Record<Template, { width: number; height: number }> = {
  mug: { width: 100, height: 108 },
  tshirt: { width: 360, height: 480 },
  short: { width: 380, height: 290 },
  bottle: { width: 80, height: 160 },
  totebag: { width: 260, height: 280 },
  hoodie: { width: 300, height: 340 },
  polo: { width: 320, height: 400 },
  cap: { width: 120, height: 65 },
  cushion: { width: 320, height: 320 },
  apron: { width: 260, height: 320 },
  mousepad: { width: 220, height: 180 },
  drawstring: { width: 240, height: 300 },
  backpack: { width: 200, height: 240 },
  phonecase: { width: 68, height: 136 },
  babybody: { width: 160, height: 180 },
  notebook: { width: 135, height: 195 },
  keychain: { width: 45, height: 28 },
  candle: { width: 75, height: 65 },
  frame: { width: 140, height: 190 },
  wallet: { width: 95, height: 75 },
  usb: { width: 48, height: 18 },
};

/** Marge intérieure minimale, en part du petit côté : maximise la surface utilisable. */
const MARGIN = 0.015;
/** Corps du texte, en part du petit côté utile, pour un réglage de taille à 0 puis à 100. */
const TEXT_MIN = 0.05;
const TEXT_MAX = 0.36;
const LINE_HEIGHT = 1.15;
/** Part de la taille maximale que garde une image au réglage 0 (petit logo) jusqu'à 100 (pleine zone). */
const IMAGE_MIN = 0.12;
/** Grand côté du fichier d'impression, en pixels. */
const PRINT_LONG_SIDE = 1600;

/** Largeur d'un texte pour une police et un corps donnés, dans l'unité du corps. Fournie par le navigateur, ou par les tests. */
export type Measure = (text: string, font: FontKey, size: number) => number;

export type Box = { x: number; y: number; width: number; height: number };
export type ImageBox = Box & { id: string; file: string; rotation: number };
/** Une ligne de texte : `x` et `y` désignent son centre. */
export type TextLine = { text: string; x: number; y: number; width: number };
export type TextLayout = {
  id: string;
  lines: TextLine[];
  font: FontKey;
  color: string;
  strokeColor: string | null;
  strokeWidthMm: number;
  size: number;
  lineHeight: number;
  rotation: number;
  bounds: Box;
};
export type Layout = {
  width: number;
  height: number;
  texts: TextLayout[];
  images: ImageBox[];
  /** Premier bloc de texte (raccourci de rétrocompatibilité). */
  text: TextLayout | null;
  /** Première image (raccourci de rétrocompatibilité). */
  image: ImageBox | null;
};

function wrap(words: string[], font: FontKey, size: number, maxWidth: number, measure: Measure) {
  const lines: { text: string; width: number }[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    // Un mot plus large que la zone reste seul sur sa ligne : c'est le corps qui diminuera, on ne coupe pas un mot.
    if (current && measure(candidate, font, size) > maxWidth) {
      lines.push({ text: current, width: measure(current, font, size) });
      current = word;
    } else current = candidate;
  }
  lines.push({ text: current, width: measure(current, font, size) });
  return lines;
}

/** Plus grand corps, au plus égal au corps demandé, pour lequel le texte tient dans la largeur et la hauteur utiles. */
function fitText(words: string[], font: FontKey, requested: number, maxWidth: number, maxHeight: number, measure: Measure) {
  let size = requested;
  let lines = wrap(words, font, size, maxWidth, measure);
  for (let pass = 0; pass < 12; pass++) {
    const widest = Math.max(...lines.map((l) => l.width));
    const factor = Math.min(1, maxWidth / widest, maxHeight / (lines.length * size * LINE_HEIGHT));
    if (factor >= 1) break;
    size *= factor * 0.995;
    lines = wrap(words, font, size, maxWidth, measure);
  }
  return { size, lines };
}

/**
 * Calcule la mise en place de tous les calques (images et textes) d'une face.
 * @param imageRatios table `fichier -> largeur / hauteur` des images chargées.
 */
export function layoutSide(
  template: Template,
  side: SideDesign,
  measure: Measure,
  imageRatios?: ReadonlyMap<string, number> | Record<string, number> | null,
): Layout {
  const { width, height } = PRINT_ZONES[template];
  const margin = Math.min(width, height) * MARGIN;
  const innerWidth = width - 2 * margin;
  const innerHeight = height - 2 * margin;

  const ratioOf = (file: string): number | null => {
    if (!imageRatios) return null;
    const v = imageRatios instanceof Map ? imageRatios.get(file) : (imageRatios as Record<string, number>)[file];
    return typeof v === "number" && v > 0 ? v : null;
  };

  const images: ImageBox[] = [];
  for (const layer of side.images) {
    const ratio = ratioOf(layer.file);
    if (!ratio) continue;
    const scale = IMAGE_MIN + (1 - IMAGE_MIN) * (layer.size / 100);
    const fitWidth = Math.min(innerWidth, innerHeight * ratio);
    const boxWidth = fitWidth * scale;
    const boxHeight = (fitWidth / ratio) * scale;
    images.push({
      id: layer.id,
      file: layer.file,
      x: margin + (innerWidth - boxWidth) * (layer.x / 100),
      y: margin + (innerHeight - boxHeight) * (layer.y / 100),
      width: boxWidth,
      height: boxHeight,
      rotation: layer.rotation,
    });
  }

  const texts: TextLayout[] = [];
  for (const layer of side.texts) {
    const content = cleanText(layer.text);
    if (!content) continue;
    const requested = (TEXT_MIN + (TEXT_MAX - TEXT_MIN) * (layer.size / 100)) * Math.min(innerWidth, innerHeight);
    const { size, lines } = fitText(content.split(" "), layer.font, requested, innerWidth, innerHeight, measure);
    const lineHeight = size * LINE_HEIGHT;
    const widest = Math.max(...lines.map((l) => l.width));
    const totalHeight = lines.length * lineHeight;
    const centerX = margin + widest / 2 + (innerWidth - widest) * (layer.x / 100);
    const top = margin + (innerHeight - totalHeight) * (layer.y / 100);
    const strokeColor = layer.strokeColor ? resolveColor(layer.strokeColor) : null;
    const strokeWidthMm = strokeColor && layer.strokeWidth > 0 ? size * (0.04 + (layer.strokeWidth / 100) * 0.14) : 0;
    texts.push({
      id: layer.id,
      font: layer.font,
      color: resolveColor(layer.color),
      strokeColor,
      strokeWidthMm,
      size,
      lineHeight,
      rotation: layer.rotation,
      bounds: { x: centerX - widest / 2, y: top, width: widest, height: totalHeight },
      lines: lines.map((line, i) => ({ ...line, x: centerX, y: top + (i + 0.5) * lineHeight })),
    });
  }

  return {
    width,
    height,
    texts,
    images,
    text: texts[0] ?? null,
    image: images[0] ?? null,
  };
}

/**
 * Mise en place de la face demandée (ou de la face active `design.side`).
 */
export function layoutDesign(
  template: Template,
  design: Design,
  measure: Measure,
  imageRatios?: ReadonlyMap<string, number> | Record<string, number> | number | null,
  side?: Side,
): Layout {
  const targetSide = side ?? design.side;
  const sideDesign = design[targetSide];
  if (typeof imageRatios === "number") {
    const firstFile = sideDesign.images[0]?.file;
    const map = firstFile ? new Map([[firstFile, imageRatios]]) : null;
    return layoutSide(template, sideDesign, measure, map);
  }
  return layoutSide(template, sideDesign, measure, imageRatios);
}

/** Dimensions en pixels du fichier d'impression : la zone imprimable seule, 1600 px de grand côté. */
export function printPixels(template: Template) {
  const { width, height } = PRINT_ZONES[template];
  const scale = PRINT_LONG_SIDE / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
