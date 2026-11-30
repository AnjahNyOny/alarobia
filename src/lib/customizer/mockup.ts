import type { Side, Template } from "../customization";
import { PRINT_ZONES, type Box, type Layout } from "./layout";

/**
 * Gabarits photo en 2D dans un cadre carré de 100 unités (`MOCKUP_FRAME`).
 * Chaque gabarit fournit la photo de face et de dos, la boîte englobante de l'objet (`body`),
 * la zone imprimable maximale (`zone`) aux proportions exactes de `PRINT_ZONES`, une silhouette
 * vectorielle (`silhouette`, plus découpe éventuelle `cutout` pour l'anse de la tasse) pour teinter
 * l'objet et contenir le dessin dans la matière, et les paramètres de projection.
 * Fonctions pures sans dépendance au DOM.
 */
export const MOCKUP_FRAME = 100;

export type Point = readonly [number, number];

export type Projection =
  | { kind: "cylinder"; arc: number; sag: number; sheen: number }
  | { kind: "fabric"; angle?: number; warp: number; shadow: number; sheen: number };

export type MockupSpec = {
  src: string;
  body: Box;
  zone: Box;
  /** Polygone fermé dans le cadre 0..100 couvrant l'objet (pour la teinte et le découpage). */
  silhouette: readonly Point[];
  /** Polygone secondaire optionnel à exclure (trou intérieur de l'anse de la tasse). */
  cutout?: readonly Point[];
  projection: Projection;
};

/** Zone placée par son coin et sa largeur ; la hauteur suit exactement les proportions de `PRINT_ZONES`. */
const zoneAt = (template: Template, x: number, y: number, width: number): Box => ({
  x,
  y,
  width,
  height: (width * PRINT_ZONES[template].height) / PRINT_ZONES[template].width,
});

const mirrorPoly = (pts: readonly Point[]): Point[] => pts.map(([x, y]) => [Number((100 - x).toFixed(2)), y] as const);

const TSHIRT_SILHOUETTE: readonly Point[] = [
  [43.4, 19.0],
  [50.0, 21.8],
  [56.6, 19.0],
  [69.3, 24.4],
  [82.8, 36.8],
  [74.6, 47.0],
  [69.4, 43.8],
  [69.9, 80.6],
  [30.1, 80.6],
  [30.6, 43.8],
  [25.4, 47.0],
  [17.2, 36.8],
  [30.7, 24.4],
];

const TSHIRT_BACK_SILHOUETTE: readonly Point[] = [
  [43.4, 19.0],
  [50.0, 19.6],
  [56.6, 19.0],
  [69.3, 24.4],
  [82.8, 36.8],
  [74.6, 47.0],
  [69.4, 43.8],
  [69.9, 80.6],
  [30.1, 80.6],
  [30.6, 43.8],
  [25.4, 47.0],
  [17.2, 36.8],
  [30.7, 24.4],
];

const SHORT_SILHOUETTE: readonly Point[] = [
  [25.6, 15.1],
  [50.0, 16.4],
  [74.4, 15.1],
  [77.8, 24.0],
  [82.2, 38.0],
  [86.5, 58.0],
  [89.6, 77.2],
  [70.0, 81.8],
  [53.4, 85.0],
  [50.4, 63.0],
  [49.6, 63.0],
  [47.0, 85.0],
  [29.5, 81.8],
  [10.9, 77.5],
  [14.0, 58.0],
  [18.2, 38.0],
  [22.4, 24.0],
];

const MUG_FRONT_SILHOUETTE: readonly Point[] = [
  // Bord supérieur du cylindre
  [31.5, 32.0],
  [36.0, 31.0],
  [50.0, 30.5],
  [63.0, 31.0],
  [67.4, 32.0],
  // Départ haut de l'anse
  [67.4, 36.8],
  [73.5, 36.7],
  [79.2, 39.8],
  [82.4, 45.8],
  [82.8, 53.5],
  [80.2, 61.5],
  [74.2, 66.2],
  [67.2, 66.8],
  // Bas droit du cylindre
  [67.0, 74.2],
  [63.5, 76.4],
  [50.0, 77.4],
  [36.5, 76.4],
  [32.2, 74.2],
  // Côté gauche du cylindre
  [31.5, 53.0],
];

const MUG_FRONT_CUTOUT: readonly Point[] = [
  [67.5, 42.4],
  [72.6, 42.4],
  [76.8, 45.2],
  [78.2, 51.5],
  [76.4, 58.0],
  [72.2, 61.4],
  [67.3, 61.6],
];

/** Rectangle aux coins adoucis (8 points) dans le cadre 0..100, calibré ensuite sur la photo studio finale. */
const roundedRectPoly = (x: number, y: number, w: number, h: number, r = 3): readonly Point[] => [
  [Number((x + r).toFixed(1)), Number(y.toFixed(1))],
  [Number((x + w - r).toFixed(1)), Number(y.toFixed(1))],
  [Number((x + w).toFixed(1)), Number((y + r).toFixed(1))],
  [Number((x + w).toFixed(1)), Number((y + h - r).toFixed(1))],
  [Number((x + w - r).toFixed(1)), Number((y + h).toFixed(1))],
  [Number((x + r).toFixed(1)), Number((y + h).toFixed(1))],
  [Number(x.toFixed(1)), Number((y + h - r).toFixed(1))],
  [Number(x.toFixed(1)), Number((y + r).toFixed(1))],
];

const BOTTLE_SILHOUETTE: readonly Point[] = [
  [43.2, 22.5], [56.8, 22.5], [59.8, 27.5], [61.2, 34.0], [61.2, 87.5],
  [59.2, 89.8], [50.0, 90.4], [40.8, 89.8], [38.8, 87.5], [38.8, 34.0],
  [40.2, 27.5],
];

const TOTEBAG_SILHOUETTE: readonly Point[] = [
  [46.5, 9.6], [53.5, 9.6], [58.2, 13.5], [60.2, 22.0], [61.8, 40.0],
  [73.1, 40.0], [73.4, 88.7], [26.8, 88.7], [27.0, 40.0], [38.2, 40.0],
  [39.8, 22.0], [41.8, 13.5],
];

const TOTEBAG_CUTOUT: readonly Point[] = [
  [47.5, 11.4], [52.5, 11.4], [56.2, 15.0], [57.6, 23.0], [58.3, 40.0],
  [41.7, 40.0], [42.4, 23.0], [43.8, 15.0],
];

const HOODIE_FRONT_SILHOUETTE: readonly Point[] = [
  [50.0, 6.2], [58.0, 12.0], [63.6, 22.5], [59.0, 27.5], [72.0, 31.5],
  [81.8, 56.0], [92.6, 85.0], [85.5, 89.4], [72.6, 68.0], [72.2, 89.8],
  [50.0, 89.4], [27.6, 89.8], [27.2, 68.0], [14.5, 89.4], [7.2, 85.0],
  [18.0, 56.0], [28.0, 31.5], [41.0, 27.5], [36.2, 22.5], [42.0, 12.0],
];

const HOODIE_BACK_SILHOUETTE: readonly Point[] = [
  [36.5, 14.5], [63.5, 14.5], [62.5, 27.5], [72.0, 31.5], [82.0, 56.0],
  [92.8, 85.5], [85.5, 89.4], [72.5, 68.0], [71.8, 89.8], [50.0, 89.4],
  [28.0, 89.8], [27.5, 68.0], [14.5, 89.4], [7.2, 85.5], [18.0, 56.0],
  [28.0, 31.5], [37.5, 27.5],
];

const POLO_SILHOUETTE: readonly Point[] = [
  [42.5, 12.8], [57.5, 12.8], [72.5, 21.0], [87.2, 38.2], [76.8, 48.2],
  [72.4, 45.2], [73.2, 86.8], [26.8, 86.8], [27.6, 45.2], [23.2, 48.2],
  [12.8, 38.2], [27.5, 21.0],
];

const CAP_FRONT_SILHOUETTE: readonly Point[] = [
  [48.0, 22.8], [52.0, 22.8], [62.0, 25.5], [71.5, 33.5], [77.5, 45.5],
  [80.0, 58.0], [77.5, 61.0], [78.0, 72.5], [73.5, 77.2], [62.0, 74.5],
  [50.0, 72.0], [38.0, 74.5], [26.5, 77.2], [22.0, 72.5], [22.5, 61.0],
  [20.0, 58.0], [22.5, 45.5], [28.5, 33.5], [38.0, 25.5],
];

const CAP_BACK_SILHOUETTE: readonly Point[] = [
  [48.0, 23.0], [52.0, 23.0], [64.0, 26.0], [73.5, 35.0], [78.8, 48.0],
  [80.4, 62.5], [76.0, 71.0], [65.5, 75.8], [50.0, 77.2], [34.5, 75.8],
  [24.0, 71.0], [19.6, 62.5], [21.2, 48.0], [26.5, 35.0], [36.0, 26.0],
];

const CAP_BACK_CUTOUT: readonly Point[] = [
  [42.0, 55.2], [50.0, 54.2], [58.0, 55.2], [64.0, 60.5], [64.8, 68.0],
  [50.0, 69.5], [35.2, 68.0], [36.0, 60.5],
];

const CUSHION_SILHOUETTE: readonly Point[] = [
  [14.8, 17.5], [50.0, 21.0], [84.8, 17.5], [81.0, 35.0], [79.5, 50.0],
  [81.2, 68.0], [84.5, 83.2], [50.0, 81.8], [16.0, 83.2], [18.8, 68.0],
  [20.0, 50.0], [18.5, 35.0],
];

const APRON_SILHOUETTE: readonly Point[] = [
  [48.0, 5.5], [52.0, 5.5], [58.0, 10.5], [61.0, 22.0], [64.5, 35.0],
  [71.0, 44.0], [79.2, 49.0], [79.0, 94.2], [21.2, 94.2], [21.5, 49.0],
  [29.5, 44.0], [36.0, 35.0], [39.5, 22.0], [42.5, 10.5],
];

const APRON_CUTOUT: readonly Point[] = [
  [47.5, 7.8], [52.5, 7.8], [56.8, 12.5], [58.5, 22.8], [41.5, 22.8],
  [43.2, 12.5],
];

const DRAWSTRING_SILHOUETTE: readonly Point[] = [
  [26.0, 20.2], [50.0, 20.2], [74.0, 20.2], [75.8, 52.0], [76.5, 82.5],
  [50.0, 82.5], [23.5, 82.5], [24.2, 52.0],
];

const BABYBODY_SILHOUETTE: readonly Point[] = [
  [39.5, 13.5], [60.5, 13.5], [72.0, 17.0], [84.0, 25.0], [78.0, 37.5],
  [70.0, 36.0], [70.5, 62.0], [72.8, 72.0], [65.0, 79.0], [60.5, 89.2],
  [39.5, 89.2], [35.0, 79.0], [27.2, 72.0], [29.5, 62.0], [30.0, 36.0],
  [22.0, 37.5], [16.0, 25.0], [28.0, 17.0],
];

const BACKPACK_SILHOUETTE: readonly Point[] = [
  [42.0, 21.0], [58.0, 21.0], [67.0, 25.5], [72.5, 36.0], [74.5, 56.0],
  [74.0, 84.5], [69.0, 89.6], [31.0, 89.6], [26.0, 84.5], [25.5, 56.0],
  [27.5, 36.0], [33.0, 25.5],
];

const PHONECASE_SILHOUETTE = roundedRectPoly(32.2, 14.6, 35.6, 71.4, 5.0);
const PHONECASE_CUTOUT = roundedRectPoly(34.5, 16.8, 14.7, 15.2, 3.0);

const KEYCHAIN_FRONT_SILHOUETTE = roundedRectPoly(33.8, 36.2, 50.4, 27.4, 3.0);

const CANDLE_SILHOUETTE: readonly Point[] = [
  [27.8, 25.0], [34.0, 22.2], [50.0, 21.2], [66.0, 22.2], [73.6, 25.0],
  [72.2, 81.5], [66.0, 85.2], [50.0, 86.8], [34.0, 85.2], [29.2, 81.5],
];

const USB_FRONT_SILHOUETTE = roundedRectPoly(50.2, 39.6, 34.3, 21.2, 1.5);

const symmetricMockup = (
  template: Template,
  body: Box,
  zone: Box,
  silhouette: readonly Point[],
  projection: Projection,
): Record<Side, MockupSpec> => ({
  front: { src: `/mockups/${template}-front.jpg`, body, zone, silhouette, projection },
  back: { src: `/mockups/${template}-back.jpg`, body, zone, silhouette, projection },
});

export const MOCKUPS: Record<Template, Record<Side, MockupSpec>> = {
  mug: {
    front: {
      src: "/mockups/mug-front.jpg",
      body: { x: 31.5, y: 30.5, width: 51.5, height: 47 },
      zone: zoneAt("mug", 31.8, 33.8, 35.4),
      silhouette: MUG_FRONT_SILHOUETTE,
      cutout: MUG_FRONT_CUTOUT,
      projection: { kind: "cylinder", arc: 1.25, sag: 0.032, sheen: 0.22 },
    },
    back: {
      src: "/mockups/mug-back.jpg",
      body: { x: 17, y: 30.5, width: 51.5, height: 47 },
      zone: zoneAt("mug", 32.8, 33.8, 35.4),
      silhouette: mirrorPoly(MUG_FRONT_SILHOUETTE),
      cutout: mirrorPoly(MUG_FRONT_CUTOUT),
      projection: { kind: "cylinder", arc: 1.25, sag: 0.032, sheen: 0.22 },
    },
  },
  tshirt: {
    front: {
      src: "/mockups/tshirt-front.jpg",
      body: { x: 17, y: 18.8, width: 66, height: 61.7 },
      zone: zoneAt("tshirt", 30.2, 25.5, 39.6),
      silhouette: TSHIRT_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.14 },
    },
    back: {
      src: "/mockups/tshirt-back.jpg",
      body: { x: 17, y: 18.8, width: 66, height: 61.7 },
      zone: zoneAt("tshirt", 30.2, 23.0, 39.6),
      silhouette: TSHIRT_BACK_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.14 },
    },
  },
  short: {
    front: {
      src: "/mockups/short-front.jpg",
      body: { x: 11, y: 14.7, width: 79, height: 70.7 },
      zone: zoneAt("short", 15.5, 25.5, 69),
      silhouette: SHORT_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.4, shadow: 0.85, sheen: 0.12 },
    },
    back: {
      src: "/mockups/short-back.jpg",
      body: { x: 11, y: 14.7, width: 79, height: 70.7 },
      zone: zoneAt("short", 15.5, 25.5, 69),
      silhouette: SHORT_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.4, shadow: 0.85, sheen: 0.12 },
    },
  },
  bottle: symmetricMockup(
    "bottle",
    { x: 38.8, y: 22.5, width: 22.4, height: 68.0 },
    zoneAt("bottle", 39.6, 36.5, 20.8),
    BOTTLE_SILHOUETTE,
    { kind: "cylinder", arc: 1.2, sag: 0.025, sheen: 0.24 },
  ),
  totebag: {
    front: {
      src: "/mockups/totebag-front.jpg",
      body: { x: 26.8, y: 9.6, width: 46.6, height: 79.1 },
      zone: zoneAt("totebag", 31.5, 44.5, 37.0),
      silhouette: TOTEBAG_SILHOUETTE,
      cutout: TOTEBAG_CUTOUT,
      projection: { kind: "fabric", warp: 1.6, shadow: 0.85, sheen: 0.1 },
    },
    back: {
      src: "/mockups/totebag-back.jpg",
      body: { x: 26.8, y: 9.6, width: 46.6, height: 79.1 },
      zone: zoneAt("totebag", 31.5, 44.5, 37.0),
      silhouette: mirrorPoly(TOTEBAG_SILHOUETTE),
      cutout: mirrorPoly(TOTEBAG_CUTOUT),
      projection: { kind: "fabric", warp: 1.6, shadow: 0.85, sheen: 0.1 },
    },
  },
  hoodie: {
    front: {
      src: "/mockups/hoodie-front.jpg",
      body: { x: 7.2, y: 6.2, width: 85.4, height: 83.6 },
      zone: zoneAt("hoodie", 32.0, 34.5, 36.0),
      silhouette: HOODIE_FRONT_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.12 },
    },
    back: {
      src: "/mockups/hoodie-back.jpg",
      body: { x: 7.2, y: 14.5, width: 85.6, height: 75.3 },
      zone: zoneAt("hoodie", 32.0, 35.5, 36.0),
      silhouette: HOODIE_BACK_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.12 },
    },
  },
  polo: {
    front: {
      src: "/mockups/polo-front.jpg",
      body: { x: 12.8, y: 12.8, width: 74.4, height: 74.0 },
      zone: zoneAt("polo", 31.0, 29.5, 38.0),
      silhouette: POLO_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.0, shadow: 0.85, sheen: 0.12 },
    },
    back: {
      src: "/mockups/polo-back.jpg",
      body: { x: 12.8, y: 12.8, width: 74.4, height: 74.0 },
      zone: zoneAt("polo", 31.0, 25.0, 38.0),
      silhouette: POLO_SILHOUETTE,
      projection: { kind: "fabric", warp: 2.0, shadow: 0.85, sheen: 0.12 },
    },
  },
  cap: {
    front: {
      src: "/mockups/cap-front.jpg",
      body: { x: 20.0, y: 22.8, width: 60.0, height: 54.4 },
      zone: zoneAt("cap", 32.0, 35.5, 36.0),
      silhouette: CAP_FRONT_SILHOUETTE,
      projection: { kind: "fabric", warp: 1.6, shadow: 0.82, sheen: 0.12 },
    },
    back: {
      src: "/mockups/cap-back.jpg",
      body: { x: 19.6, y: 23.0, width: 60.8, height: 54.2 },
      zone: zoneAt("cap", 34.0, 35.0, 32.0),
      silhouette: CAP_BACK_SILHOUETTE,
      cutout: CAP_BACK_CUTOUT,
      projection: { kind: "fabric", warp: 1.6, shadow: 0.82, sheen: 0.12 },
    },
  },
  cushion: symmetricMockup(
    "cushion",
    { x: 14.8, y: 17.5, width: 70.0, height: 65.7 },
    zoneAt("cushion", 23.0, 24.5, 54.0),
    CUSHION_SILHOUETTE,
    { kind: "fabric", warp: 1.8, shadow: 0.85, sheen: 0.12 },
  ),
  apron: {
    front: {
      src: "/mockups/apron-front.jpg",
      body: { x: 21.2, y: 5.5, width: 58.0, height: 88.7 },
      zone: zoneAt("apron", 32.5, 42.0, 35.0),
      silhouette: APRON_SILHOUETTE,
      cutout: APRON_CUTOUT,
      projection: { kind: "fabric", warp: 1.8, shadow: 0.85, sheen: 0.1 },
    },
    back: {
      src: "/mockups/apron-back.jpg",
      body: { x: 21.2, y: 5.5, width: 58.0, height: 88.7 },
      zone: zoneAt("apron", 32.5, 42.0, 35.0),
      silhouette: mirrorPoly(APRON_SILHOUETTE),
      cutout: mirrorPoly(APRON_CUTOUT),
      projection: { kind: "fabric", warp: 1.8, shadow: 0.85, sheen: 0.1 },
    },
  },
  mousepad: symmetricMockup(
    "mousepad",
    { x: 14.6, y: 20.0, width: 70.9, height: 60.0 },
    zoneAt("mousepad", 17.5, 23.5, 65.0),
    roundedRectPoly(14.6, 20.0, 70.9, 60.0, 3.5),
    { kind: "fabric", warp: 0.4, shadow: 0.9, sheen: 0.12 },
  ),
  drawstring: symmetricMockup(
    "drawstring",
    { x: 23.5, y: 20.2, width: 53.0, height: 62.3 },
    zoneAt("drawstring", 30.0, 29.0, 40.0),
    DRAWSTRING_SILHOUETTE,
    { kind: "fabric", warp: 2.0, shadow: 0.85, sheen: 0.1 },
  ),
  backpack: {
    front: {
      src: "/mockups/backpack-front.jpg",
      body: { x: 25.5, y: 21.0, width: 49.0, height: 68.6 },
      zone: zoneAt("backpack", 33.5, 30.0, 33.0),
      silhouette: BACKPACK_SILHOUETTE,
      projection: { kind: "fabric", warp: 1.4, shadow: 0.85, sheen: 0.14 },
    },
    back: {
      src: "/mockups/backpack-back.jpg",
      body: { x: 25.5, y: 21.0, width: 49.0, height: 68.6 },
      zone: zoneAt("backpack", 36.0, 32.0, 28.0),
      silhouette: BACKPACK_SILHOUETTE,
      projection: { kind: "fabric", warp: 1.4, shadow: 0.85, sheen: 0.14 },
    },
  },
  phonecase: {
    front: {
      src: "/mockups/phonecase-front.jpg",
      body: { x: 32.2, y: 14.6, width: 35.6, height: 71.4 },
      zone: zoneAt("phonecase", 35.0, 20.0, 30.0),
      silhouette: PHONECASE_SILHOUETTE,
      cutout: PHONECASE_CUTOUT,
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.2 },
    },
    back: {
      src: "/mockups/phonecase-back.jpg",
      body: { x: 32.2, y: 14.6, width: 35.6, height: 71.4 },
      zone: zoneAt("phonecase", 35.0, 20.0, 30.0),
      silhouette: mirrorPoly(PHONECASE_SILHOUETTE),
      cutout: mirrorPoly(PHONECASE_CUTOUT),
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.2 },
    },
  },
  babybody: {
    front: {
      src: "/mockups/babybody-front.jpg",
      body: { x: 16.0, y: 13.5, width: 68.0, height: 75.7 },
      zone: zoneAt("babybody", 33.0, 28.0, 34.0),
      silhouette: BABYBODY_SILHOUETTE,
      projection: { kind: "fabric", warp: 1.8, shadow: 0.85, sheen: 0.12 },
    },
    back: {
      src: "/mockups/babybody-back.jpg",
      body: { x: 16.0, y: 13.5, width: 68.0, height: 75.7 },
      zone: zoneAt("babybody", 33.0, 25.0, 34.0),
      silhouette: BABYBODY_SILHOUETTE,
      projection: { kind: "fabric", warp: 1.8, shadow: 0.85, sheen: 0.12 },
    },
  },
  notebook: {
    front: {
      src: "/mockups/notebook-front.jpg",
      body: { x: 24.8, y: 13.5, width: 50.4, height: 72.5 },
      zone: zoneAt("notebook", 28.0, 19.5, 38.0),
      silhouette: roundedRectPoly(24.8, 13.5, 50.4, 72.5, 2.0),
      projection: { kind: "fabric", warp: 0.3, shadow: 0.9, sheen: 0.15 },
    },
    back: {
      src: "/mockups/notebook-back.jpg",
      body: { x: 24.8, y: 13.5, width: 50.4, height: 72.5 },
      zone: zoneAt("notebook", 34.0, 19.5, 38.0),
      silhouette: roundedRectPoly(24.8, 13.5, 50.4, 72.5, 2.0),
      projection: { kind: "fabric", warp: 0.3, shadow: 0.9, sheen: 0.15 },
    },
  },
  keychain: {
    front: {
      src: "/mockups/keychain-front.jpg",
      body: { x: 33.8, y: 36.2, width: 50.4, height: 27.4 },
      zone: zoneAt("keychain", 40.0, 38.2, 38.0),
      silhouette: KEYCHAIN_FRONT_SILHOUETTE,
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.18 },
    },
    back: {
      src: "/mockups/keychain-back.jpg",
      body: { x: 15.8, y: 36.2, width: 50.4, height: 27.4 },
      zone: zoneAt("keychain", 22.0, 38.2, 38.0),
      silhouette: mirrorPoly(KEYCHAIN_FRONT_SILHOUETTE),
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.18 },
    },
  },
  candle: symmetricMockup(
    "candle",
    { x: 27.8, y: 21.2, width: 45.8, height: 65.6 },
    zoneAt("candle", 32.0, 38.0, 37.5),
    CANDLE_SILHOUETTE,
    { kind: "cylinder", arc: 1.15, sag: 0.025, sheen: 0.22 },
  ),
  frame: symmetricMockup(
    "frame",
    { x: 25.5, y: 16.5, width: 49.0, height: 67.3 },
    zoneAt("frame", 28.0, 20.5, 44.0),
    roundedRectPoly(25.5, 16.5, 49.0, 67.3, 0.8),
    { kind: "fabric", warp: 0.2, shadow: 0.92, sheen: 0.16 },
  ),
  wallet: symmetricMockup(
    "wallet",
    { x: 20.0, y: 26.6, width: 59.8, height: 48.0 },
    zoneAt("wallet", 24.0, 30.8, 52.0),
    roundedRectPoly(20.0, 26.6, 59.8, 48.0, 2.5),
    { kind: "fabric", warp: 0.5, shadow: 0.88, sheen: 0.16 },
  ),
  usb: {
    front: {
      src: "/mockups/usb-front.jpg",
      body: { x: 50.2, y: 39.6, width: 34.3, height: 21.2 },
      zone: zoneAt("usb", 51.8, 44.4, 31.0),
      silhouette: USB_FRONT_SILHOUETTE,
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.18 },
    },
    back: {
      src: "/mockups/usb-back.jpg",
      body: { x: 15.5, y: 39.6, width: 34.3, height: 21.2 },
      zone: zoneAt("usb", 17.2, 44.4, 31.0),
      silhouette: mirrorPoly(USB_FRONT_SILHOUETTE),
      projection: { kind: "fabric", warp: 0.2, shadow: 0.9, sheen: 0.18 },
    },
  },
};

/** Unités du cadre par millimètre de zone imprimable. */
export const mockupScale = (template: Template, side: Side) => MOCKUPS[template][side].zone.width / PRINT_ZONES[template].width;

/**
 * Projection d'une bande verticale `index` sur `count` autour d'un cylindre couvrant `arc` radians.
 * Rend les fractions `[0, 1]` de source (`sx`, `sw`) et de destination (`dx`, `dw`), plus le galbe vertical `dy`.
 */
export function cylinderSlice(index: number, count: number, arc: number, sag: number) {
  const u0 = index / count;
  const u1 = (index + 1) / count;
  const halfSin = Math.sin(arc / 2) || 1;
  const mapX = (u: number) => 0.5 + (0.5 * Math.sin((u - 0.5) * arc)) / halfSin;
  const dx = mapX(u0);
  const x1 = mapX(u1);
  const thetaMid = ((u0 + u1) / 2 - 0.5) * arc;
  const edgeCos = Math.cos(arc / 2);
  const denom = 1 - edgeCos || 1;
  const dy = sag * ((Math.cos(thetaMid) - edgeCos) / denom);
  return { sx: u0, sw: 1 / count, dx, dw: x1 - dx, dy };
}

/**
 * Lisse la carte de luminance d'un rectangle `width × height` pour ignorer le grain JPEG
 * avant de déformer un dessin le long des plis du tissu.
 */
export function smoothLuminance(bg: Uint8ClampedArray, width: number, height: number, radius = 3): Float32Array {
  const n = width * height;
  const raw = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const o = i * 4;
    raw[i] = (0.299 * bg[o] + 0.587 * bg[o + 1] + 0.114 * bg[o + 2]) / 255;
  }
  const tmp = new Float32Array(n);
  const out = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width - 1, x + radius);
      for (let k = x0; k <= x1; k++) {
        sum += raw[row + k];
        count++;
      }
      tmp[row + x] = sum / count;
    }
  }
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height - 1, y + radius);
    for (let x = 0; x < width; x++) {
      let sum = 0;
      let count = 0;
      for (let k = y0; k <= y1; k++) {
        sum += tmp[k * width + x];
        count++;
      }
      out[y * width + x] = sum / count;
    }
  }
  return out;
}

/**
 * Déplace légèrement les pixels du calque `src` selon le gradient de la luminance lissée `luminance`
 * (interpolation bilinéaire) pour que le dessin suive les plis du tissu.
 */
export function displaceFabric(src: Uint8ClampedArray, dst: Uint8ClampedArray, luminance: Float32Array, width: number, height: number, warp: number) {
  if (warp <= 0) {
    dst.set(src);
    return;
  }
  const step = 2;
  const scale = warp * 18;
  for (let y = 0; y < height; y++) {
    const ym = Math.max(0, y - step);
    const yp = Math.min(height - 1, y + step);
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const xm = Math.max(0, x - step);
      const xp = Math.min(width - 1, x + step);
      const gx = luminance[row + xp] - luminance[row + xm];
      const gy = luminance[yp * width + x] - luminance[ym * width + x];
      const sx = Math.min(width - 1, Math.max(0, x - gx * scale));
      const sy = Math.min(height - 1, Math.max(0, y - gy * scale));

      const x0 = Math.floor(sx);
      const y0 = Math.floor(sy);
      const x1 = Math.min(width - 1, x0 + 1);
      const y1 = Math.min(height - 1, y0 + 1);
      const fx = sx - x0;
      const fy = sy - y0;

      const i00 = (y0 * width + x0) * 4;
      const i10 = (y0 * width + x1) * 4;
      const i01 = (y1 * width + x0) * 4;
      const i11 = (y1 * width + x1) * 4;
      const out = (row + x) * 4;

      const w00 = (1 - fx) * (1 - fy);
      const w10 = fx * (1 - fy);
      const w01 = (1 - fx) * fy;
      const w11 = fx * fy;

      dst[out] = Math.round(src[i00] * w00 + src[i10] * w10 + src[i01] * w01 + src[i11] * w11);
      dst[out + 1] = Math.round(src[i00 + 1] * w00 + src[i10 + 1] * w10 + src[i01 + 1] * w01 + src[i11 + 1] * w11);
      dst[out + 2] = Math.round(src[i00 + 2] * w00 + src[i10 + 2] * w10 + src[i01 + 2] * w01 + src[i11 + 2] * w11);
      dst[out + 3] = Math.round(src[i00 + 3] * w00 + src[i10 + 3] * w10 + src[i01 + 3] * w01 + src[i11 + 3] * w11);
    }
  }
}

/**
 * Convertit un point `(px, py)` exprimé dans le cadre `0..100` en pourcentages `{ x, y }` bornés `[0, 100]`
 * à l'intérieur de la zone imprimable `zone` (éventuellement pivotée de `angle` degrés autour de son centre).
 */
export function pointerToZone(px: number, py: number, zone: Box, angle = 0): { x: number; y: number } {
  const cx = zone.x + zone.width / 2;
  const cy = zone.y + zone.height / 2;
  let dx = px - cx;
  let dy = py - cy;
  if (angle) {
    const rad = (-angle * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    [dx, dy] = [dx * cos - dy * sin, dx * sin + dy * cos];
  }
  const clamp = (v: number) => Math.min(100, Math.max(0, Math.round(v)));
  return {
    x: clamp(((dx + zone.width / 2) / zone.width) * 100),
    y: clamp(((dy + zone.height / 2) / zone.height) * 100),
  };
}

export type LayerHit = { kind: "text" | "image"; id: string };

function unrotate(pt: { x: number; y: number }, cx: number, cy: number, rotation: number) {
  if (!rotation) return pt;
  const rad = (-rotation * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = pt.x - cx;
  const dy = pt.y - cy;
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

/**
 * Choisit quel calque (texte ou image, avec son `id`) saisit le pointeur dans la zone (coordonnées en millimètres).
 * Priorité au texte du dessus s'il est touché, puis à l'image du dessus si sa boîte est touchée,
 * puis au calque le plus proche du pointeur.
 */
export function pickLayer(pointInZoneMm: { x: number; y: number }, layout: Layout): LayerHit | null {
  if (layout.texts.length === 0 && layout.images.length === 0) return null;

  // Textes peints du bas vers le haut : on teste du dernier (dessus) au premier
  for (let i = layout.texts.length - 1; i >= 0; i--) {
    const t = layout.texts[i];
    const cx = t.bounds.x + t.bounds.width / 2;
    const cy = t.bounds.y + t.bounds.height / 2;
    const p = unrotate(pointInZoneMm, cx, cy, t.rotation);
    const halfH = t.lineHeight / 2;
    const hit = t.lines.some((line) => Math.abs(p.x - line.x) <= Math.max(line.width / 2, 6) && Math.abs(p.y - line.y) <= Math.max(halfH, 6));
    if (hit) return { kind: "text", id: t.id };
  }

  // Images peintes du bas vers le haut : on teste du dernier (dessus) au premier
  for (let i = layout.images.length - 1; i >= 0; i--) {
    const img = layout.images[i];
    const cx = img.x + img.width / 2;
    const cy = img.y + img.height / 2;
    const p = unrotate(pointInZoneMm, cx, cy, img.rotation);
    if (p.x >= img.x && p.x <= img.x + img.width && p.y >= img.y && p.y <= img.y + img.height) {
      return { kind: "image", id: img.id };
    }
  }

  // Aucune boîte directement touchée : on prend l'élément le plus proche
  let best: LayerHit | null = null;
  let bestDist = Infinity;
  for (const t of layout.texts) {
    const cx = t.bounds.x + t.bounds.width / 2;
    const cy = t.bounds.y + t.bounds.height / 2;
    const d = Math.hypot(pointInZoneMm.x - cx, pointInZoneMm.y - cy);
    if (d <= bestDist) {
      bestDist = d;
      best = { kind: "text", id: t.id };
    }
  }
  for (const img of layout.images) {
    const cx = img.x + img.width / 2;
    const cy = img.y + img.height / 2;
    const d = Math.hypot(pointInZoneMm.x - cx, pointInZoneMm.y - cy);
    if (d < bestDist) {
      bestDist = d;
      best = { kind: "image", id: img.id };
    }
  }
  return best;
}
