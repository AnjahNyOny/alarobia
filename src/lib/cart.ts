import "server-only";
import { cache } from "react";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getLocale, getTranslations } from "next-intl/server";
import type { Customization } from "@prisma/client";
import { addEntry, lineKey, MAX_QTY, parseCartEntries, quantityOf, type CartEntry } from "./cart-lines";
import { visibleProductWhere } from "./catalog";
import { COLOR_KEYS, customizedUnitPrice, customizerOptions, describeDesign, parseDesign, type Design } from "./customization";
import { db } from "./db";
import { FORMAT_CREATION } from "./creations/format";
import type { Reprise } from "./etabli/atelier";
import { devisServeur } from "./etabli/prix-serveur";
import { produitEtabli, surfaceDe, type LigneProduit } from "./etabli/produit";
import { relireCreation } from "./etabli/relire";
import { resumer } from "./etabli/resume";
import type { FormState } from "./form";
import { localize } from "./localize";
import { evaluatePromo } from "./pricing";
import { requiredError, sameColor, stockColorName, variantLine } from "./variant-choice";
import { itemDisplayName } from "./variants";

export const CART_COOKIE = "cart";
export const PROMO_COOKIE = "promo";
const MAX_AGE = 60 * 60 * 24 * 30;
export { MAX_QTY };

export async function readCartEntries(): Promise<CartEntry[]> {
  return parseCartEntries((await cookies()).get(CART_COOKIE)?.value);
}

export async function writeCartEntries(entries: CartEntry[]) {
  const store = await cookies();
  if (entries.length === 0) store.delete(CART_COOKIE);
  else
    store.set(CART_COOKIE, JSON.stringify(entries), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: MAX_AGE,
    });
}

export type AddResult = { ok: true; name: string } | { ok: false; reason: "quantity" | "unavailable" | ReturnType<typeof requiredError> | "outOfStock" | "max" };

/**
 * Ajoute une ligne au panier. N'est pas une action serveur : l'identifiant de personnalisation
 * ne vient jamais directement du navigateur, c'est `actions/etabli.ts` qui le crée et le passe ici.
 * `remplace` : personnalisation dont la ligne laisse sa place à celle-ci ; ignorée si elle n'est pas dans ce panier.
 */
export async function addCartLine(target: Pick<CartEntry, "id" | "v" | "c">, quantity: number, remplace?: string): Promise<AddResult> {
  if (!Number.isInteger(quantity) || quantity < 1) return { ok: false, reason: "quantity" };
  const product = await db.product.findFirst({
    where: { AND: [visibleProductWhere(), { id: target.id }] },
    include: { variants: { orderBy: { position: "asc" } } },
  });
  if (!product) return { ok: false, reason: "unavailable" };

  let available = product.stock;
  let displayName = product.name;
  let cleanTarget: Pick<CartEntry, "id" | "v" | "c"> = { id: product.id, ...(target.c && { c: target.c }) };

  if (product.variants.length > 0) {
    if (!target.v) return { ok: false, reason: requiredError(product.variants) };
    const variant = product.variants.find((v) => v.id === target.v);
    if (!variant) return { ok: false, reason: "unavailable" };
    available = variant.stock;
    displayName = itemDisplayName(product.name, variant.label, stockColorName(variant.color, await getTranslations("customizer.colors")));
    cleanTarget = { ...cleanTarget, v: variant.id };
  } else if (target.v) {
    return { ok: false, reason: "unavailable" };
  }

  const { entries, added } = addEntry((await readCartEntries()).filter((e) => !remplace || e.c !== remplace), cleanTarget, quantity, available);
  if (added === 0) return { ok: false, reason: available === 0 ? "outOfStock" : "max" };
  await writeCartEntries(entries);
  revalidatePath("/", "layout");
  return { ok: true, name: displayName };
}

/** Traduit le résultat d'un ajout au panier dans la langue du visiteur. */
export async function addResultState(result: AddResult): Promise<FormState> {
  if (result.ok) return { ok: true, message: (await getTranslations("notices"))("addedToCart", { name: result.name }) };
  const t = await getTranslations("errors");
  return {
    error: t(
      ({
        quantity: "quantityInvalid",
        unavailable: "productUnavailable",
        variantRequired: "variantRequired",
        colorRequired: "colorRequired",
        colorSizeRequired: "colorSizeRequired",
        outOfStock: "outOfStock",
        max: "maxQuantity",
      } as const)[result.reason],
    ),
  };
}

const ANY_OPTIONS = { template: "tshirt" as const, colors: COLOR_KEYS, textMax: Number.POSITIVE_INFINITY, allowImage: true, surchargeCents: 0, imageSurchargeCents: 0 };

/** Champs d'une personnalisation qui forment le dessin complet (lit `data` JSON si présent, sinon les colonnes historiques). */
export function designOf(c: Customization): Design {
  if (c.data) {
    try {
      const parsed = parseDesign(JSON.parse(c.data), ANY_OPTIONS);
      if (parsed.ok) return parsed.design;
    } catch {
      // repli sur les colonnes plates
    }
  }
  const legacy = parseDesign(
    {
      side: c.side,
      color: c.color,
      text: c.text,
      font: c.font,
      ink: c.ink,
      textSize: c.textSize,
      textX: c.textX,
      textY: c.textY,
      image: c.image,
      imageSize: c.imageSize,
      imageX: c.imageX,
      imageY: c.imageY,
    },
    ANY_OPTIONS,
  );
  if (legacy.ok) return legacy.design;
  return { side: "front", color: "blanc", front: { texts: [], images: [] }, back: { texts: [], images: [] } };
}

/** Une création de L'établi relue contre le produit du moment, avec son prix ; null si le vendeur ne la permet plus. */
function lireLigneEtabli(product: LigneProduit, data: string | null, taille: string) {
  const produit = produitEtabli(product);
  if (!produit || !data) return null;
  let brut: unknown;
  try {
    brut = JSON.parse(data);
  } catch {
    return null;
  }
  const lue = relireCreation(produit, brut);
  if (!lue.ok) return null;
  const { unitaireCents, fil } = devisServeur(produit, lue.creation, taille);
  return { creation: lue.creation, surface: surfaceDe(produit, taille), fil, unitaireCents };
}

/** Création de L'établi à rouvrir, seulement si elle est dans le panier de ce visiteur ; null sinon. */
export async function creationDuPanier(id: string, productId: string): Promise<Reprise | null> {
  const ligne = (await readCartEntries()).find((e) => e.c === id && e.id === productId);
  if (!ligne) return null;
  const [personnalisation, taille] = await Promise.all([
    db.customization.findFirst({ where: { id, productId, format: FORMAT_CREATION }, select: { data: true, product: { include: { variants: true, printAreas: true } } } }),
    ligne.v ? db.productVariant.findUnique({ where: { id: ligne.v }, select: { label: true } }) : null,
  ]);
  const lue = personnalisation && lireLigneEtabli(personnalisation.product, personnalisation.data, taille?.label ?? "");
  return lue ? { creation: lue.creation, taille: taille?.label ?? "", quantite: ligne.q } : null;
}

/** Panier résolu contre la base : prix et stocks viennent toujours du serveur, jamais du cookie. */
export const getCart = cache(async () => {
  const [entries, locale, t, colorName] = await Promise.all([readCartEntries(), getLocale(), getTranslations("cart"), getTranslations("customizer.colors")]);
  const customIds = entries.flatMap((e) => (e.c ? [e.c] : []));
  const [products, customizations] = await Promise.all([
    entries.length
      ? db.product.findMany({
          where: { AND: [visibleProductWhere(), { id: { in: entries.map((e) => e.id) } }] },
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
            translations: true,
            variants: { orderBy: { position: "asc" } },
            printAreas: true,
          },
        })
      : [],
    customIds.length ? db.customization.findMany({ where: { id: { in: customIds } } }) : [],
  ]);
  const lines = entries.flatMap((e) => {
    const product = products.find((p) => p.id === e.id);
    if (!product) return [];
    const variant = product.variants.length > 0 ? product.variants.find((v) => v.id === e.v) : null;
    if (product.variants.length > 0 && !variant) return [];
    if (product.variants.length === 0 && e.v) return [];

    // Une personnalisation disparue (nettoyée), d'un autre produit, ou que le produit n'accepte plus : la ligne tombe.
    const customization = e.c ? customizations.find((c) => c.id === e.c && c.productId === product.id) : null;
    if (e.c && !customization) return [];
    const etabli = customization?.format === FORMAT_CREATION ? lireLigneEtabli(product, customization.data, variant?.label ?? "") : null;
    // Dessin de l'ancien outil : on n'en crée plus, mais ceux des paniers gardent leur lecture et leur prix.
    const design = customization && customization.format !== FORMAT_CREATION ? designOf(customization) : null;
    const options = customizerOptions(product);
    if (customization && !etabli && !(design && options)) return [];
    // Le vendeur est passé au suivi par couleur depuis l'ajout, et la case n'a plus la couleur du dessin : la ligne tombe aussi.
    const customColor = etabli?.creation.couleur ?? design?.color;
    if (customColor && variant && !sameColor(customColor, variant.color)) return [];
    const unitCents = etabli ? etabli.unitaireCents : design && options ? customizedUnitPrice(product.priceCents, options, design) : product.priceCents;
    const stock = variant ? variant.stock : product.stock;
    const inCart = quantityOf(entries, product.id, variant?.id);
    const variantLabel = variant?.label || null;
    const color = stockColorName(variant?.color, colorName);
    const displayName = localize(product, locale, ["name"]).name;

    return [
      {
        key: lineKey(e),
        product,
        variant: variant ? { id: variant.id, label: variant.label, stock: variant.stock } : null,
        /** Taille et couleur de la case ; `null` quand le produit n'en a pas. La couleur est une clé (`STOCK_COLORS`). */
        variantLabel,
        variantColor: variant?.color || null,
        /** « Taille : M, couleur : Jaune », dans la langue du visiteur. */
        variantText: variantLine(t, variantLabel, color),
        stock,
        customization: customization ?? null,
        /** Création de L'établi, avec ce que la commande en fige ; null pour un article simple ou l'ancien format. */
        etabli,
        /** Résumé affichable de la personnalisation, ou null pour un article simple. */
        custom: etabli ? resumer(etabli.creation) : customization ? describeDesign(customization) : null,
        // Nom dans la langue du visiteur, pour l'affichage. `product.name` reste le nom français, celui qu'enregistre la commande.
        displayName,
        /** Nom et case, « T-shirt (M, Jaune) » : pour désigner la ligne dans une phrase. `orderName` : avec le nom français. */
        fullName: itemDisplayName(displayName, variantLabel, color),
        orderName: itemDisplayName(product.name, variantLabel, color),
        quantity: e.q,
        /** Quantité maximale de cette ligne : le stock, moins ce que prennent les autres lignes du même produit (ou de la même taille). */
        maxQuantity: Math.min(MAX_QTY, stock - (inCart - e.q)),
        // L'aperçu de l'objet personnalisé remplace la photo du produit.
        image: (customization?.preview ? `/uploads/${customization.preview}` : null) ?? product.images[0]?.url ?? null,
        unitCents,
        lineTotalCents: unitCents * e.q,
        // Le stock est partagé entre toutes les lignes d'un même produit (ou d'une même taille).
        insufficientStock: stock < inCart,
      },
    ];
  });
  const subtotalCents = lines.reduce((sum, l) => sum + l.lineTotalCents, 0);
  const count = lines.reduce((sum, l) => sum + l.quantity, 0);

  const promoCode = (await cookies()).get(PROMO_COOKIE)?.value;
  const promo = promoCode && lines.length ? await evaluatePromo(promoCode, subtotalCents) : null;

  return {
    lines,
    count,
    subtotalCents,
    promo: promo?.ok ? promo : null,
    discountCents: promo?.ok ? promo.discountCents : 0,
  };
});

export type Cart = Awaited<ReturnType<typeof getCart>>;
