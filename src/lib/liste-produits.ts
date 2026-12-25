/**
 * Liste des produits du back-office : filtres, prix montré en boutique, rappel de la broderie, et file des changements de
 * stock pas encore enregistrés. Fonctions pures, partagées par la page et le navigateur.
 */
import { LOW_STOCK_THRESHOLD } from "./constants";
import { printAreaFor } from "./print-areas";
import { canEmbroider, techniquesOf, type Technique, type TechniqueFields } from "./techniques";
import { stockSummary } from "./variant-choice";
import { sizesOf } from "./variants";

export const FILTRES = ["tout", "perso", "marche", "bas", "brouillon", "archive"] as const;
export type Filtre = (typeof FILTRES)[number];

type Rangee = { status: string; stock: number; customTemplate: string; variants: readonly { label: string; color: string; stock: number }[] };

/** Un produit archivé n'est plus au catalogue : il ne sort que dans « Archivés ». */
export function dansFiltre(p: Rangee, filtre: Filtre): boolean {
  if (filtre === "archive" || p.status === "ARCHIVED") return filtre === "archive" && p.status === "ARCHIVED";
  switch (filtre) {
    case "tout":
      return true;
    case "perso":
      return p.customTemplate !== "";
    case "marche":
      return p.customTemplate === "";
    case "bas":
      return p.stock <= LOW_STOCK_THRESHOLD || stockSummary(p.variants).sizes.some((s) => s.stock <= LOW_STOCK_THRESHOLD);
    case "brouillon":
      return p.status === "DRAFT";
  }
}

export const compterFiltres = (produits: readonly Rangee[]) => Object.fromEntries(FILTRES.map((f) => [f, produits.filter((p) => dansFiltre(p, f)).length])) as Record<Filtre, number>;

/** Tailles sans surface imprimable ; [""] pour un objet sans taille pas encore mesuré. */
const sansSurface = (tailles: readonly string[], surfaces: readonly { label: string }[]) => (tailles.length ? tailles : [""]).filter((taille) => !printAreaFor(surfaces, taille));

type Personnalisable = TechniqueFields & { customTemplate: string; variants: readonly { label: string }[]; printAreas: readonly { label: string }[] };

/** Tailles à mesurer pour que la broderie allumée par le vendeur se voie en boutique (règle de `produitEtabli`) ; vide : rien à dire. */
export const broderieCachee = (p: Personnalisable): string[] => (p.customEmbroidery && canEmbroider(p.customTemplate) ? sansSurface(sizesOf(p.variants), p.printAreas) : []);

/** Prix de l'objet avec une face faite dans sa première technique. `brodeCents` : prix de départ de la broderie, quand l'impression est aussi proposée. */
export function prixBoutique(p: Personnalisable & { priceCents: number }): { cents: number; technique: Technique | null; brodeCents: number | null } {
  const { impression, broderie, tressage } = techniquesOf(p);
  const brodee = broderie && broderieCachee(p).length === 0 ? broderie : null;
  const avec = (cents: number) => p.priceCents + cents;
  if (impression) return { cents: avec(impression.cents), technique: "impression", brodeCents: brodee && avec(brodee.cents) };
  if (brodee) return { cents: avec(brodee.cents), technique: "broderie", brodeCents: null };
  if (tressage) return { cents: avec(tressage.cents), technique: "tressage", brodeCents: null };
  return { cents: p.priceCents, technique: null, brodeCents: null };
}

/** Un changement de stock demandé, sur une case (`cle`) : un écart (boutons), ou une quantité saisie avec la valeur qui était affichée. */
export type Geste = { cle: string } & ({ delta: number } | { stock: number; avant: number });

/** Ajoute un geste à la file. Un écart rejoint le dernier s'il porte sur la même case et n'est pas parti (`parti` : le dernier de la file est en route). */
export function ajouterGeste(file: readonly Geste[], geste: Geste, parti: boolean): Geste[] {
  const dernier = file.at(-1);
  if (dernier && !parti && "delta" in dernier && "delta" in geste && dernier.cle === geste.cle) return [...file.slice(0, -1), { cle: geste.cle, delta: dernier.delta + geste.delta }];
  return [...file, geste];
}

/** Stock d'une case une fois la file enregistrée. */
export const stockAffiche = (enregistre: number, file: readonly Geste[], cle: string) =>
  file.reduce((stock, g) => (g.cle !== cle ? stock : "delta" in g ? Math.max(0, stock + g.delta) : g.stock), enregistre);
