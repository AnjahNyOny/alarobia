import { chasse } from "./creations/mot";
import { momentDe } from "./commande";
import { addBusinessDays, businessDaysBetween, madagascarTime } from "./shipping";

/** Ce qu'affichent la confirmation et le suivi d'une commande. Fonctions pures. */

type Commande = Parameters<typeof momentDe>[0] & { paymentDeclaredAt: Date | null; createdAt: Date; estimatedDelivery: Date | null };

const debutDuJour = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());
const aVenir = (date: Date | null, instant: Date) => (date && date >= debutDuJour(madagascarTime(instant)) ? date : null);

/**
 * Jour de livraison à annoncer ; `null` s'il est passé. La date promise suppose un paiement le jour de la commande : tant que
 * l'argent n'est pas là, le même délai repart d'aujourd'hui, ou du jour où le client dit l'avoir envoyé.
 */
export function jourPromis(o: Commande, instant = new Date()): Date | null {
  const moment = momentDe(o);
  if (!o.estimatedDelivery) return null;
  if (moment !== "aPayer" && moment !== "aVerifier") return aVenir(o.estimatedDelivery, instant);
  const depart = moment === "aVerifier" && o.paymentDeclaredAt ? o.paymentDeclaredAt : instant;
  return aVenir(addBusinessDays(madagascarTime(depart), businessDaysBetween(madagascarTime(o.createdAt), o.estimatedDelivery)), instant);
}

/** Jour où tous les objets doivent être fabriqués ; `null` s'il est passé, ou s'il n'y a rien à fabriquer. */
export function pretVers(items: readonly { makeBy: Date | null }[], instant = new Date()): Date | null {
  const dernier = items.reduce<Date | null>((max, { makeBy }) => (makeBy && (!max || makeBy > max) ? makeBy : max), null);
  return aVenir(dernier, instant);
}

const NOM_MAX = 24;

/** Le prénom, s'il peut entrer dans le titre de la confirmation. */
export const nomDuTitre = (prenom: string) => (prenom && prenom.length <= NOM_MAX ? prenom : null);

/** Corps du titre de la confirmation, en cqw : 72 px sur 390, 150 px sur 1440, moins si une ligne est trop longue. */
export function corpsMerci(lignes: readonly string[]) {
  const longue = Math.max(...lignes.map((ligne) => chasse(ligne, 80)));
  const tenir = (largeur: number, max: number) => Math.min(max, Math.floor((largeur / longue) * 10) / 10);
  return { telephone: tenir(90, 18.4), ordinateur: tenir(52, 10.4) };
}

/** Format d'une personnalisation figée dans la commande ; celui de L'établi (2) a un aperçu détouré. */
export function formatDe(customization: string | null): number | null {
  try {
    const lu: unknown = JSON.parse(customization ?? "null");
    return typeof lu === "object" && lu !== null && "format" in lu && typeof lu.format === "number" ? lu.format : null;
  } catch {
    return null;
  }
}

export const majuscule = (texte: string) => texte.charAt(0).toUpperCase() + texte.slice(1);
