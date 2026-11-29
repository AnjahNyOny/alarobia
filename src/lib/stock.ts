import type { Tx } from "./db";

export type StockLine = { productId: string; variantId?: string | null; quantity: number };

/** Clé d'une ligne de stock : permet d'identifier précisément la taille en rupture lors d'une commande concurrente. */
export function stockKey(line: { productId: string; variantId?: string | null }): string {
  return line.variantId ? `${line.productId}@${line.variantId}` : line.productId;
}

const compareId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

type GroupedProduct = {
  productId: string;
  noVariantQty: number;
  variants: { variantId: string; quantity: number }[];
};

function groupByProduct(lines: StockLine[]): GroupedProduct[] {
  const byProduct = new Map<string, { noVariantQty: number; byVariant: Map<string, number> }>();
  for (const line of lines) {
    let entry = byProduct.get(line.productId);
    if (!entry) {
      entry = { noVariantQty: 0, byVariant: new Map() };
      byProduct.set(line.productId, entry);
    }
    if (line.variantId) entry.byVariant.set(line.variantId, (entry.byVariant.get(line.variantId) ?? 0) + line.quantity);
    else entry.noVariantQty += line.quantity;
  }
  return [...byProduct.keys()].sort(compareId).map((productId) => {
    const entry = byProduct.get(productId)!;
    const variants = [...entry.byVariant.keys()].sort(compareId).map((variantId) => ({ variantId, quantity: entry.byVariant.get(variantId)! }));
    return { productId, noVariantQty: entry.noVariantQty, variants };
  });
}

/**
 * Réserve le stock d'une commande, dans sa transaction. Chaque ligne est un décrément conditionnel
 * (produit en vente, `stock >= quantité`) : deux commandes simultanées ne peuvent pas vendre le même dernier
 * exemplaire. Sous PostgreSQL, la seconde attend le verrou de la ligne, puis relit le stock avant de décider.
 *
 * Renvoie la clé (`productId` ou `productId@variantId`) du premier article qui manque, ou `null` quand tout est
 * réservé. Dans le premier cas, l'appelant annule la transaction (en levant une erreur) : les lignes déjà réservées
 * sont alors rendues.
 *
 * Ordre fixe des verrous : `Product` par `productId` croissant d'abord, puis ses `ProductVariant` par `variantId`
 * croissant, à la fois ici et dans `releaseStock`, pour qu'aucune paire de transactions ne puisse s'interbloquer.
 */
export async function reserveStock(tx: Tx, lines: StockLine[]): Promise<string | null> {
  for (const group of groupByProduct(lines)) {
    const { productId, noVariantQty, variants } = group;

    if (noVariantQty > 0) {
      const { count } = await tx.product.updateMany({
        where: { id: productId, status: "ACTIVE", stock: { gte: noVariantQty }, variants: { none: {} } },
        data: { stock: { decrement: noVariantQty } },
      });
      if (count === 0) return productId;
    }

    if (variants.length > 0) {
      const totalVariantQty = variants.reduce((sum, v) => sum + v.quantity, 0);
      const { count } = await tx.product.updateMany({
        where: { id: productId, status: "ACTIVE", stock: { gte: totalVariantQty } },
        data: { stock: { decrement: totalVariantQty } },
      });
      if (count === 0) {
        const existing = await tx.productVariant.findMany({
          where: { productId, id: { in: variants.map((v) => v.variantId) } },
          select: { id: true, stock: true },
        });
        const byId = new Map(existing.map((v) => [v.id, v.stock]));
        const missing = variants.find((v) => (byId.get(v.variantId) ?? -1) < v.quantity) ?? variants[0];
        return stockKey({ productId, variantId: missing.variantId });
      }
      for (const { variantId, quantity } of variants) {
        const { count: variantCount } = await tx.productVariant.updateMany({
          where: { id: variantId, productId, stock: { gte: quantity } },
          data: { stock: { decrement: quantity } },
        });
        if (variantCount === 0) return stockKey({ productId, variantId });
      }
    }
  }
  return null;
}

/** Remet en stock les articles d'une commande annulée ou remboursée, dans le même ordre fixe des verrous (`Product` puis `ProductVariant`). */
export async function releaseStock(tx: Tx, lines: StockLine[]): Promise<void> {
  for (const group of groupByProduct(lines)) {
    const { productId, noVariantQty, variants } = group;

    if (noVariantQty > 0) {
      await tx.product.updateMany({
        where: { id: productId, variants: { none: {} } },
        data: { stock: { increment: noVariantQty } },
      });
    }

    if (variants.length > 0) {
      const existing = await tx.productVariant.findMany({
        where: { productId, id: { in: variants.map((v) => v.variantId) } },
        select: { id: true },
      });
      const existingIds = new Set(existing.map((v) => v.id));
      const valid = variants.filter((v) => existingIds.has(v.variantId));
      const restoredQty = valid.reduce((sum, v) => sum + v.quantity, 0);
      if (restoredQty > 0) {
        await tx.product.update({ where: { id: productId }, data: { stock: { increment: restoredQty } } });
        for (const { variantId, quantity } of valid) {
          await tx.productVariant.update({ where: { id: variantId }, data: { stock: { increment: quantity } } });
        }
      }
    }
  }
}
