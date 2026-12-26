/**
 * Cases de stock d'un produit : une taille dans une couleur (`ProductVariant`). La taille est vide pour un objet sans
 * taille, la couleur est vide quand le stock n'est pas suivi par couleur ; un produit sans aucune case a un stock unique.
 * Validation côté back-office et aides d'affichage. Fonctions pures, partagées entre la boutique, le panier, les
 * commandes et les e-mails.
 */
import { isStockColor, STOCK_COLORS, type StockColor } from "./constants";

export const MAX_SIZES = 20;
/** Chaque taille dans chaque couleur. */
export const MAX_VARIANTS = MAX_SIZES * STOCK_COLORS.length;
export const MAX_VARIANT_LABEL = 30;
export const MAX_VARIANT_STOCK = 1_000_000;

export type VariantOption = { id: string; label: string; color: string; stock: number };
export type VariantInput = { label: string; color?: string; stock: string };
export type VariantCell = { label: string; color: string; stock: number; position: number };
export type VariantParseError = "labelRequired" | "labelTooLong" | "duplicate" | "colorInvalid" | "stockInvalid" | "stockNegative" | "tooMany";

const labelKey = (label: string) => label.toLocaleLowerCase("fr");
const cellKey = (cell: { label: string; color: string }) => `${cell.color}@${labelKey(cell.label)}`;

/**
 * Valide les cases saisies dans le back-office. Les lignes dont la taille, la couleur et le stock sont vides
 * sont ignorées : sans ligne restante, le produit se vend sans choix. Toutes les cases ont une couleur, ou aucune.
 */
export function parseVariants(rows: VariantInput[]): { ok: true; variants: VariantCell[]; totalStock: number } | { ok: false; error: VariantParseError; index?: number } {
  const nonEmpty = rows
    .map((row, index) => ({ label: row.label.replace(/\s+/g, " ").trim(), color: (row.color ?? "").trim(), stock: row.stock.trim(), index }))
    .filter((row) => row.label !== "" || row.color !== "" || row.stock !== "");

  if (nonEmpty.length === 0) return { ok: true, variants: [], totalStock: 0 };
  if (nonEmpty.length > MAX_VARIANTS || new Set(nonEmpty.map((r) => labelKey(r.label))).size > MAX_SIZES) return { ok: false, error: "tooMany" };

  const byColor = nonEmpty[0].color !== "";
  const sized = nonEmpty.some((r) => r.label !== "");
  const seen = new Set<string>();
  const variants: VariantCell[] = [];
  let totalStock = 0;

  for (const [position, row] of nonEmpty.entries()) {
    if (!row.label && (sized || !byColor)) return { ok: false, error: "labelRequired", index: row.index };
    if (row.label.length > MAX_VARIANT_LABEL) return { ok: false, error: "labelTooLong", index: row.index };
    if (byColor ? !isStockColor(row.color) : row.color !== "") return { ok: false, error: "colorInvalid", index: row.index };
    const key = cellKey(row);
    if (seen.has(key)) return { ok: false, error: "duplicate", index: row.index };
    seen.add(key);

    if (row.stock.startsWith("-")) return { ok: false, error: "stockNegative", index: row.index };
    if (!/^\d+$/.test(row.stock)) return { ok: false, error: "stockInvalid", index: row.index };
    const stock = Number(row.stock);
    if (stock > MAX_VARIANT_STOCK) return { ok: false, error: "stockInvalid", index: row.index };

    variants.push({ label: row.label, color: row.color, stock, position });
    totalStock += stock;
  }

  return { ok: true, variants, totalStock };
}

/**
 * Accorde les cases enregistrées avec celles du formulaire. Une case retrouvée est mise à jour sur place : son
 * identifiant est dans des paniers et des commandes. Quand un stock par taille passe au suivi par couleur, la case sans
 * couleur devient la couleur la mieux fournie de sa taille au lieu d'être supprimée.
 */
export function planVariants(existing: readonly { id: string; label: string; color: string }[], wanted: readonly VariantCell[]) {
  const free = new Map(existing.map((v) => [cellKey(v), v.id]));
  const update: (VariantCell & { id: string })[] = [];
  const pending: VariantCell[] = [];
  const take = (key: string, cell: VariantCell) => {
    const id = free.get(key);
    if (id === undefined) return false;
    free.delete(key);
    update.push({ id, ...cell });
    return true;
  };
  for (const cell of wanted) if (!take(cellKey(cell), cell)) pending.push(cell);
  // La mieux fournie d'abord : c'est elle qui a reçu les quantités, un panier ne doit pas tomber sur une case à 0.
  const heirs = pending.filter((cell) => cell.color !== "").sort((a, b) => b.stock - a.stock);
  const adopted = new Set(heirs.filter((cell) => take(cellKey({ label: cell.label, color: "" }), cell)));
  const create = pending.filter((cell) => !adopted.has(cell));
  // Ordre fixe des identifiants : celui des verrous de `src/lib/stock.ts`.
  update.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { update, create, remove: [...free.values()].sort() };
}

/** Tailles proposées, dans l'ordre du vendeur, sans répétition ; vide pour un objet sans taille. */
export function sizesOf(variants: readonly { label: string }[]): string[] {
  return [...new Set(variants.map((v) => v.label))].filter((label) => label !== "");
}

/** Couleurs tenues en stock, dans l'ordre de la palette ; vide quand le stock n'est pas suivi par couleur. */
export function colorsOf(variants: readonly { color: string }[]): StockColor[] {
  return STOCK_COLORS.filter((color) => variants.some((v) => v.color === color));
}

/** La case d'une taille dans une couleur (vides quand le produit n'en a pas). */
export function findVariant<T extends { label: string; color: string }>(variants: readonly T[], size: string, color: string): T | undefined {
  return variants.find((v) => v.label === size && v.color === color);
}

/** Taille et couleur d'un article, « M, Jaune », ou une chaîne vide. `colorName` : nom de la couleur dans la langue de lecture. */
export function variantText(label?: string | null, colorName?: string | null): string {
  return [label, colorName].filter(Boolean).join(", ");
}

/** Nom d'article accompagné de sa taille et de sa couleur (« T-shirt Essentiel (M, Jaune) ») quand il en a. */
export function itemDisplayName(name: string, label?: string | null, colorName?: string | null): string {
  const text = variantText(label, colorName);
  return text ? `${name} (${text})` : name;
}
