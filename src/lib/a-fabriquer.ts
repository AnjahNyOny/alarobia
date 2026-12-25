import type { Prisma } from "@prisma/client";
import { normalizePhone } from "./address";
import { momentDe } from "./commande";
import { techniquesEmployees } from "./creations/format";
import { isPrinted, readOrderDesign } from "./customization";
import type { Db } from "./db";
import { lireCreationCommandee } from "./etabli/commande";
import { normaliserNumero } from "./order-number";
import { formatDate, weekdayName } from "./format";
import { MOBILE_MONEY } from "./payment";
import type { Technique } from "./techniques";

/**
 * Le travail de l'atelier : on coche chaque objet fabriqué (`OrderItem.madeAt`), puis on valide la commande entière
 * (`Order.readyAt`). Un article se coche en une fois, quelle que soit sa quantité.
 */

/** Techniques à employer pour un article ; vide : il part tel quel (non personnalisé, ou simple choix de couleur). */
export function techniquesArticle(item: { customization: string | null }): Technique[] {
  const commandee = lireCreationCommandee(item.customization);
  if (commandee) return techniquesEmployees(commandee.creation);
  const ancien = readOrderDesign(item.customization);
  return ancien && isPrinted(ancien.design) ? ["impression"] : [];
}

export const seFabrique = (item: { customization: string | null }) => techniquesArticle(item).length > 0;

type Article = { customization: string | null; madeAt: Date | null };
type Commande = Parameters<typeof momentDe>[0] & { items: readonly Article[] };

/** Où en est une commande, pour le vendeur. « emballer » : tout est fabriqué et validé, ou rien n'est à fabriquer. */
export type EtatVendeur = "verifier" | "attendre" | "fabriquer" | "emballer" | "route" | "livree" | "annulee" | "remboursee";

export function etatVendeur(o: Commande): EtatVendeur {
  switch (momentDe(o)) {
    case "aPayer":
      return "attendre";
    case "aVerifier":
      return "verifier";
    case "prete":
      return "emballer";
    case "enRoute":
      return "route";
    case "livree":
      return "livree";
    case "annulee":
      return "annulee";
    case "remboursee":
      return "remboursee";
    case "fabrication":
      return o.items.some(seFabrique) ? "fabriquer" : "emballer";
  }
}

/** Articles à fabriquer d'une commande, et combien sont cochés. */
export function avancement(items: readonly Article[]) {
  const aFaire = items.filter(seFabrique);
  return { total: aFaire.length, faits: aFaire.filter((i) => i.madeAt).length };
}

/** Commandes dont l'atelier s'occupe : payées, ou à payer au livreur, et pas encore parties. */
export const EN_ATELIER = { OR: [{ status: "PAID" }, { status: "PENDING", paymentMethod: { notIn: [...MOBILE_MONEY] } }] } satisfies Prisma.OrderWhereInput;

/** Filtres de la liste des commandes : chaque commande est dans un seul groupe. */
export const GROUPES = {
  paiement: { status: "PENDING", paymentMethod: { in: [...MOBILE_MONEY] } },
  preparer: EN_ATELIER,
  route: { status: "SHIPPED" },
  finies: { status: { in: ["DELIVERED", "CANCELLED", "REFUNDED"] } },
} satisfies Record<string, Prisma.OrderWhereInput>;
export type Groupe = keyof typeof GROUPES;

/** Recherche dans les commandes : numéro avec ou sans « AL », nom, e-mail ou téléphone de la personne qui paie ou qui reçoit. */
export function rechercheCommandes(saisie: string): Prisma.OrderWhereInput {
  const q = saisie.trim();
  if (!q) return {};
  const text = { contains: q, mode: "insensitive" } as const;
  const chiffres = q.replace(/^al\b/i, "").replace(/[\s-]/g, "");
  const numero = /^\d+$/.test(chiffres) ? chiffres : normaliserNumero(q);
  const telephone = normalizePhone(q);
  return {
    OR: [
      { number: text },
      ...(numero ? [{ number: { contains: numero } }] : []),
      { email: text },
      { fullName: text },
      { senderName: text },
      { phone: text },
      { senderPhone: text },
      ...(telephone ? [{ phone: telephone }, { senderPhone: telephone }] : []),
    ],
  };
}

/** `aFinir` : jour du calendrier malgache ; `maxDays` : jours de fabrication au plus ; `numero` : celui de la commande. */
type Travail = { id: string; aFinir: Date | null; fait: boolean; maxDays: number; numero: string };

const parEcheance = (a: Travail, b: Travail) => (a.aFinir?.getTime() ?? Infinity) - (b.aFinir?.getTime() ?? Infinity) || 0;

/** Ordre du travail : ce qui reste, par échéance puis par commande ; ce qui est fait à la fin. */
export const trierObjets = <T extends Travail>(objets: readonly T[]): T[] => [...objets].sort((a, b) => Number(a.fait) - Number(b.fait) || parEcheance(a, b) || a.numero.localeCompare(b.numero));

/** Par où commencer, faits ou non : l'échéance la plus proche, puis la fabrication la plus longue. */
export const parUrgence = <T extends Travail>(objets: readonly T[]): T[] => [...objets].sort((a, b) => parEcheance(a, b) || b.maxDays - a.maxDays);

const minuit = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Un jour du calendrier malgache tel qu'on le dit : « mercredi 30 », avec son mois si ce n'est pas celui-ci. */
export function jourCourt(date: Date, aujourdhui: Date, locale: string): { proche: "hier" | "aujourdhui" | "demain" | null; jour: string } {
  const ecart = Math.round((minuit(date) - minuit(aujourdhui)) / 86_400_000);
  const proche = ecart === 0 ? "aujourdhui" : ecart === 1 ? "demain" : ecart === -1 ? "hier" : null;
  const memeMois = date.getMonth() === aujourdhui.getMonth() && date.getFullYear() === aujourdhui.getFullYear();
  return { proche, jour: memeMois ? `${weekdayName(date, locale)} ${date.getDate()}` : formatDate(date, locale, "weekday") };
}

/** Objets restant à fabriquer (quantités comprises), pour le menu. */
export async function compterAFabriquer(db: Db): Promise<number> {
  const items = await db.orderItem.findMany({ where: { madeAt: null, customization: { not: null }, order: { ...EN_ATELIER, readyAt: null } }, select: { quantity: true, customization: true } });
  return items.reduce((n, i) => (seFabrique(i) ? n + i.quantity : n), 0);
}

export type ResultatAtelier = "ok" | "introuvable" | "partie" | "incomplete";

/** Coche ou décoche un objet. Décocher retire aussi la validation de la commande. */
export async function cocherArticle(db: Db, itemId: string, fait: boolean): Promise<ResultatAtelier> {
  return db.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({ where: { id: itemId }, select: { orderId: true, customization: true } });
    if (!item || !seFabrique(item)) return "introuvable";
    // La commande d'abord : la même ligne est verrouillée par une validation, un envoi ou un autre clic simultané.
    const { count } = await tx.order.updateMany({ where: { id: item.orderId, ...EN_ATELIER }, data: fait ? { updatedAt: new Date() } : { readyAt: null } });
    if (count === 0) return "partie";
    // L'état se juge à l'écriture : celui d'avant le verrou a pu changer. Un objet déjà coché garde sa date.
    if (fait) await tx.orderItem.updateMany({ where: { id: itemId, madeAt: null }, data: { madeAt: new Date() } });
    else await tx.orderItem.updateMany({ where: { id: itemId }, data: { madeAt: null } });
    return "ok";
  });
}

/** Valide la commande quand tous ses objets sont cochés, ou retire la validation. */
export async function validerCommande(db: Db, orderId: string, prete: boolean): Promise<ResultatAtelier> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, ...EN_ATELIER }, data: { updatedAt: new Date() } });
    if (count === 0) return (await tx.order.count({ where: { id: orderId } })) > 0 ? "partie" : "introuvable";
    const { readyAt, items } = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { readyAt: true, items: { select: { customization: true, madeAt: true } } } });
    const { total, faits } = avancement(items);
    if (prete && faits < total) return "incomplete";
    if (Boolean(readyAt) !== prete) await tx.order.update({ where: { id: orderId }, data: { readyAt: prete ? new Date() : null } });
    return "ok";
  });
}
