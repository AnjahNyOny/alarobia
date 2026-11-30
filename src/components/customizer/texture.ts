import { COLORS, resolveColor, sideHasContent, type Design, type FontKey, type Side, type Template } from "@/lib/customization";
import { layoutSide, PRINT_ZONES, printPixels, type Measure } from "@/lib/customizer/layout";
import { cylinderSlice, displaceFabric, MOCKUP_FRAME, MOCKUPS, smoothLuminance, type MockupSpec, type Point } from "@/lib/customizer/mockup";
import { paintLayout } from "@/lib/customizer/paint";
import { fontCss, isExoticFont, loadExoticFonts } from "./fonts";

/**
 * Le dessin du client, peint dans le navigateur. Deux sorties, un seul tracé (`paintLayout`) :
 * la zone imprimable seule sur fond transparent (fichier d'impression HD par face pour le vendeur),
 * et l'aperçu photo-réaliste teinté et projeté sur la photo studio du produit (`paintMockup`).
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
  if (isExoticFont(font)) loadExoticFonts();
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

/** Charge un ensemble de fichiers (`perso-…`) et renvoie la table `fichier -> HTMLImageElement`. */
export async function loadUserImages(files: readonly string[]): Promise<Map<string, HTMLImageElement>> {
  const unique = [...new Set(files)];
  const entries = await Promise.all(
    unique.map(async (file) => {
      try {
        const el = await loadImage(`/uploads/${file}`);
        return [file, el] as const;
      } catch {
        return null;
      }
    }),
  );
  const map = new Map<string, HTMLImageElement>();
  for (const entry of entries) if (entry) map.set(entry[0], entry[1]);
  return map;
}

export function imageRatiosOf(loaded: ReadonlyMap<string, HTMLImageElement>): Map<string, number> {
  const ratios = new Map<string, number>();
  for (const [file, img] of loaded) {
    if (img.naturalWidth > 0 && img.naturalHeight > 0) ratios.set(file, img.naturalWidth / img.naturalHeight);
  }
  return ratios;
}

export const layoutFor = (template: Template, design: Design, loadedImages: ReadonlyMap<string, HTMLImageElement>, side?: Side) =>
  layoutSide(template, design[side ?? design.side], measure, imageRatiosOf(loadedImages));

function context(canvas: HTMLCanvasElement, width: number, height: number) {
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
let maskCanvas: HTMLCanvasElement | null = null;

function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly Point[], unit: number) {
  if (pts.length < 3) return;
  ctx.moveTo(pts[0][0] * unit, pts[0][1] * unit);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] * unit, pts[i][1] * unit);
  ctx.closePath();
}

/** Dessine le masque alpha anti-aliasé de la silhouette de l'objet dans `maskCanvas`. */
function buildSilhouetteMask(spec: MockupSpec, size: number) {
  const unit = size / MOCKUP_FRAME;
  maskCanvas ??= document.createElement("canvas");
  const mCtx = context(maskCanvas, size, size);
  mCtx.fillStyle = "#000";
  mCtx.beginPath();
  tracePoly(mCtx, spec.silhouette, unit);
  if (spec.cutout) tracePoly(mCtx, spec.cutout, unit);
  mCtx.fill("evenodd");
  return mCtx.getImageData(0, 0, size, size).data;
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = resolveColor(hex);
  return [parseInt(clean.slice(1, 3), 16), parseInt(clean.slice(3, 5), 16), parseInt(clean.slice(5, 7), 16)];
}

/**
 * La zone imprimable d'une face seule, sur fond transparent : le fichier d'impression (1600 px de grand côté).
 */
export function paintZone(
  canvas: HTMLCanvasElement,
  template: Template,
  design: Design,
  loadedImages: ReadonlyMap<string, HTMLImageElement>,
  options?: { side?: Side; longSide?: number },
) {
  const full = printPixels(template);
  const ratio = options?.longSide ? options.longSide / Math.max(full.width, full.height) : 1;
  const width = Math.round(full.width * ratio);
  const height = Math.round(full.height * ratio);
  const ctx = context(canvas, width, height);
  const targetSide = options?.side ?? design.side;
  paintLayout(ctx, layoutFor(template, design, loadedImages, targetSide), {
    scale: width / PRINT_ZONES[template].width,
    images: loadedImages,
    fontCss,
  });
}

const STONE = "#f3f2ee";
const GUIDE_STROKE = "rgba(31, 37, 71, 0.34)";
const BASE_WHITE = COLORS.blanc.toLowerCase();

/**
 * Projette le dessin du client sur la photo studio du produit (`mockupPhoto`) sur un carré de `size` pixels.
 * - Teinte photoréaliste de l'objet dans sa silhouette (plis, ombres et reflets préservés) si une couleur est choisie.
 * - Découpage propre du motif sur la silhouette pour ne jamais déborder sur le fond studio (notamment sur le short).
 * - Tasse (`cylinder`) : courbure horizontale par tranches + léger galbe vertical + reflet d'émail et ombre du bord.
 * - T-shirt / Short (`fabric`) : rotation éventuelle + déformation selon les plis lissés + intégration des ombres du coton.
 */
export function paintMockup(
  canvas: HTMLCanvasElement,
  template: Template,
  design: Design,
  mockupPhoto: HTMLImageElement | null,
  loadedImages: ReadonlyMap<string, HTMLImageElement>,
  size: number,
  options?: { background?: string; guide?: boolean; side?: Side },
) {
  const ctx = context(canvas, size, size);
  ctx.fillStyle = options?.background ?? STONE;
  ctx.fillRect(0, 0, size, size);
  if (mockupPhoto) ctx.drawImage(mockupPhoto, 0, 0, size, size);

  const side = options?.side ?? design.side;
  const spec = MOCKUPS[template][side];
  const unit = size / MOCKUP_FRAME;
  const zx = spec.zone.x * unit;
  const zy = spec.zone.y * unit;
  const zw = spec.zone.width * unit;
  const zh = spec.zone.height * unit;

  const targetHex = resolveColor(design.color).toLowerCase();
  const needsTint = Boolean(mockupPhoto) && targetHex !== BASE_WHITE && targetHex !== "#ffffff";
  const hasArt = sideHasContent(design[side]);

  // Masque de silhouette (construit une fois si on teinte l'objet ou s'il y a un motif à découper)
  const maskData = needsTint || (hasArt && mockupPhoto) ? buildSilhouetteMask(spec, size) : null;

  // 0. Teinte photoréaliste de l'objet dans la silhouette
  if (needsTint && maskData) {
    const [tr, tg, tb] = parseHexRgb(targetHex);
    const imgData = ctx.getImageData(0, 0, size, size);
    const px = imgData.data;
    const isCeramic = spec.projection.kind === "cylinder";
    const refLum = isCeramic ? 0.91 : 0.93;
    const total = size * size;
    for (let i = 0; i < total; i++) {
      const o = i * 4;
      const ma = maskData[o + 3];
      if (ma === 0) continue;
      const alpha = ma / 255;
      const lum = (0.299 * px[o] + 0.587 * px[o + 1] + 0.114 * px[o + 2]) / 255;
      // Préserve les plis et les ombres du tissu / galbe de la céramique
      const shade = Math.min(1.06, lum / refLum);
      const specLift = lum > refLum ? (lum - refLum) * (isCeramic ? 120 : 45) : 0;
      const nr = Math.min(255, Math.max(0, tr * shade + specLift));
      const ng = Math.min(255, Math.max(0, tg * shade + specLift));
      const nb = Math.min(255, Math.max(0, tb * shade + specLift));
      px[o] = Math.round(px[o] * (1 - alpha) + nr * alpha);
      px[o + 1] = Math.round(px[o + 1] * (1 - alpha) + ng * alpha);
      px[o + 2] = Math.round(px[o + 2] * (1 - alpha) + nb * alpha);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  if (hasArt) {
    // 1. Peindre le dessin de la face à plat à haute résolution (×2 pour garder des lettres nettes après courbure/rotation).
    const srcW = Math.max(1, Math.round(zw * 2));
    const srcH = Math.max(1, Math.round(zh * 2));
    zoneCanvas ??= document.createElement("canvas");
    const zCtx = context(zoneCanvas, srcW, srcH);
    paintLayout(zCtx, layoutFor(template, design, loadedImages, side), {
      scale: srcW / PRINT_ZONES[template].width,
      images: loadedImages,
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

    // 3. Intégrer dans la matière sur la boîte englobante de la zone, en découpant proprement sur la silhouette.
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
      // Sur un vêtement foncé, on atténue l'assombrissement pour garder les couleurs de l'encre bien vives.
      const baseShadow = proj.kind === "fabric" ? proj.shadow : 0.78;
      const [tr, tg, tb] = parseHexRgb(targetHex);
      const tintLum = (0.299 * tr + 0.587 * tg + 0.114 * tb) / 255;
      const shadowStrength = needsTint ? baseShadow * Math.max(0.28, tintLum) : baseShadow;
      const sheenStrength = proj.sheen;
      const lumRef = Math.max(0.25, tintLum * 0.93);

      for (let py = 0; py < bh; py++) {
        const globalY = by + py;
        const rowOff = py * bw;
        for (let px = 0; px < bw; px++) {
          const i = rowOff + px;
          const o = i * 4;
          const aa = art[o + 3];
          if (aa === 0) continue;
          const maskAlpha = maskData ? maskData[((globalY * size + (bx + px)) * 4) + 3] / 255 : 1;
          if (maskAlpha === 0) continue;
          const a = (aa / 255) * maskAlpha;
          const lum = luminance[i];
          const shade = 1 - shadowStrength * Math.max(0, 1 - Math.min(1, lum / lumRef));
          const sheen = lum > 0.92 ? (lum - 0.92) * sheenStrength * 255 : 0;
          const sr = Math.min(255, art[o] * shade + sheen);
          const sg = Math.min(255, art[o + 1] * shade + sheen);
          const sb = Math.min(255, art[o + 2] * shade + sheen);
          bg[o] = Math.round(bg[o] * (1 - a) + sr * a);
          bg[o + 1] = Math.round(bg[o + 1] * (1 - a) + sg * a);
          bg[o + 2] = Math.round(bg[o + 2] * (1 - a) + sb * a);
        }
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
