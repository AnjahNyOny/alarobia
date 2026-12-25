"use server";

import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { addCartLine, addResultState, designOf, readCartEntries } from "@/lib/cart";
import { visibleProductWhere } from "@/lib/catalog";
import { CUSTOM_FILE, customizerOptions, designImages, isPrinted, parseDesign, sameDesign, sideHasContent } from "@/lib/customization";
import { db } from "@/lib/db";
import type { FormState } from "@/lib/form";
import { clientIp, createRateLimiter } from "@/lib/rate-limit";
import { uploadExists } from "@/lib/storage";
import { requiredError, sameColor } from "@/lib/variant-choice";

// Trente ajouts personnalisés par adresse et par dizaine de minutes (une adresse peut être partagée par plusieurs clients mobiles).
const allow = createRateLimiter({ limit: 30, windowMs: 10 * 60_000 });

/** Le fichier a-t-il bien été enregistré par le point d'envoi ? Le nom seul ne prouve rien. */
async function uploaded(name: unknown): Promise<string | null> {
  if (typeof name !== "string" || !CUSTOM_FILE.test(name)) return null;
  return (await uploadExists(name)) ? name : null;
}

/**
 * Ajoute au panier un article personnalisé (mono ou double face, textes et images multiples).
 * Le dessin est revalidé contre les réglages du produit ; les aperçus et fichiers d'impression ont déjà
 * été envoyés par `/api/customizer/upload` et sont vérifiés ici. Le prix est toujours recalculé côté serveur
 * à la lecture du panier.
 */
export async function addCustomized(input: {
  productId: string;
  variantId?: string;
  quantity: number;
  design: unknown;
  preview: string;
  previewBack?: string | null;
  print: string | null;
  printBack?: string | null;
}): Promise<FormState> {
  const t = await getTranslations("customizer.errors");
  if (!allow(clientIp(await headers()))) return { error: t("rate") };

  const product = await db.product.findFirst({
    where: { AND: [visibleProductWhere(), { id: String(input.productId) }] },
    include: { variants: { orderBy: { position: "asc" } } },
  });
  const options = product && customizerOptions(product);
  if (!product || !options) return addResultState({ ok: false, reason: "unavailable" });

  let variantId: string | undefined;
  let stockColor = "";
  if (product.variants.length > 0) {
    if (!input.variantId) return addResultState({ ok: false, reason: requiredError(product.variants) });
    const variant = product.variants.find((v) => v.id === input.variantId);
    if (!variant) return addResultState({ ok: false, reason: "unavailable" });
    if (variant.stock === 0) return addResultState({ ok: false, reason: "outOfStock" });
    variantId = variant.id;
    stockColor = variant.color;
  } else if (input.variantId) {
    return addResultState({ ok: false, reason: "unavailable" });
  }

  const parsed = parseDesign(input.design, options);
  if (!parsed.ok) return { error: t(parsed.error) };
  const { design } = parsed;
  // L'objet imprimé sort de cette case : sa couleur est celle du dessin.
  if (!sameColor(design.color, stockColor)) return { error: t("colorMismatch") };
  if (!isPrinted(design)) return { error: t("empty") };

  // Chaque image référencée (devant et arrière) doit réellement exister dans le stockage
  const images = designImages(design);
  for (const img of images) {
    if (!(await uploaded(img.file))) return { error: t("image") };
  }

  // Le même dessin déjà dans le panier : on augmente la quantité de sa ligne (ou on réutilise son fichier pour une autre taille).
  const inCart = (await readCartEntries()).flatMap((e) => (e.id === product.id && e.c ? [e.c] : []));
  const existing = inCart.length
    ? (await db.customization.findMany({ where: { id: { in: inCart }, productId: product.id } })).find((c) => sameDesign(designOf(c), design))
    : undefined;
  if (existing) return addResultState(await addCartLine({ id: product.id, ...(variantId && { v: variantId }), c: existing.id }, input.quantity));

  const bothSides = sideHasContent(design.front) && sideHasContent(design.back);
  const preview = await uploaded(input.preview);
  const previewBack = input.previewBack ? await uploaded(input.previewBack) : null;
  const print = await uploaded(input.print);
  const printBack = bothSides ? await uploaded(input.printBack) : null;
  if (!preview || !print || (bothSides && !printBack)) return { error: t("files") };

  // Colonnes legacy renseignées à partir du premier calque pour compatibilité maximale
  const firstText = design.front.texts[0] ?? design.back.texts[0] ?? null;
  const firstImage = design.front.images[0] ?? design.back.images[0] ?? null;
  const primarySide = sideHasContent(design.front) ? "front" : "back";

  const created = await db.customization.create({
    data: {
      productId: product.id,
      side: primarySide,
      color: design.color,
      text: firstText?.text ?? "",
      font: firstText?.font ?? "enseigne",
      ink: firstText?.color ?? "indigo",
      textSize: firstText?.size ?? 50,
      textX: firstText?.x ?? 50,
      textY: firstText?.y ?? 50,
      image: firstImage?.file ?? null,
      imageSize: firstImage?.size ?? 60,
      imageX: firstImage?.x ?? 50,
      imageY: firstImage?.y ?? 50,
      data: JSON.stringify(design),
      preview,
      previewBack,
      print,
      printBack,
    },
  });
  const result = await addCartLine({ id: product.id, ...(variantId && { v: variantId }), c: created.id }, input.quantity);
  if (!result.ok) await db.customization.delete({ where: { id: created.id } });
  return addResultState(result);
}
