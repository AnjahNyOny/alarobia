import type { FontKey } from "../customization";
import type { Layout } from "./layout";

/**
 * Peint une mise en place (`layoutDesign` / `layoutSide`) sur un canevas. C'est le seul endroit où
 * textes et images sont tracés : aperçu photo-réaliste et fichiers d'impression passent tous par ici,
 * à des échelles différentes. Aucune dépendance au navigateur hors du contexte reçu : testé sans canevas.
 */
export type PaintOptions = {
  /** Pixels par millimètre. */
  scale: number;
  /** Coin haut-gauche de la zone imprimable dans le canevas, en pixels. */
  x?: number;
  y?: number;
  /** Table `fichier -> image chargée`, ou une image unique (rétrocompatibilité). */
  images?: ReadonlyMap<string, CanvasImageSource> | Record<string, CanvasImageSource> | null;
  image?: CanvasImageSource | null;
  /** Police CSS d'un canevas pour une police du dessin et un corps en pixels (`components/customizer/fonts.ts`). */
  fontCss: (font: FontKey, px: number) => string;
};

export function paintLayout(ctx: CanvasRenderingContext2D, layout: Layout, { scale, x = 0, y = 0, images, image, fontCss }: PaintOptions) {
  const resolveImage = (file: string): CanvasImageSource | null => {
    if (images instanceof Map) return images.get(file) ?? null;
    if (images && typeof images === "object" && file in images) return (images as Record<string, CanvasImageSource>)[file] ?? null;
    return image ?? null;
  };

  // 1. Calques d'images (dans leur ordre d'empilement)
  for (const box of layout.images) {
    const source = resolveImage(box.file);
    if (!source) continue;
    const dx = x + box.x * scale;
    const dy = y + box.y * scale;
    const dw = box.width * scale;
    const dh = box.height * scale;
    if (box.rotation) {
      ctx.save();
      ctx.translate(dx + dw / 2, dy + dh / 2);
      ctx.rotate((box.rotation * Math.PI) / 180);
      ctx.drawImage(source, -dw / 2, -dh / 2, dw, dh);
      ctx.restore();
    } else {
      ctx.drawImage(source, dx, dy, dw, dh);
    }
  }

  // 2. Calques de textes (peints au-dessus des images)
  for (const block of layout.texts) {
    ctx.save();
    ctx.font = fontCss(block.font, block.size * scale);
    ctx.fillStyle = block.color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (block.rotation) {
      const cx = x + (block.bounds.x + block.bounds.width / 2) * scale;
      const cy = y + (block.bounds.y + block.bounds.height / 2) * scale;
      ctx.translate(cx, cy);
      ctx.rotate((block.rotation * Math.PI) / 180);
      ctx.translate(-cx, -cy);
    }
    if (block.strokeColor && block.strokeWidthMm > 0) {
      ctx.strokeStyle = block.strokeColor;
      ctx.lineWidth = block.strokeWidthMm * scale;
      ctx.lineJoin = "round";
      ctx.miterLimit = 2;
      for (const line of block.lines) ctx.strokeText(line.text, x + line.x * scale, y + line.y * scale);
    }
    for (const line of block.lines) ctx.fillText(line.text, x + line.x * scale, y + line.y * scale);
    ctx.restore();
  }
}
