import { STOCK_COLORS, type StockColor } from "@/lib/constants";
import { mmToCm } from "@/lib/print-areas";
import { colorsOf, findVariant, sizesOf } from "@/lib/variants";

/**
 * Tailles, couleurs et quantités pendant la saisie de la fiche produit. Fonctions pures : la page garde un `Grid` et
 * n'affiche que lui. Une taille est désignée par sa clé, son nom change à chaque frappe ; sans taille, la clé est "",
 * et sans suivi par couleur, la couleur est "". Les quantités restent du texte, le serveur les valide.
 */
export type SizeRow = { key: string; label: string; width: string; height: string };
export type Grid = { sizes: SizeRow[]; colors: StockColor[]; cells: Record<string, string>; nextKey: number };
export type Removed = { count: number; last: boolean; cells: Record<string, string> } & ({ kind: "size"; label: string; row: SizeRow; index: number } | { kind: "color"; color: StockColor });

export const SIZE_ORDER = ["S", "M", "L", "XL", "XXL", "XXXL"] as const;

type Source = {
  stock: number;
  variants: { label: string; color: string; stock: number }[];
  printAreas?: { label: string; widthMm: number; heightMm: number }[];
};

const id = (size: string, color: string) => `${size}|${color}`;
const sizeKeys = (grid: Grid) => (grid.sizes.length ? grid.sizes.map((s) => s.key) : [""]);
const colorKeys = (grid: Grid): (StockColor | "")[] => (grid.colors.length ? grid.colors : [""]);

export const cellValue = (grid: Grid, size: string, color: string) => grid.cells[id(size, color)] ?? "0";
export const setCell = (grid: Grid, size: string, color: string, value: string): Grid => ({ ...grid, cells: { ...grid.cells, [id(size, color)]: value } });
export const editSize = (grid: Grid, key: string, patch: Partial<Omit<SizeRow, "key">>): Grid => ({ ...grid, sizes: grid.sizes.map((s) => (s.key === key ? { ...s, ...patch } : s)) });

/** Somme des saisies qui sont des nombres entiers ; les autres comptent pour rien en attendant d'être corrigées. */
export const sumOf = (values: string[]) => values.reduce((sum, v) => sum + (/^\d+$/.test(v.trim()) ? Number(v.trim()) : 0), 0);

export function gridFrom({ stock, variants, printAreas = [] }: Source, locale = "fr"): Grid {
  const sizes = sizesOf(variants).map((label, i) => {
    const area = printAreas.find((a) => a.label === label);
    return { key: `t${i}`, label, width: area ? mmToCm(area.widthMm, locale) : "", height: area ? mmToCm(area.heightMm, locale) : "" };
  });
  const grid: Grid = { sizes, colors: colorsOf(variants), cells: {}, nextKey: sizes.length };
  if (variants.length === 0) return setCell(grid, "", "", String(stock));
  for (const size of sizes.length ? sizes : [{ key: "", label: "" }])
    for (const color of colorKeys(grid)) grid.cells[id(size.key, color)] = String(findVariant(variants, size.label, color)?.stock ?? 0);
  return grid;
}

/** Cases à envoyer, couleur par couleur et dans l'ordre des tailles ; vide pour un stock unique. */
export function rowsOf(grid: Grid): { label: string; color: string; stock: string }[] {
  if (!grid.sizes.length && !grid.colors.length) return [];
  const sizes = grid.sizes.length ? grid.sizes : [{ key: "", label: "" }];
  return colorKeys(grid).flatMap((color) => sizes.map((s) => ({ label: s.label, color, stock: cellValue(grid, s.key, color) })));
}

const rank = (label: string) => SIZE_ORDER.findIndex((s) => s === label.trim().toUpperCase());

/** Taille à proposer : celle qui suit la plus grande, sinon la première qui manque ; null quand les tailles ne sont pas S, M, L… */
export function nextSize(labels: string[]): string | null {
  const ranks = labels.map(rank);
  if (ranks.length === 0 || ranks.includes(-1)) return null;
  return SIZE_ORDER[Math.max(...ranks) + 1] ?? SIZE_ORDER.find((_, i) => !ranks.includes(i)) ?? null;
}

/** Déplace les quantités d'une rangée (taille ou couleur) vers une autre. */
function move(cells: Record<string, string>, pairs: [from: string, to: string][]) {
  const next = { ...cells };
  for (const [from, to] of pairs) {
    next[to] = next[from] ?? "0";
    delete next[from];
  }
  return next;
}

/** Les quantités d'un objet sans taille passent à la première taille ajoutée ; les suivantes partent de 0. */
export function addSize(grid: Grid, label: string): Grid {
  const row = { key: `t${grid.nextKey}`, label, width: "", height: "" };
  const at = rank(label) < 0 ? -1 : grid.sizes.findIndex((s) => rank(s.label) > rank(label));
  return { ...insertSize(grid, row, at < 0 ? grid.sizes.length : at), nextKey: grid.nextKey + 1 };
}

function insertSize(grid: Grid, row: SizeRow, index: number): Grid {
  const cells = grid.sizes.length ? grid.cells : move(grid.cells, colorKeys(grid).map((c) => [id("", c), id(row.key, c)]));
  return { ...grid, sizes: grid.sizes.toSpliced(index, 0, row), cells };
}

export function addColor(grid: Grid, color: StockColor): Grid {
  const cells = grid.colors.length ? grid.cells : move(grid.cells, sizeKeys(grid).map((s) => [id(s, ""), id(s, color)]));
  return { ...grid, colors: STOCK_COLORS.filter((c) => c === color || grid.colors.includes(c)), cells };
}

/** Sépare de la grille les cases retirées, qui servent à « Rétablir ». */
function take(cells: Record<string, string>, keys: string[]) {
  const kept = { ...cells };
  const taken: Record<string, string> = {};
  for (const key of keys) {
    taken[key] = kept[key] ?? "0";
    delete kept[key];
  }
  return { kept, taken, count: sumOf(Object.values(taken)) };
}

/** Retire une taille. La dernière rend un objet sans taille, qui garde les quantités. */
export function removeSize(grid: Grid, key: string): { grid: Grid; removed: Removed } {
  const index = grid.sizes.findIndex((s) => s.key === key);
  const row = grid.sizes[index];
  const last = grid.sizes.length === 1;
  const { kept, taken, count } = take(grid.cells, colorKeys(grid).map((c) => id(key, c)));
  const cells = last ? move(grid.cells, colorKeys(grid).map((c) => [id(key, c), id("", c)])) : kept;
  return { grid: { ...grid, sizes: grid.sizes.toSpliced(index, 1), cells }, removed: { kind: "size", label: row.label, row, index, last, count, cells: taken } };
}

/** Retire une couleur. La dernière rend un stock sans couleur, qui garde les quantités. */
export function removeColor(grid: Grid, color: StockColor): { grid: Grid; removed: Removed } {
  const last = grid.colors.length === 1;
  const { kept, taken, count } = take(grid.cells, sizeKeys(grid).map((s) => id(s, color)));
  const cells = last ? move(grid.cells, sizeKeys(grid).map((s) => [id(s, color), id(s, "")])) : kept;
  return { grid: { ...grid, colors: grid.colors.filter((c) => c !== color), cells }, removed: { kind: "color", color, last, count, cells: taken } };
}

/** Annule un retrait en gardant ce qui a été saisi depuis dans les autres cases. */
export function restore(grid: Grid, removed: Removed): Grid {
  const back = removed.kind === "size" ? insertSize(grid, removed.row, removed.index) : addColor(grid, removed.color);
  // La dernière rangée a déjà repris les quantités de la grille, peut-être corrigées entre-temps.
  return removed.last ? back : { ...back, cells: { ...back.cells, ...removed.cells } };
}
