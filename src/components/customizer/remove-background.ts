"use client";

import { opaqueBounds, removeSolidBackgroundPixels } from "@/lib/customizer/bg-remove";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { canvasBlob } from "./send-image";

/**
 * Suppression d'arrière-plan côté navigateur :
 * - `removeSolidBackground` : instantané (0 téléchargement), idéal pour logos, stickers et fonds unis.
 * - `removeAiBackground` : charge `@imgly/background-removal` uniquement au clic, détourage IA complet.
 * Les deux renvoient un PNG transparent recadré sous `MAX_UPLOAD_BYTES`, prêt à être envoyé par `sendBlob`.
 */

async function loadBitmap(source: string | Blob): Promise<ImageBitmap> {
  const blob = typeof source === "string" ? await (await fetch(source)).blob() : source;
  return createImageBitmap(blob);
}

async function trimAndEncodePng(source: HTMLCanvasElement): Promise<Blob> {
  const ctx = source.getContext("2d");
  if (!ctx) throw new Error("canevas 2D indisponible");
  const data = ctx.getImageData(0, 0, source.width, source.height).data;
  const b = opaqueBounds(data, source.width, source.height, 4);

  // Recadre au plus près du sujet et réduit si le PNG dépasse 4 Mo
  for (const maxSide of [1600, 1200, 900, 640]) {
    const scale = Math.min(1, maxSide / Math.max(b.width, b.height));
    const w = Math.max(1, Math.round(b.width * scale));
    const h = Math.max(1, Math.round(b.height * scale));
    const out = document.createElement("canvas");
    out.width = w;
    out.height = h;
    const oCtx = out.getContext("2d");
    if (!oCtx) throw new Error("canevas 2D indisponible");
    oCtx.drawImage(source, b.x, b.y, b.width, b.height, 0, 0, w, h);
    const blob = await canvasBlob(out, "image/png");
    if (blob.size <= MAX_UPLOAD_BYTES) return blob;
  }
  throw new Error("tooLarge");
}

/** Détourage instantané des fonds unis (tolérance 1..100). */
export async function removeSolidBackground(imageUrl: string, tolerance = 32): Promise<Blob> {
  const bitmap = await loadBitmap(imageUrl);
  try {
    const maxSide = 1600;
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.max(1, Math.round(bitmap.width * scale));
    const h = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canevas 2D indisponible");
    ctx.drawImage(bitmap, 0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h);
    const processed = removeSolidBackgroundPixels(img.data, w, h, tolerance);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(processed), w, h), 0, 0);
    return await trimAndEncodePng(canvas);
  } finally {
    bitmap.close();
  }
}

/** Détourage IA complet dans le navigateur via `@imgly/background-removal` (chargé à la demande). */
export async function removeAiBackground(imageUrl: string, onProgress?: (percent: number) => void): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");
  const resultBlob = await removeBackground(imageUrl, {
    output: { format: "image/png" },
    progress: (_key: string, current: number, total: number) => {
      if (total > 0 && onProgress) {
        onProgress(Math.min(99, Math.max(5, Math.round((current / total) * 100))));
      }
    },
  });
  const bitmap = await loadBitmap(resultBlob);
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canevas 2D indisponible");
    ctx.drawImage(bitmap, 0, 0);
    onProgress?.(100);
    return await trimAndEncodePng(canvas);
  } finally {
    bitmap.close();
  }
}
