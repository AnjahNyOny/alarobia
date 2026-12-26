import type { ClePolice } from "@/lib/creations/polices";

/** Contours des lettres d'une police, fabriqués par scripts/glyphes.mjs (le format y est décrit). */
export type TableGlyphes = { contours: string[]; glyphes: Record<string, number[]>; finales: Record<string, number[]>; approches: string[] };

/** Un `import()` par police : le navigateur ne télécharge que celles des textes à mesurer. */
export const TABLES: Record<ClePolice, () => Promise<{ default: TableGlyphes }>> = {
  enseigne: () => import("./enseigne.json"),
  groovy: () => import("./groovy.json"),
  tropical: () => import("./tropical.json"),
  festival: () => import("./festival.json"),
  calligraphie: () => import("./calligraphie.json"),
  manuscrite: () => import("./manuscrite.json"),
  bd: () => import("./bd.json"),
  marqueur: () => import("./marqueur.json"),
  western: () => import("./western.json"),
  bulles: () => import("./bulles.json"),
  disco: () => import("./disco.json"),
  pixel: () => import("./pixel.json"),
  gothique: () => import("./gothique.json"),
  affiche: () => import("./affiche.json"),
  ronde: () => import("./ronde.json"),
  cyber: () => import("./cyber.json"),
  haute: () => import("./haute.json"),
  bloc: () => import("./bloc.json"),
  baseball: () => import("./baseball.json"),
  beignet: () => import("./beignet.json"),
  elegante: () => import("./elegante.json"),
};
