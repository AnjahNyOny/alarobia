import type { Side, Template } from "../customization";
import { PRINT_ZONES, type Box, type Layout } from "./layout";

/**
 * Gabarits photo en 2D dans un cadre carré de 100 unités (`MOCKUP_FRAME`).
 * Chaque gabarit fournit la photo de face et de dos, la boîte englobante de l'objet (`body`),
 * la zone imprimable (`zone`) aux proportions exactes de `PRINT_ZONES`, et les paramètres de
 * projection dans la matière (courbure cylindrique pour la tasse, plis du coton pour les vêtements).
 * Fonctions pures sans dépendance au DOM.
 */
export const MOCKUP_FRAME = 100;

export type Projection =
  | { kind: "cylinder"; arc: number; sag: number; sheen: number }
  | { kind: "fabric"; angle?: number; warp: number; shadow: number; sheen: number };

export type MockupSpec = {
  src: string;
  body: Box;
  zone: Box;
  projection: Projection;
};

/** Zone placée par son coin et sa largeur ; la hauteur suit exactement les proportions de `PRINT_ZONES`. */
const zoneAt = (template: Template, x: number, y: number, width: number): Box => ({
  x,
  y,
  width,
  height: (width * PRINT_ZONES[template].height) / PRINT_ZONES[template].width,
});

export const MOCKUPS: Record<Template, Record<Side, MockupSpec>> = {
  mug: {
    front: {
      src: "/mockups/mug-front.jpg",
      body: { x: 31.5, y: 30.5, width: 51.5, height: 47 },
      zone: zoneAt("mug", 32.7, 39.5, 33.6),
      projection: { kind: "cylinder", arc: 1.25, sag: 0.032, sheen: 0.22 },
    },
    back: {
      src: "/mockups/mug-back.jpg",
      body: { x: 17, y: 30.5, width: 51.5, height: 47 },
      zone: zoneAt("mug", 33.6, 39.5, 33.6),
      projection: { kind: "cylinder", arc: 1.25, sag: 0.032, sheen: 0.22 },
    },
  },
  tshirt: {
    front: {
      src: "/mockups/tshirt-front.jpg",
      body: { x: 17, y: 18.8, width: 66, height: 61.7 },
      zone: zoneAt("tshirt", 33.2, 33, 33.6),
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.14 },
    },
    back: {
      src: "/mockups/tshirt-back.jpg",
      body: { x: 17, y: 18.8, width: 66, height: 61.7 },
      zone: zoneAt("tshirt", 33.2, 29, 33.6),
      projection: { kind: "fabric", warp: 2.2, shadow: 0.85, sheen: 0.14 },
    },
  },
  short: {
    front: {
      src: "/mockups/short-front.jpg",
      body: { x: 11, y: 14.7, width: 79, height: 70.7 },
      zone: zoneAt("short", 58.5, 47, 21),
      projection: { kind: "fabric", angle: -5, warp: 2.4, shadow: 0.85, sheen: 0.12 },
    },
    back: {
      src: "/mockups/short-back.jpg",
      body: { x: 11, y: 14.7, width: 79, height: 70.7 },
      zone: zoneAt("short", 21.5, 47, 21),
      projection: { kind: "fabric", angle: 5, warp: 2.4, shadow: 0.85, sheen: 0.12 },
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
  // Passe horizontale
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
  // Passe verticale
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

/**
 * Choisit quel calque (« text » ou « image ») saisit le pointeur dans la zone (coordonnées en millimètres).
 * Priorité au texte s'il est touché (il est peint au-dessus), puis à l'image si sa boîte est touchée,
 * puis à l'élément unique ou au plus proche des deux.
 */
export function pickLayer(pointInZoneMm: { x: number; y: number }, layout: Layout): "text" | "image" | null {
  const { text, image } = layout;
  if (!text && !image) return null;

  let textCenter: { x: number; y: number } | null = null;
  if (text && text.lines.length > 0) {
    const halfH = text.lineHeight / 2;
    const hitText = text.lines.some((line) => Math.abs(pointInZoneMm.x - line.x) <= Math.max(line.width / 2, 4) && Math.abs(pointInZoneMm.y - line.y) <= Math.max(halfH, 4));
    if (hitText) return "text";
    const first = text.lines[0];
    const last = text.lines[text.lines.length - 1];
    textCenter = { x: first.x, y: (first.y + last.y) / 2 };
  }

  if (image) {
    const hitImage = pointInZoneMm.x >= image.x && pointInZoneMm.x <= image.x + image.width && pointInZoneMm.y >= image.y && pointInZoneMm.y <= image.y + image.height;
    if (hitImage) return "image";
  }

  if (!image) return "text";
  if (!textCenter) return "image";

  const imgCenter = { x: image.x + image.width / 2, y: image.y + image.height / 2 };
  const distText = Math.hypot(pointInZoneMm.x - textCenter.x, pointInZoneMm.y - textCenter.y);
  const distImage = Math.hypot(pointInZoneMm.x - imgCenter.x, pointInZoneMm.y - imgCenter.y);
  return distText <= distImage ? "text" : "image";
}
