/**
 * Personnalisation d'un produit : ce que le vendeur autorise (gabarit, couleurs, texte, image, suppléments)
 * et ce que le client a créé (le « dessin » : faces avant et arrière indépendantes, textes et images multiples,
 * palette complète de couleurs et collection de polices).
 * Fonctions pures, partagées par le navigateur et le serveur : le serveur revalide toujours un dessin avec
 * `parseDesign` avant de l'enregistrer.
 */

import { COLORS } from "./colors";
import { MAX_ORDER_CENTS } from "./constants";
import { parseAmountToCents } from "./format";

export const TEMPLATES = [
  "mug",
  "tshirt",
  "short",
  "bottle",
  "totebag",
  "hoodie",
  "polo",
  "cap",
  "cushion",
  "apron",
  "mousepad",
  "drawstring",
  "backpack",
  "phonecase",
  "babybody",
  "notebook",
  "keychain",
  "candle",
  "frame",
  "wallet",
  "usb",
  "loosetshirt",
  "crewneck",
  "buckethat",
  "beanie",
  "tumbler",
  "pouch",
  "poster",
  "blanket",
  "coaster",
  "badge",
  "deskmat",
  "kidstshirt",
  "longpolo",
] as const;
export type Template = (typeof TEMPLATES)[number];

export const SIDES = ["front", "back"] as const;
export type Side = (typeof SIDES)[number];

export { COLORS };
export type ColorKey = keyof typeof COLORS;
export const COLOR_KEYS = Object.keys(COLORS) as ColorKey[];
export const isColor = (value: unknown): value is ColorKey => typeof value === "string" && Object.hasOwn(COLORS, value);

export const HEX_COLOR = /^#[0-9a-f]{6}$/i;
export const isHexColor = (value: unknown): value is string => typeof value === "string" && HEX_COLOR.test(value);

/** Normalise une couleur (clé nommée ou hexadécimal #rrggbb) ; rend null si invalide. */
export function normalizeColor(value: unknown): string | null {
  if (isColor(value)) return value;
  if (isHexColor(value)) return value.toLowerCase();
  return null;
}

/** Résout une clé de couleur ou un code hexadécimal en « #rrggbb ». */
export function resolveColor(value: string): string {
  if (isColor(value)) return COLORS[value];
  if (isHexColor(value)) return value.toLowerCase();
  return COLORS.blanc;
}

/** Nuancier complet pour l'encre et le contour du texte (en plus du sélecteur libre). */
export const TEXT_PALETTE = [
  "#141416", "#26262b", "#5c5d66", "#a3a5ad", "#f7f5f0", "#ffffff",
  "#1f2547", "#1d4ed8", "#2563eb", "#0284c7", "#2b8a96", "#06b6d4",
  "#14532d", "#2f5d46", "#16a34a", "#84cc16", "#facc15", "#ebc45a",
  "#f97316", "#ea580c", "#b4401f", "#dc2626", "#991b1b", "#e11d48",
  "#ec4899", "#f472b6", "#a855f7", "#6d28d9", "#78350f", "#d4af37",
] as const;

/** Nuancier de teintes proposées pour l'objet (t-shirt, short, tasse), en plus du sélecteur libre. */
export const GARMENT_PALETTE = [
  "#f7f5f0", "#eadfc4", "#d6d3cd", "#8c8e94", "#26262b", "#141416",
  "#1f2547", "#23479c", "#7eb6d9", "#2b8a96", "#2f5d46", "#7c9a82",
  "#ebc45a", "#e88b48", "#b4401f", "#7a1f2e", "#e07a7a", "#b8a9d6",
] as const;

export const FONT_CATEGORIES = ["classic", "calligraphy", "exotic", "street", "gothic", "retro", "futuristic"] as const;
export type FontCategory = (typeof FONT_CATEGORIES)[number];

export type FontDef = {
  key: string;
  label: string;
  category: FontCategory;
  /** Nom de la famille Google Fonts (absent pour les 4 polices déjà déclarées dans `fonts.ts`). */
  googleFamily?: string;
  weight: number;
  stretch?: "condensed" | "normal";
};

/**
 * Collection de 39 polices (4 socle + 35 exotiques / calligraphiques / street / gothiques / rétro / futuristes).
 * Déclarée ici sans dépendance à `next/font/google` pour rester lisible côté serveur et dans le back-office.
 */
export const FONT_CATALOG = [
  // Classiques
  { key: "enseigne", label: "Enseigne", category: "classic", weight: 800, stretch: "condensed" },
  { key: "ronde", label: "Ronde", category: "classic", weight: 700 },
  { key: "classique", label: "Classique", category: "classic", weight: 600 },
  { key: "manuscrite", label: "Manuscrite", category: "classic", weight: 700 },
  { key: "empire", label: "Abril Fatface", category: "classic", googleFamily: "Abril Fatface", weight: 400 },
  // Calligraphie & Pinceau
  { key: "calligraphie", label: "Great Vibes", category: "calligraphy", googleFamily: "Great Vibes", weight: 400 },
  { key: "pinceau", label: "Kaushan Script", category: "calligraphy", googleFamily: "Kaushan Script", weight: 400 },
  { key: "tropical", label: "Pacifico", category: "calligraphy", googleFamily: "Pacifico", weight: 400 },
  { key: "festival", label: "Lobster", category: "calligraphy", googleFamily: "Lobster", weight: 400 },
  { key: "signature", label: "Sacramento", category: "calligraphy", googleFamily: "Sacramento", weight: 400 },
  // Exotiques & Orientales
  { key: "orientale", label: "Shojumaru", category: "exotic", googleFamily: "Shojumaru", weight: 400 },
  { key: "zen", label: "Yuji Boku", category: "exotic", googleFamily: "Yuji Boku", weight: 400 },
  { key: "vague", label: "Modak", category: "exotic", googleFamily: "Modak", weight: 400 },
  { key: "runes", label: "Metamorphous", category: "exotic", googleFamily: "Metamorphous", weight: 400 },
  { key: "royal", label: "Almendra Display", category: "exotic", googleFamily: "Almendra Display", weight: 400 },
  { key: "papyrus", label: "Macondo Swash", category: "exotic", googleFamily: "Macondo Swash Caps", weight: 400 },
  { key: "tribal", label: "Uncial Antiqua", category: "exotic", googleFamily: "Uncial Antiqua", weight: 400 },
  { key: "sahara", label: "Cinzel Decorative", category: "exotic", googleFamily: "Cinzel Decorative", weight: 700 },
  // Street & Graffiti
  { key: "graffiti", label: "Permanent Marker", category: "street", googleFamily: "Permanent Marker", weight: 400 },
  { key: "tag", label: "Wet Paint", category: "street", googleFamily: "Rubik Wet Paint", weight: 400 },
  { key: "bombe", label: "Spray Paint", category: "street", googleFamily: "Rubik Spray Paint", weight: 400 },
  { key: "pochoir", label: "Black Ops One", category: "street", googleFamily: "Black Ops One", weight: 400 },
  { key: "bd", label: "Bangers", category: "street", googleFamily: "Bangers", weight: 400 },
  // Gothique & Métal
  { key: "gothique", label: "Unifraktur", category: "gothic", googleFamily: "UnifrakturMaguntia", weight: 400 },
  { key: "blason", label: "Pirata One", category: "gothic", googleFamily: "Pirata One", weight: 400 },
  { key: "metal", label: "Metal Mania", category: "gothic", googleFamily: "Metal Mania", weight: 400 },
  { key: "flamme", label: "Burned", category: "gothic", googleFamily: "Rubik Burned", weight: 400 },
  { key: "horreur", label: "Creepster", category: "gothic", googleFamily: "Creepster", weight: 400 },
  { key: "tatouage", label: "Nosifer", category: "gothic", googleFamily: "Nosifer", weight: 400 },
  // Rétro & Pop
  { key: "groovy", label: "Bubbles", category: "retro", googleFamily: "Rubik Bubbles", weight: 400 },
  { key: "psyche", label: "Shrikhand", category: "retro", googleFamily: "Shrikhand", weight: 400 },
  { key: "disco", label: "Monoton", category: "retro", googleFamily: "Monoton", weight: 400 },
  { key: "western", label: "Rye", category: "retro", googleFamily: "Rye", weight: 400 },
  { key: "cirque", label: "Fascinate Inline", category: "retro", googleFamily: "Fascinate Inline", weight: 400 },
  { key: "labyrinthe", label: "Bungee Shade", category: "retro", googleFamily: "Bungee Shade", weight: 400 },
  // Futuriste & Arcade
  { key: "cyber", label: "Orbitron", category: "futuristic", googleFamily: "Orbitron", weight: 700 },
  { key: "glitch", label: "Glitch", category: "futuristic", googleFamily: "Rubik Glitch", weight: 400 },
  { key: "pixel", label: "Press Start 2P", category: "futuristic", googleFamily: "Press Start 2P", weight: 400 },
  { key: "crayon", label: "Fredericka", category: "futuristic", googleFamily: "Fredericka the Great", weight: 400 },
] as const satisfies readonly FontDef[];

export type FontKey = (typeof FONT_CATALOG)[number]["key"];
export const FONTS = FONT_CATALOG.map((f) => f.key) as [FontKey, ...FontKey[]];
export const FONT_BY_KEY = Object.fromEntries(FONT_CATALOG.map((f) => [f.key, f])) as Record<FontKey, (typeof FONT_CATALOG)[number]>;
export const isFont = (value: unknown): value is FontKey => typeof value === "string" && Object.hasOwn(FONT_BY_KEY, value);

/** Nom affichable d'une police (pour le back-office et l'accessibilité). */
export function fontLabel(font: FontKey): string {
  return FONT_BY_KEY[font]?.label ?? font;
}

/** Plafond d'un bloc de texte, quel que soit le réglage du produit. */
export const MAX_TEXT = 40;
/** Nombre maximal de blocs de texte par face. */
export const MAX_TEXTS_PER_SIDE = 5;
/** Nombre maximal d'images par face. */
export const MAX_IMAGES_PER_SIDE = 6;
/** Nombre maximal d'images au total (devant + arrière). */
export const MAX_TOTAL_IMAGES = 10;

/** Nom d'un fichier de personnalisation, toujours généré par le serveur (`src/lib/upload.ts`). */
export const CUSTOM_FILE = /^perso-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export type CustomizerOptions = {
  template: Template;
  colors: ColorKey[];
  /** 0 : pas de texte sur ce produit. */
  textMax: number;
  allowImage: boolean;
  /** Supplément par face imprimée (devant et/ou arrière). */
  surchargeCents: number;
  /** Supplément par image supplémentaire au-delà de la première. */
  imageSurchargeCents: number;
};

type ProductCustomFields = {
  customTemplate: string;
  customColors: string;
  customTextMax: number;
  customImage: boolean;
  customSurchargeCents: number;
  customImageSurchargeCents?: number;
  customPrint?: boolean;
};

/**
 * Réglages de personnalisation d'un produit, ou null s'il n'est pas personnalisable. L'outil actuel ne sait
 * qu'imprimer : un objet dont l'impression est coupée ne se personnalise pas tant que L'établi ne l'a pas remplacé.
 */
export function customizerOptions(product: ProductCustomFields): CustomizerOptions | null {
  const template = TEMPLATES.find((t) => t === product.customTemplate);
  if (!template || product.customPrint === false) return null;
  const colors = [...new Set(product.customColors.split(",").map((c) => c.trim()))].filter(isColor);
  return {
    template,
    colors: colors.length ? colors : ["blanc"],
    textMax: Math.min(Math.max(Math.trunc(product.customTextMax) || 0, 0), MAX_TEXT),
    allowImage: product.customImage,
    surchargeCents: Math.max(product.customSurchargeCents, 0),
    imageSurchargeCents: Math.max(product.customImageSurchargeCents ?? 0, 0),
  };
}

export type CustomSettingsField = "customTemplate" | "customColors" | "customTextMax" | "customSurcharge" | "customImageSurcharge";
export type CustomSettingsError = "template" | "colorUnknown" | "textMax" | "nothingAllowed" | "surcharge" | "surchargeTooHigh";
export type CustomSettings =
  | { customTemplate: "" }
  | {
      customTemplate: Template;
      customColors: string;
      customTextMax: number;
      customImage: boolean;
      customSurchargeCents: number;
      customImageSurchargeCents: number;
    };

/**
 * Valide les réglages saisis par le vendeur dans le back-office (champs bruts du formulaire).
 */
export function parseCustomSettings(
  input: { template: string; colors: string[]; textMax: string; image: boolean; surcharge: string; imageSurcharge?: string },
  priceCents: number,
): { ok: true; data: CustomSettings } | { ok: false; errors: Partial<Record<CustomSettingsField, CustomSettingsError>> } {
  if (input.template === "") return { ok: true, data: { customTemplate: "" } };
  const errors: Partial<Record<CustomSettingsField, CustomSettingsError>> = {};

  const template = TEMPLATES.find((t) => t === input.template);
  if (!template) errors.customTemplate = "template";

  if (input.colors.length > 0 && !input.colors.every(isColor)) errors.customColors = "colorUnknown";

  const textRaw = input.textMax.trim();
  const textMax = /^\d+$/.test(textRaw) ? Number(textRaw) : NaN;
  if (!(textMax >= 0 && textMax <= MAX_TEXT)) errors.customTextMax = "textMax";
  else if (textMax === 0 && !input.image) errors.customTextMax = "nothingAllowed";

  const surcharge = input.surcharge.trim() === "" ? 0 : parseAmountToCents(input.surcharge);
  if (!Number.isInteger(surcharge) || surcharge < 0) errors.customSurcharge = "surcharge";
  else if ((Number.isFinite(priceCents) ? priceCents : 0) + surcharge > MAX_ORDER_CENTS) errors.customSurcharge = "surchargeTooHigh";

  const imgRaw = (input.imageSurcharge ?? "").trim();
  const imageSurcharge = imgRaw === "" ? 0 : parseAmountToCents(imgRaw);
  if (!Number.isInteger(imageSurcharge) || imageSurcharge < 0) errors.customImageSurcharge = "surcharge";
  else if ((Number.isFinite(priceCents) ? priceCents : 0) + imageSurcharge > MAX_ORDER_CENTS) errors.customImageSurcharge = "surchargeTooHigh";

  if (!template || Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    data: {
      customTemplate: template,
      customColors: input.colors.length ? COLOR_KEYS.filter((c) => input.colors.includes(c)).join(",") : "blanc",
      customTextMax: textMax,
      customImage: input.image,
      customSurchargeCents: surcharge,
      customImageSurchargeCents: imageSurcharge,
    },
  };
}

// Caractères invisibles qui n'ont rien à faire sur un objet imprimé. Le liant U+200D reste : il assemble les émojis composés.
const INVISIBLE = /[\u0000-\u0008\u000e-\u001f\u007f-\u009f​‌‎‏‪-‮⁠-⁤⁦-⁩﻿]/g;

/** Texte tel qu'il sera imprimé : une seule ligne, sans espaces superflus ni caractères invisibles. */
export function cleanText(raw: string) {
  return raw.normalize("NFC").replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
}

const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });

/** Découpe en caractères tels que les voit le lecteur : un émoji composé ou une lettre accentuée compte pour un. */
export function graphemes(text: string) {
  return Array.from(segmenter.segment(text), (s) => s.segment);
}

export function textLength(text: string) {
  return graphemes(text).length;
}

function luminance(hex: string) {
  const channel = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Rapport de contraste WCAG entre deux couleurs « #rrggbb » (de 1 à 21). */
export function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** Seuil de confort pour alerter le client si l'encre se fond trop dans la couleur de l'objet. */
const MIN_INK_CONTRAST = 1.6;

export const inkReadable = (ink: string, body: string) => contrast(resolveColor(ink), resolveColor(body)) >= MIN_INK_CONTRAST;

/** Encre lisible par défaut sur une couleur d'objet donnée. */
export function inkFor(body: string, wanted?: string): string {
  const bodyHex = resolveColor(body);
  if (wanted) {
    const norm = normalizeColor(wanted);
    if (norm && contrast(resolveColor(norm), bodyHex) >= MIN_INK_CONTRAST) return norm;
  }
  return contrast(COLORS.blanc, bodyHex) >= contrast(COLORS.indigo, bodyHex) ? "blanc" : "indigo";
}

/** Un bloc de texte placé sur une face. */
export type TextLayer = {
  id: string;
  text: string;
  font: FontKey;
  /** Couleur de l'encre (ColorKey ou #rrggbb). */
  color: string;
  /** Couleur du contour facultatif (#rrggbb), ou null. */
  strokeColor: string | null;
  /** Épaisseur du contour (0 à 100). */
  strokeWidth: number;
  /** Taille relative (0 à 100). */
  size: number;
  /** Position horizontale : 0 à gauche de la zone imprimable, 100 à droite. */
  x: number;
  /** Position verticale : 0 en haut de la zone imprimable, 100 en bas. */
  y: number;
  /** Rotation en degrés (-180 à 180). */
  rotation: number;
};

/** Une image placée sur une face. */
export type ImageLayer = {
  id: string;
  /** Nom du fichier généré par le serveur (`perso-…`). */
  file: string;
  /** Taille relative (0 à 100). */
  size: number;
  x: number;
  y: number;
  /** Rotation en degrés (-180 à 180). */
  rotation: number;
};

/** Contenu indépendant d'une face (devant ou arrière). */
export type SideDesign = {
  texts: TextLayer[];
  images: ImageLayer[];
};

/** Dessin complet : face active affichée, couleur de l'objet, et faces avant / arrière indépendantes. */
export type Design = {
  side: Side;
  color: string;
  front: SideDesign;
  back: SideDesign;
};

export function emptySide(): SideDesign {
  return { texts: [], images: [] };
}

export function createTextLayer(overrides: Partial<TextLayer> = {}): TextLayer {
  return {
    id: overrides.id ?? `t-${Math.random().toString(36).slice(2, 9)}`,
    text: overrides.text ?? "",
    font: overrides.font ?? "enseigne",
    color: overrides.color ?? COLORS.indigo,
    strokeColor: overrides.strokeColor ?? null,
    strokeWidth: overrides.strokeWidth ?? 0,
    size: overrides.size ?? 50,
    x: overrides.x ?? 50,
    y: overrides.y ?? 50,
    rotation: overrides.rotation ?? 0,
  };
}

export function createImageLayer(file: string, overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: overrides.id ?? `i-${Math.random().toString(36).slice(2, 9)}`,
    file,
    size: overrides.size ?? 65,
    x: overrides.x ?? 50,
    y: overrides.y ?? 50,
    rotation: overrides.rotation ?? 0,
  };
}

export function defaultDesign(options: CustomizerOptions): Design {
  return {
    side: "front",
    color: options.colors[0] ?? "blanc",
    front: emptySide(),
    back: emptySide(),
  };
}

export type DesignError = "color" | "textTooLong" | "image" | "tooManyImages" | "empty";

const setting = (value: unknown, fallback = 50) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(Math.round(value), 0), 100) : fallback;

const angleSetting = (value: unknown) =>
  typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(Math.round(value), -180), 180) : 0;

function parseTextLayer(
  raw: unknown,
  index: number,
  bodyColor: string,
  options: CustomizerOptions,
): { ok: true; layer: TextLayer | null } | { ok: false; error: DesignError } {
  if (typeof raw !== "object" || raw === null) return { ok: true, layer: null };
  const r = raw as Record<string, unknown>;
  const text = options.textMax > 0 && typeof r.text === "string" ? cleanText(r.text) : "";
  if (text === "") return { ok: true, layer: null };
  if (textLength(text) > options.textMax) return { ok: false, error: "textTooLong" };

  const rawColor = normalizeColor(r.color ?? r.ink);
  const color = rawColor ?? inkFor(bodyColor);
  const strokeColor = r.strokeColor != null && r.strokeColor !== "" ? normalizeColor(r.strokeColor) : null;
  const strokeWidth = strokeColor ? setting(r.strokeWidth, 25) : 0;
  const id = typeof r.id === "string" && r.id.trim() ? r.id.trim().slice(0, 40) : `t-${index + 1}`;

  return {
    ok: true,
    layer: {
      id,
      text,
      font: isFont(r.font) ? r.font : "enseigne",
      color,
      strokeColor,
      strokeWidth,
      size: setting(r.size ?? r.textSize, 50),
      x: setting(r.x ?? r.textX, 50),
      y: setting(r.y ?? r.textY, 50),
      rotation: angleSetting(r.rotation),
    },
  };
}

function parseImageLayer(
  raw: unknown,
  index: number,
  options: CustomizerOptions,
): { ok: true; layer: ImageLayer | null } | { ok: false; error: DesignError } {
  if (typeof raw !== "object" || raw === null) return { ok: true, layer: null };
  const r = raw as Record<string, unknown>;
  const file = r.file ?? r.image;
  if (file == null || file === "") return { ok: true, layer: null };
  if (!options.allowImage || typeof file !== "string" || !CUSTOM_FILE.test(file)) return { ok: false, error: "image" };
  const id = typeof r.id === "string" && r.id.trim() ? r.id.trim().slice(0, 40) : `i-${index + 1}`;
  return {
    ok: true,
    layer: {
      id,
      file,
      size: setting(r.size ?? r.imageSize, 65),
      x: setting(r.x ?? r.imageX, 50),
      y: setting(r.y ?? r.imageY, 50),
      rotation: angleSetting(r.rotation),
    },
  };
}

function parseSide(
  raw: unknown,
  bodyColor: string,
  options: CustomizerOptions,
): { ok: true; side: SideDesign } | { ok: false; error: DesignError } {
  if (typeof raw !== "object" || raw === null) return { ok: true, side: emptySide() };
  const r = raw as Record<string, unknown>;

  const texts: TextLayer[] = [];
  if (Array.isArray(r.texts)) {
    for (let i = 0; i < r.texts.length && texts.length < MAX_TEXTS_PER_SIDE; i++) {
      const parsed = parseTextLayer(r.texts[i], i, bodyColor, options);
      if (!parsed.ok) return parsed;
      if (parsed.layer) texts.push(parsed.layer);
    }
  }

  const images: ImageLayer[] = [];
  if (Array.isArray(r.images)) {
    if (r.images.length > MAX_IMAGES_PER_SIDE) return { ok: false, error: "tooManyImages" };
    for (let i = 0; i < r.images.length; i++) {
      const parsed = parseImageLayer(r.images[i], i, options);
      if (!parsed.ok) return parsed;
      if (parsed.layer) images.push(parsed.layer);
    }
  }

  return { ok: true, side: { texts, images } };
}

/**
 * Valide un dessin reçu du navigateur ou d'une commande figée contre les réglages du produit.
 * Accepte aussi l'ancien format plat (`{ side, color, text, font, ink, image, … }`) et le convertit
 * automatiquement vers `{ side, color, front, back }`.
 */
export function parseDesign(input: unknown, options: CustomizerOptions): { ok: true; design: Design } | { ok: false; error: DesignError } {
  if (typeof input !== "object" || input === null) return { ok: false, error: "color" };
  const raw = input as Record<string, unknown>;

  const color = normalizeColor(raw.color);
  if (!color) return { ok: false, error: "color" };

  const activeSide: Side = SIDES.find((s) => s === raw.side) ?? "front";

  // Nouveau format multi-faces
  if (raw.front !== undefined || raw.back !== undefined) {
    const front = parseSide(raw.front, color, options);
    if (!front.ok) return front;
    const back = parseSide(raw.back, color, options);
    if (!back.ok) return back;
    if (front.side.images.length + back.side.images.length > MAX_TOTAL_IMAGES) return { ok: false, error: "tooManyImages" };
    return {
      ok: true,
      design: {
        side: activeSide,
        color,
        front: front.side,
        back: back.side,
      },
    };
  }

  // Ancien format plat (rétrocompatibilité des commandes et tests existants)
  const legacyText = options.textMax > 0 && typeof raw.text === "string" ? cleanText(raw.text) : "";
  if (textLength(legacyText) > options.textMax) return { ok: false, error: "textTooLong" };

  let legacyImage: string | null = null;
  if (raw.image != null && raw.image !== "") {
    if (!options.allowImage || typeof raw.image !== "string" || !CUSTOM_FILE.test(raw.image)) return { ok: false, error: "image" };
    legacyImage = raw.image;
  }

  const sideContent: SideDesign = {
    texts: legacyText
      ? [
          {
            id: "t-1",
            text: legacyText,
            font: isFont(raw.font) ? raw.font : "enseigne",
            color: inkFor(color, normalizeColor(raw.ink) ?? undefined),
            strokeColor: null,
            strokeWidth: 0,
            size: setting(raw.textSize, 50),
            x: setting(raw.textX, 50),
            y: setting(raw.textY, 50),
            rotation: 0,
          },
        ]
      : [],
    images: legacyImage
      ? [
          {
            id: "i-1",
            file: legacyImage,
            size: setting(raw.imageSize, 60),
            x: setting(raw.imageX, 50),
            y: setting(raw.imageY, 50),
            rotation: 0,
          },
        ]
      : [],
  };

  return {
    ok: true,
    design: {
      side: activeSide,
      color,
      front: activeSide === "front" ? sideContent : emptySide(),
      back: activeSide === "back" ? sideContent : emptySide(),
    },
  };
}

/** Une face porte-t-elle au moins un texte non vide ou une image ? */
export function sideHasContent(side: SideDesign): boolean {
  return side.texts.some((t) => cleanText(t.text) !== "") || side.images.length > 0;
}

type DesignLike =
  | Pick<Design, "front" | "back">
  | { data?: string | null; text?: string; image?: string | null };

function normalizeDesignLike(input: DesignLike): { front: SideDesign; back: SideDesign } {
  if ("front" in input && "back" in input && input.front && input.back) {
    return { front: input.front, back: input.back };
  }
  const legacy = input as { data?: string | null; text?: string; image?: string | null };
  if (typeof legacy.data === "string" && legacy.data) {
    try {
      const parsed = JSON.parse(legacy.data) as Partial<Design>;
      if (parsed && parsed.front && parsed.back) return { front: parsed.front, back: parsed.back };
    } catch {
      // repli sur les colonnes plates
    }
  }
  const hasText = typeof legacy.text === "string" && cleanText(legacy.text) !== "";
  const hasImage = typeof legacy.image === "string" && legacy.image !== "";
  return {
    front: {
      texts: hasText ? [createTextLayer({ text: cleanText(legacy.text!) })] : [],
      images: hasImage ? [createImageLayer(legacy.image!)] : [],
    },
    back: emptySide(),
  };
}

/** Nombre de faces portant une impression (0, 1 ou 2). */
export function printedSidesCount(design: DesignLike): number {
  const { front, back } = normalizeDesignLike(design);
  return (sideHasContent(front) ? 1 : 0) + (sideHasContent(back) ? 1 : 0);
}

/** Nombre total d'images placées sur le produit (devant + arrière). */
export function countImages(design: DesignLike): number {
  const { front, back } = normalizeDesignLike(design);
  return front.images.length + back.images.length;
}

/** Liste ordonnée de tous les fichiers images (`perso-…`) utilisés par le dessin. */
export function designImages(design: Design): { side: Side; file: string; id: string }[] {
  return [
    ...design.front.images.map((img) => ({ side: "front" as const, file: img.file, id: img.id })),
    ...design.back.images.map((img) => ({ side: "back" as const, file: img.file, id: img.id })),
  ];
}

/** Y a-t-il quelque chose à imprimer ? */
export function isPrinted(design: DesignLike): boolean {
  return printedSidesCount(design) > 0;
}

export type PriceBreakdown = {
  printedSides: number;
  imageCount: number;
  extraImages: number;
  sideSurchargeCents: number;
  imageSurchargeCents: number;
  totalSurchargeCents: number;
};

/**
 * Détail du supplément d'impression :
 * - chaque face imprimée ajoute `surchargeCents` (1× si devant seul ou arrière seul, 2× si devant + arrière) ;
 * - chaque image supplémentaire au-delà de la première ajoute `imageSurchargeCents`.
 */
export function pricingBreakdown(
  options: Pick<CustomizerOptions, "surchargeCents"> & { imageSurchargeCents?: number },
  design: DesignLike,
): PriceBreakdown {
  const printedSides = printedSidesCount(design);
  const totalImages = countImages(design);
  const extraImages = Math.max(0, totalImages - 1);
  const sideSurchargeCents = printedSides * Math.max(0, options.surchargeCents);
  const imageSurchargeCents = extraImages * Math.max(0, options.imageSurchargeCents ?? 0);
  return {
    printedSides,
    imageCount: totalImages,
    extraImages,
    sideSurchargeCents,
    imageSurchargeCents,
    totalSurchargeCents: sideSurchargeCents + imageSurchargeCents,
  };
}

/** Prix unitaire d'un article personnalisé, en unités mineures. */
export function customizedUnitPrice(
  priceCents: number,
  options: Pick<CustomizerOptions, "surchargeCents"> & { imageSurchargeCents?: number },
  design: DesignLike,
) {
  return priceCents + pricingBreakdown(options, design).totalSurchargeCents;
}

function sameSide(a: SideDesign, b: SideDesign): boolean {
  const ta = a.texts.filter((t) => cleanText(t.text) !== "");
  const tb = b.texts.filter((t) => cleanText(t.text) !== "");
  if (ta.length !== tb.length || a.images.length !== b.images.length) return false;
  for (let i = 0; i < ta.length; i++) {
    const x = ta[i];
    const y = tb[i];
    if (
      cleanText(x.text) !== cleanText(y.text) ||
      x.font !== y.font ||
      resolveColor(x.color) !== resolveColor(y.color) ||
      (x.strokeColor ? resolveColor(x.strokeColor) : null) !== (y.strokeColor ? resolveColor(y.strokeColor) : null) ||
      (x.strokeColor ? x.strokeWidth : 0) !== (y.strokeColor ? y.strokeWidth : 0) ||
      x.size !== y.size ||
      x.x !== y.x ||
      x.y !== y.y ||
      x.rotation !== y.rotation
    )
      return false;
  }
  for (let i = 0; i < a.images.length; i++) {
    const x = a.images[i];
    const y = b.images[i];
    if (x.file !== y.file || x.size !== y.size || x.x !== y.x || x.y !== y.y || x.rotation !== y.rotation) return false;
  }
  return true;
}

/** Deux dessins donnent-ils le même objet ? L'onglet de face actif (`side`) et les identifiants de calques ne comptent pas. */
export function sameDesign(a: Design, b: Design) {
  if (resolveColor(a.color) !== resolveColor(b.color)) return false;
  return sameSide(a.front, b.front) && sameSide(a.back, b.back);
}

/** Toutes les couleurs, aucune limite de texte : une commande relue n'est pas revalidée contre les réglages actuels du produit. */
const ANY_PRODUCT: Omit<CustomizerOptions, "template"> = {
  colors: COLOR_KEYS,
  textMax: Number.POSITIVE_INFINITY,
  allowImage: true,
  surchargeCents: 0,
  imageSurchargeCents: 0,
};

export type StoredOrderDesign = {
  template: Template;
  design: Design;
  printFront: string | null;
  printBack: string | null;
  previewBack: string | null;
};

/**
 * Copie figée d'une ligne de commande (JSON écrit par `placeOrder`), relue pour le vendeur : gabarit,
 * dessin complet et fichiers d'impression éventuels (devant et arrière), ou null si absente ou illisible.
 */
export function readOrderDesign(raw: string | null | undefined): StoredOrderDesign | null {
  if (!raw) return null;
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  // Une création de L'établi se relit avec `lireCreationCommandee` (src/lib/etabli/commande.ts).
  if (record.format === 2) return null;
  const template = TEMPLATES.find((t) => t === record.template);
  if (!template) return null;
  const parsed = parseDesign(record, { template, ...ANY_PRODUCT });
  if (!parsed.ok) return null;
  const validFile = (v: unknown) => (typeof v === "string" && CUSTOM_FILE.test(v) ? v : null);
  return {
    template,
    design: parsed.design,
    printFront: validFile(record.printFront),
    printBack: validFile(record.printBack),
    previewBack: validFile(record.previewBack),
  };
}

export type DesignSummary = {
  /** Face principale (rétrocompatibilité) ; utiliser `sides` pour devant + arrière. */
  side: Side;
  sides: Side[];
  color: string;
  /** Premier texte (rétrocompatibilité) ; utiliser `texts` pour l'ensemble. */
  text: string;
  texts: string[];
  hasImage: boolean;
  imageCount: number;
};

/**
 * Résumé affichable d'un dessin (« Devant et arrière, « Anjah », 2 images »). Accepte aussi une ligne
 * `Customization` de Prisma ou la copie figée JSON d'une ligne de commande.
 */
export function describeDesign(
  input:
    | Design
    | { side?: string; color: string; text?: string; image?: string | null; data?: string | null; format?: number }
    | string
    | null
    | undefined,
): DesignSummary | null {
  let value: unknown = input;
  if (typeof input === "string") {
    try {
      value = JSON.parse(input);
    } catch {
      return null;
    }
  }
  if (typeof value !== "object" || value === null) return null;
  const r = value as Record<string, unknown>;
  if (r.format === 2) return null;

  // Ligne Prisma avec colonne JSON `data`
  if (typeof r.data === "string" && r.data) {
    try {
      const inner = JSON.parse(r.data);
      if (typeof inner === "object" && inner !== null) value = inner;
    } catch {
      // repli sur les colonnes plates
    }
  }

  const parsed = parseDesign(value, { template: "tshirt", ...ANY_PRODUCT });
  if (!parsed.ok) return null;
  const d = parsed.design;

  const sides: Side[] = [];
  if (sideHasContent(d.front)) sides.push("front");
  if (sideHasContent(d.back)) sides.push("back");
  const primarySide: Side = sides[0] ?? d.side;

  const texts = [...d.front.texts, ...d.back.texts].map((t) => cleanText(t.text)).filter(Boolean);
  const totalImages = d.front.images.length + d.back.images.length;

  return {
    side: primarySide,
    sides: sides.length ? sides : [d.side],
    color: d.color,
    text: texts[0] ?? "",
    texts,
    hasImage: totalImages > 0,
    imageCount: totalImages,
  };
}
