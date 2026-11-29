import { isPrinted, type Design, type FontKey, type Template } from "@/lib/customization";
import { layoutDesign, PRINT_ZONES, printPixels, type Measure } from "@/lib/customizer/layout";
import { cylinderSlice, displaceFabric, MOCKUP_FRAME, MOCKUPS, smoothLuminance } from "@/lib/customizer/mockup";
import { paintLayout } from "@/lib/customizer/paint";
import { fontCss } from "./fonts";

/**
 * Le dessin du client, peint dans le navigateur. Deux sorties, un seul tracé (`paintLayout`) :
 * la zone imprimable seule sur fond transparent (fichier d'impression HD pour le vendeur),
 * et l'aperçu photo-réaliste projeté directement sur la photo studio du produit (`paintMockup`).
 */

let scratch: CanvasRenderingContext2D | null = null;

/** Largeur réelle d'un texte, mesurée par le navigateur dans la police du dessin. */
export const measure: Measure = (text, font, size) => {
  scratch ??= document.createElement("canvas").getContext("2d");
  if (!scratch) return text.length * size * 0.6;
  // Mesuré à 100 px puis ramené au corps demandé : pas d'arrondi sur les petits corps.
  scratch.font = fontCss(font, 100);
  return (scratch.measureText(text).width * size) / 100;
};

/** Attend que la police soit prête à être peinte. Un canevas, contrairement au HTML, ne se repeint pas tout seul quand elle arrive. */
export async function ensureFont(font: FontKey, text: string) {
  try {
    await document.fonts.load(fontCss(font, 48), text || "Aa");
  } catch {
    // Police indisponible : le navigateur peint avec sa police de repli.
  }
}

const images = new Map<string, Promise<HTMLImageElement>>();

/** Image (photo studio ou image envoyée par le client), chargée une fois. */
export function loadImage(url: string) {
  let pending = images.get(url);
  if (!pending) {
    pending = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        images.delete(url);
        reject(new Error(`image illisible : ${url}`));
      };
      img.src = url;
    });
    images.set(url, pending);
  }
  return pending;
}

export const layoutFor = (template: Template, design: Design, image: HTMLImageElement | null) =>
  layoutDesign(template, design, measure, image ? image.naturalWidth / image.naturalHeight : null);

function context(canvas: HTMLCanvasElement, width: number, height: number) {
  // Redimensionner un canevas l'efface ; ne le faire que si la taille change évite un clignotement.
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canevas 2D indisponible");
  ctx.clearRect(0, 0, width, height);
  return ctx;
}

let zoneCanvas: HTMLCanvasElement | null = null;
let artCanvas: HTMLCanvasElement | null = null;

/**
 * La zone imprimable seule, sur fond transparent : le fichier d'impression (1600 px de grand côté).
 */
export function paintZone(canvas: HTMLCanvasElement, template: Template, design: Design, image: HTMLImageElement | null, longSide?: number) {
  const full = printPixels(template);
  const ratio = longSide ? longSide / Math.max(full.width, full.height) : 1;
  const width = Math.round(full.width * ratio);
  const height = Math.round(full.height * ratio);
  const ctx = context(canvas, width, height);
  paintLayout(ctx, layoutFor(template, design, image), {
    scale: width / PRINT_ZONES[template].width,
    image,
    fontCss,
  });
}

const STONE = "#f3f2ee";
const GUIDE_STROKE = "rgba(31, 37, 71, 0.36)";

/**
 * Projette le dessin du client sur la photo studio du produit (`mockupPhoto`) sur un carré de `size` pixels.
 * - Tasse (`cylinder`) : courbure horizontale par tranches + léger galbe vertical + reflet d'émail et ombre du bord.
 * - T-shirt / Short (`fabric`) : rotation éventuelle + déformation selon les plis lissés + intégration des ombres du coton.
 */
export function paintMockup(
  canvas: HTMLCanvasElement,
  template: Template,
  design: Design,
  mockupPhoto: HTMLImageElement | null,
  userImage: HTMLImageElement | null,
  size: number,
  options?: { background?: string; guide?: boolean },
) {
  const ctx = context(canvas, size, size);
  ctx.fillStyle = options?.background ?? STONE;
  ctx.fillRect(0, 0, size, size);
  if (mockupPhoto) ctx.drawImage(mockupPhoto, 0, 0, size, size);

  const spec = MOCKUPS[template][design.side];
  const unit = size / MOCKUP_FRAME;
  const zx = spec.zone.x * unit;
  const zy = spec.zone.y * unit;
  const zw = spec.zone.width * unit;
  const zh = spec.zone.height * unit;

  if (isPrinted(design)) {
    // 1. Peindre le dessin à plat à haute résolution (×2 pour garder des lettres nettes après courbure/rotation).
    const srcW = Math.max(1, Math.round(zw * 2));
    const srcH = Math.max(1, Math.round(zh * 2));
    zoneCanvas ??= document.createElement("canvas");
    const zCtx = context(zoneCanvas, srcW, srcH);
    paintLayout(zCtx, layoutFor(template, design, userImage), {
      scale: srcW / PRINT_ZONES[template].width,
      image: userImage,
      fontCss,
    });

    // 2. Projeter le dessin dans un calque `artCanvas` aux coordonnées de l'image finale.
    artCanvas ??= document.createElement("canvas");
    const aCtx = context(artCanvas, size, size);
    const proj = spec.projection;
    if (proj.kind === "cylinder") {
      const slices = 48;
      const sagPx = proj.sag * size;
      for (let i = 0; i < slices; i++) {
        const s = cylinderSlice(i, slices, proj.arc, sagPx);
        aCtx.drawImage(zoneCanvas, s.sx * srcW, 0, s.sw * srcW, srcH, zx + s.dx * zw, zy + s.dy, s.dw * zw + 0.6, zh);
      }
    } else {
      aCtx.save();
      const cx = zx + zw / 2;
      const cy = zy + zh / 2;
      aCtx.translate(cx, cy);
      if (proj.angle) aCtx.rotate((proj.angle * Math.PI) / 180);
      aCtx.drawImage(zoneCanvas, -zw / 2, -zh / 2, zw, zh);
      aCtx.restore();
    }

    // 3. Intégrer dans la matière sur la boîte englobante de la zone (marge de sécurité pour rotation/galbe).
    const pad = Math.ceil(size * 0.04);
    const bx = Math.max(0, Math.floor(zx) - pad);
    const by = Math.max(0, Math.floor(zy) - pad);
    const bw = Math.min(size - bx, Math.ceil(zw) + pad * 2);
    const bh = Math.min(size - by, Math.ceil(zh) + pad * 2);

    if (bw > 0 && bh > 0 && mockupPhoto) {
      const bgImg = ctx.getImageData(bx, by, bw, bh);
      const artImg = aCtx.getImageData(bx, by, bw, bh);
      const bg = bgImg.data;
      const rawArt = artImg.data;
      const luminance = smoothLuminance(bg, bw, bh, proj.kind === "fabric" ? 3 : 4);
      let art = rawArt;
      if (proj.kind === "fabric" && proj.warp > 0) {
        art = new Uint8ClampedArray(rawArt.length);
        displaceFabric(rawArt, art, luminance, bw, bh, proj.warp);
      }
      const shadowStrength = proj.kind === "fabric" ? proj.shadow : 0.78;
      const sheenStrength = proj.sheen;
      const n = bw * bh;
      for (let i = 0; i < n; i++) {
        const o = i * 4;
        const aa = art[o + 3];
        if (aa === 0) continue;
        const a = aa / 255;
        const lum = luminance[i];
        const shade = 1 - shadowStrength * Math.max(0, 1 - Math.min(1, lum / 0.93));
        const sheen = lum > 0.92 ? (lum - 0.92) * sheenStrength * 255 : 0;
        const sr = Math.min(255, art[o] * shade + sheen);
        const sg = Math.min(255, art[o + 1] * shade + sheen);
        const sb = Math.min(255, art[o + 2] * shade + sheen);
        bg[o] = Math.round(bg[o] * (1 - a) + sr * a);
        bg[o + 1] = Math.round(bg[o + 1] * (1 - a) + sg * a);
        bg[o + 2] = Math.round(bg[o + 2] * (1 - a) + sb * a);
      }
      ctx.putImageData(bgImg, bx, by);
    } else {
      ctx.drawImage(artCanvas, 0, 0);
    }
  }

  if (options?.guide) {
    ctx.save();
    const angle = spec.projection.kind === "fabric" ? spec.projection.angle ?? 0 : 0;
    ctx.translate(zx + zw / 2, zy + zh / 2);
    if (angle) ctx.rotate((angle * Math.PI) / 180);
    ctx.strokeStyle = GUIDE_STROKE;
    ctx.lineWidth = Math.max(1.5, size * 0.0025);
    ctx.setLineDash([size * 0.012, size * 0.008]);
    ctx.strokeRect(-zw / 2, -zh / 2, zw, zh);
    ctx.restore();
  }
}
