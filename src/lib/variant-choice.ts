/**
 * Choix d'une case de stock (une taille dans une couleur) dans la boutique, et ce qu'on en affiche. Fonctions pures,
 * partagées par le navigateur et le serveur. N'importe que des types de `customization.ts` : la fiche d'un produit
 * simple ne doit pas télécharger la personnalisation.
 */
import { COLORS } from "./colors";
import { isStockColor, type StockColor } from "./constants";
import type { CustomizerOptions } from "./customization";
import { colorsOf, findVariant, sizesOf } from "./variants";

type Cell = { label: string; color: string; stock: number };
/** Taille et couleur choisies ; vide : pas encore choisie, ou sans objet pour ce produit. */
export type Choice = { size: string; color: string };

/** Ce que le client doit encore choisir, dans l'ordre de la fiche. */
export function missingChoice(variants: readonly Cell[], choice: Choice): ("color" | "size")[] {
  const missing: ("color" | "size")[] = [];
  if (!choice.color && colorsOf(variants).length > 0) missing.push("color");
  if (!choice.size && sizesOf(variants).length > 0) missing.push("size");
  return missing;
}

/** La case d'un choix complet ; rien tant qu'il manque la taille ou la couleur. */
export function chosenVariant<T extends Cell>(variants: readonly T[], choice: Choice): T | undefined {
  return missingChoice(variants, choice).length > 0 ? undefined : findVariant(variants, choice.size, choice.color);
}

/** Stock d'un choix, même incomplet : une taille seule compte toutes les couleurs, et inversement. */
export function stockOf(variants: readonly Cell[], { size, color }: Choice): number {
  return variants.reduce((sum, v) => ((!size || v.label === size) && (!color || v.color === color) ? sum + v.stock : sum), 0);
}

/** Changer de couleur garde la taille si elle y est en stock, sinon la vide. */
export function chooseColor(variants: readonly Cell[], { size }: Choice, color: string): Choice {
  return { size: stockOf(variants, { size, color }) > 0 ? size : "", color };
}

/** Clé d'erreur (`errors`) quand un ajout au panier arrive sans case. */
export function requiredError(variants: readonly Cell[]): "variantRequired" | "colorRequired" | "colorSizeRequired" {
  if (colorsOf(variants).length === 0) return "variantRequired";
  return sizesOf(variants).length > 0 ? "colorSizeRequired" : "colorRequired";
}

/**
 * Un objet suivi par couleur ne se personnalise que dans les couleurs de son stock. Celles qui restent en vente viennent
 * d'abord : la première est celle du dessin de départ.
 */
export function withStockColors(options: CustomizerOptions | null, variants: readonly Cell[]): CustomizerOptions | null {
  const colors = colorsOf(variants);
  if (!options || colors.length === 0) return options;
  const available = (color: string) => stockOf(variants, { size: "", color }) > 0;
  return { ...options, colors: [...colors.filter(available), ...colors.filter((c) => !available(c))] };
}

const hex = (color: string) => (Object.hasOwn(COLORS, color) ? COLORS[color as keyof typeof COLORS] : color).toLowerCase();

/** La couleur d'un dessin est-elle celle de sa case ? Un stock qui n'est pas suivi par couleur les accepte toutes. */
export function sameColor(designColor: string, variantColor: string): boolean {
  return variantColor === "" || hex(designColor) === hex(variantColor);
}

/** Nom d'une couleur de stock dans la langue de lecture (`name` : l'espace `customizer.colors`), ou null. */
export function stockColorName(color: string | null | undefined, name: (key: StockColor) => string): string | null {
  return isStockColor(color) ? name(color) : null;
}

/** « Taille : M », « Couleur : Jaune », « Taille : M, couleur : Jaune », ou null. `t` : l'espace `cart`. */
export function variantLine(
  t: (key: "size" | "color" | "sizeColor", values: Record<string, string>) => string,
  size: string | null | undefined,
  color: string | null | undefined,
): string | null {
  if (size && color) return t("sizeColor", { size, color });
  if (size) return t("size", { size });
  return color ? t("color", { color }) : null;
}

/** Colonne stock de l'administration : total de chaque taille, et couleurs qu'il ne reste dans aucune taille. */
export function stockSummary(variants: readonly Cell[]): { sizes: { label: string; stock: number }[]; soldOut: StockColor[] } {
  return {
    sizes: sizesOf(variants).map((label) => ({ label, stock: stockOf(variants, { size: label, color: "" }) })),
    soldOut: colorsOf(variants).filter((color) => stockOf(variants, { size: "", color }) === 0),
  };
}
