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
