/**
 * Variantes (tailles) d'un produit : validation côté back-office et formatage uniforme du nom avec sa taille.
 * Fonctions pures, partagées entre la boutique, le panier, les commandes et les e-mails.
 */

export const MAX_VARIANTS = 20;
export const MAX_VARIANT_LABEL = 30;
const MAX_VARIANT_STOCK = 1_000_000;

export type VariantOption = { id: string; label: string; stock: number };
export type VariantInput = { label: string; stock: string };
export type VariantParseError = "labelRequired" | "labelTooLong" | "duplicate" | "stockInvalid" | "stockNegative" | "tooMany";

/**
 * Valide les lignes de tailles saisies dans le back-office. Les lignes dont le nom et le stock sont vides
 * sont ignorées : sans ligne restante, le produit se vend sans choix de taille.
 */
export function parseVariants(
  rows: VariantInput[],
): { ok: true; variants: { label: string; stock: number; position: number }[]; totalStock: number } | { ok: false; error: VariantParseError; index?: number } {
  const nonEmpty = rows
    .map((row, index) => ({ label: row.label.replace(/\s+/g, " ").trim(), stock: row.stock.trim(), index }))
    .filter((row) => row.label !== "" || row.stock !== "");

  if (nonEmpty.length === 0) return { ok: true, variants: [], totalStock: 0 };
  if (nonEmpty.length > MAX_VARIANTS) return { ok: false, error: "tooMany" };

  const seen = new Set<string>();
  const variants: { label: string; stock: number; position: number }[] = [];
  let totalStock = 0;

  for (const [position, row] of nonEmpty.entries()) {
    if (!row.label) return { ok: false, error: "labelRequired", index: row.index };
    if (row.label.length > MAX_VARIANT_LABEL) return { ok: false, error: "labelTooLong", index: row.index };
    const key = row.label.toLocaleLowerCase("fr");
    if (seen.has(key)) return { ok: false, error: "duplicate", index: row.index };
    seen.add(key);

    if (row.stock.startsWith("-")) return { ok: false, error: "stockNegative", index: row.index };
    if (!/^\d+$/.test(row.stock)) return { ok: false, error: "stockInvalid", index: row.index };
    const stock = Number(row.stock);
    if (!Number.isInteger(stock) || stock > MAX_VARIANT_STOCK) return { ok: false, error: "stockInvalid", index: row.index };

    variants.push({ label: row.label, stock, position });
    totalStock += stock;
  }

  return { ok: true, variants, totalStock };
}

/** Nom d'article accompagné de sa taille (« T-shirt Essentiel blanc (M) ») quand il en a une. */
export function itemDisplayName(name: string, variantLabel?: string | null): string {
  return variantLabel ? `${name} (${variantLabel})` : name;
}
