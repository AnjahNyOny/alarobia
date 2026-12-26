/**
 * Surface imprimable d'un objet, par taille : saisie en centimètres dans le back-office, rangée en millimètres entiers
 * (`PrintArea`). L'établi y lit la plus grande création possible. Fonctions pures.
 */

export type PrintAreaRow = { label: string; widthMm: number; heightMm: number };
export type PrintAreaError = "areaIncomplete" | "areaInvalid";

const MAX_SIDE_MM = 3_000;

/** « 28 » ou « 28,5 » centimètres, en millimètres ; null si la saisie n'est pas une longueur acceptée. */
function parseCm(raw: string): number | null {
  if (!/^\d{1,3}(?:[.,]\d)?$/.test(raw)) return null;
  const mm = Math.round(Number(raw.replace(",", ".")) * 10);
  return mm > 0 && mm <= MAX_SIDE_MM ? mm : null;
}

/** Lignes saisies (une par taille, `label` vide sans taille). Une ligne sans largeur ni hauteur n'est pas encore mesurée : ignorée. */
export function parsePrintAreas(rows: { label: string; width: string; height: string }[]): { ok: true; areas: PrintAreaRow[] } | { ok: false; error: PrintAreaError; label: string } {
  const areas = new Map<string, PrintAreaRow>();
  for (const row of rows) {
    const label = row.label.replace(/\s+/g, " ").trim();
    const [width, height] = [row.width.trim(), row.height.trim()];
    if (!width && !height) continue;
    if (!width || !height) return { ok: false, error: "areaIncomplete", label };
    const [widthMm, heightMm] = [parseCm(width), parseCm(height)];
    if (widthMm === null || heightMm === null) return { ok: false, error: "areaInvalid", label };
    areas.set(label.toLocaleLowerCase("fr"), { label, widthMm, heightMm });
  }
  return { ok: true, areas: [...areas.values()] };
}

/** Millimètres en centimètres, pour un champ ou un texte : « 28 », « 28,5 » (« 28.5 » en anglais). */
export function mmToCm(mm: number, locale = "fr"): string {
  const cm = String(mm / 10);
  return locale === "en" ? cm : cm.replace(".", ",");
}

/** Surface d'une taille ; à défaut, celle de l'objet sans taille ; null si rien n'est saisi. */
export function printAreaFor<T extends { label: string }>(areas: readonly T[], size: string): T | null {
  return areas.find((a) => a.label === size) ?? areas.find((a) => a.label === "") ?? null;
}
