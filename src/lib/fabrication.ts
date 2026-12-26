import { FORMAT_CREATION, lireCreation, techniquesEmployees } from "./creations/format";
import { addBusinessDays, estimateDelivery, type DeliveryDelay } from "./shipping";
import { makingDays, techniquesOf, type Days, type Technique, type TechniqueFields } from "./techniques";

/**
 * Le temps de fabrication dans la date promise. Un colis part quand son objet le plus long à faire est prêt : la commande
 * compte les jours de cet objet, puis ceux de la livraison. Fonctions pures.
 */

type Personnalisation = { format: number; data: string | null };

const TOUT_PERMIS = { techniques: { impression: true, broderie: true, tressage: true }, texteMax: Number.POSITIVE_INFINITY, photos: true };

/** Techniques qu'emploie une personnalisation enregistrée. L'ancien format n'existe qu'imprimé. */
export function techniquesDe(p: Personnalisation | null): Technique[] {
  if (!p) return [];
  if (p.format !== FORMAT_CREATION) return ["impression"];
  try {
    const lue = lireCreation(JSON.parse(p.data ?? ""), TOUT_PERMIS);
    if (lue.ok) return techniquesEmployees(lue.creation);
  } catch {
    // Création illisible : comptée comme une impression, plutôt que comme un objet déjà prêt.
  }
  return ["impression"];
}

/** Jours de fabrication d'un article ; zéro s'il n'est pas personnalisé. */
export function joursDeFabrication(produit: TechniqueFields & { customTemplate: string }, p: Personnalisation | null): Days {
  return makingDays(techniquesOf(produit), techniquesDe(p));
}

/** L'article qui retient le colis : le plus long à fabriquer. `null` si rien n'est à fabriquer. */
export function plusLong<A extends { fabrication: Days }>(articles: readonly A[]): A | null {
  return articles.reduce<A | null>((long, a) => (a.fabrication.maxDays > (long?.fabrication.maxDays ?? 0) ? a : long), null);
}

/** Date promise, fabrication comprise. `aujourdhui` : date du calendrier malgache (`madagascarTime`). */
export function datePromise(aujourdhui: Date, articles: readonly { fabrication: Days }[], zone: DeliveryDelay): Date {
  const { minDays, maxDays } = plusLong(articles)?.fabrication ?? { minDays: 0, maxDays: 0 };
  return estimateDelivery(aujourdhui, { minDays: minDays + zone.minDays, maxDays: maxDays + zone.maxDays });
}

/** Jour où un article doit être fabriqué ; `null` s'il n'y a rien à fabriquer. */
export function aFabriquerPour(aujourdhui: Date, fabrication: Days): Date | null {
  return fabrication.maxDays > 0 ? addBusinessDays(aujourdhui, fabrication.maxDays) : null;
}
