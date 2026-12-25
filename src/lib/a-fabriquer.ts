import type { Prisma } from "@prisma/client";
import { momentDe } from "./commande";
import { techniquesEmployees } from "./creations/format";
import { isPrinted, readOrderDesign } from "./customization";
import type { Db } from "./db";
import { lireCreationCommandee } from "./etabli/commande";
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

/** Objets restant à fabriquer (quantités comprises), pour le menu. */
export async function compterAFabriquer(db: Db): Promise<number> {
  const items = await db.orderItem.findMany({ where: { madeAt: null, customization: { not: null }, order: { ...EN_ATELIER, readyAt: null } }, select: { quantity: true, customization: true } });
  return items.reduce((n, i) => (seFabrique(i) ? n + i.quantity : n), 0);
}

export type ResultatAtelier = "ok" | "introuvable" | "partie" | "incomplete";

/** Coche ou décoche un objet. Décocher retire aussi la validation de la commande. */
export async function cocherArticle(db: Db, itemId: string, fait: boolean): Promise<ResultatAtelier> {
  return db.$transaction(async (tx) => {
    const item = await tx.orderItem.findUnique({ where: { id: itemId }, select: { orderId: true, madeAt: true, customization: true } });
    if (!item || !seFabrique(item)) return "introuvable";
    // La commande d'abord : la même ligne est verrouillée par une validation ou un envoi simultané.
    const { count } = await tx.order.updateMany({ where: { id: item.orderId, ...EN_ATELIER }, data: fait ? { updatedAt: new Date() } : { readyAt: null } });
    if (count === 0) return "partie";
    if (Boolean(item.madeAt) !== fait) await tx.orderItem.update({ where: { id: itemId }, data: { madeAt: fait ? new Date() : null } });
    return "ok";
  });
}

/** Valide la commande quand tous ses objets sont cochés, ou retire la validation. */
export async function validerCommande(db: Db, orderId: string, prete: boolean): Promise<ResultatAtelier> {
  return db.$transaction(async (tx) => {
    const { count } = await tx.order.updateMany({ where: { id: orderId, ...EN_ATELIER }, data: { updatedAt: new Date() } });
    if (count === 0) return "partie";
    const { readyAt, items } = await tx.order.findUniqueOrThrow({ where: { id: orderId }, select: { readyAt: true, items: { select: { customization: true, madeAt: true } } } });
    const { total, faits } = avancement(items);
    if (prete && faits < total) return "incomplete";
    if (Boolean(readyAt) !== prete) await tx.order.update({ where: { id: orderId }, data: { readyAt: prete ? new Date() : null } });
    return "ok";
  });
}
