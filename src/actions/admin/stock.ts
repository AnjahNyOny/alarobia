"use server";

import { getTranslations } from "next-intl/server";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { MAX_VARIANT_STOCK } from "@/lib/variants";

const id = z.string().regex(/^[\w-]{1,64}$/);
const quantite = z.number().int().min(0).max(MAX_VARIANT_STOCK);
const cible = { productId: id, variantId: id.optional() };
const schema = z.union([
  /** `avant` : la valeur que le vendeur avait sous les yeux. */
  z.object({ ...cible, stock: quantite, avant: z.number().int() }),
  z.object({ ...cible, delta: z.number().int().min(-MAX_VARIANT_STOCK).max(MAX_VARIANT_STOCK) }),
]);

/**
 * Change le stock depuis la liste des produits : une quantité saisie, refusée si une commande est passée depuis
 * l'affichage, ou un écart, qui s'ajoute au stock du moment. `stock` rend la valeur en base.
 * La page se rafraîchit elle-même : un `revalidatePath` ferait disparaître la ligne sous le doigt dans « Bientôt épuisés ».
 */
export async function setStock(input: z.input<typeof schema>): Promise<{ ok?: true; error?: string; stock?: number }> {
  await requireAdmin();
  const t = await getTranslations("admin.products");
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { error: t("stockRefused") };
  const d = parsed.data;

  return db.$transaction(async (tx) => {
    // Le produit d'abord, puis sa case : l'ordre des verrous de `src/lib/stock.ts`. Une commande en cours finit avant la lecture.
    const [product] = await tx.$queryRaw<{ stock: number }[]>`SELECT "stock" FROM "Product" WHERE "id" = ${d.productId} FOR UPDATE`;
    if (!product) return { error: t("stockGone") };
    const cases = await tx.productVariant.findMany({ where: { productId: d.productId }, select: { id: true, stock: true } });
    const choisie = cases.find((c) => c.id === d.variantId);
    if (d.variantId ? !choisie : cases.length > 0) return { error: t("stockGone") };

    const actuel = choisie?.stock ?? product.stock;
    if ("stock" in d && d.avant !== actuel) return { error: t("stockChanged", { stock: actuel }), stock: actuel };
    const stock = "stock" in d ? d.stock : Math.min(MAX_VARIANT_STOCK, Math.max(0, actuel + d.delta));

    const total = choisie ? cases.reduce((somme, c) => somme + (c === choisie ? stock : c.stock), 0) : stock;
    if (total !== product.stock) await tx.product.update({ where: { id: d.productId }, data: { stock: total } });
    if (choisie && stock !== actuel) await tx.productVariant.update({ where: { id: choisie.id }, data: { stock } });
    return { ok: true as const, stock };
  });
}
