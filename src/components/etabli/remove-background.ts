"use client";

import { fondUni, opaqueBounds, removeSolidBackgroundPixels } from "@/lib/etabli/detourage";
import { MAX_UPLOAD_BYTES } from "@/lib/upload";
import { canvasBlob } from "./send-image";

/**
 * Suppression d'arrière-plan côté navigateur (`removeBackground`). Un fond uni s'efface sur place, sans rien télécharger ;
 * pour les autres photos, `@imgly/background-removal` et son modèle ne sont chargés qu'à ce moment-là.
 * Renvoie un PNG transparent recadré sous `MAX_UPLOAD_BYTES`, prêt à être envoyé par `sendBlob`.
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

/** Retire le fond d'une photo. Rejette si elle ne s'ouvre pas ou si le modèle est injoignable. */
export async function removeBackground(imageUrl: string): Promise<Blob> {
  return (await removeSolidBackground(imageUrl)) ?? removeAiBackground(imageUrl);
}

/** Détourage instantané d'un fond uni ; null si le fond ne l'est pas. */
async function removeSolidBackground(imageUrl: string): Promise<Blob | null> {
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
    if (!fondUni(img.data, w, h)) return null;
    const processed = removeSolidBackgroundPixels(img.data, w, h);
    ctx.putImageData(new ImageData(new Uint8ClampedArray(processed), w, h), 0, 0);
    return await trimAndEncodePng(canvas);
  } finally {
    bitmap.close();
  }
}

/** Détourage automatique, sur l'appareil du client. */
async function removeAiBackground(imageUrl: string): Promise<Blob> {
  const { removeBackground: detourer } = await import("@imgly/background-removal");
  const bitmap = await loadBitmap(await detourer(imageUrl, { output: { format: "image/png" } }));
  try {
    const canvas = document.createElement("canvas");
    canvas.width = bitmap.width;
    canvas.height = bitmap.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canevas 2D indisponible");
    ctx.drawImage(bitmap, 0, 0);
    return await trimAndEncodePng(canvas);
  } finally {
    bitmap.close();
  }
}
