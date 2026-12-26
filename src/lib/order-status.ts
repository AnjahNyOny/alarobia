import type { Prisma } from "@prisma/client";
import { etatVendeur, seFabrique } from "./a-fabriquer";
import type { OrderStatus } from "./constants";
import type { Db, Tx } from "./db";
import { isMobileMoney } from "./payment";
import { addBusinessDays, businessDaysBetween, madagascarTime } from "./shipping";
import { releaseStock } from "./stock";

/** Closes : leur stock est déjà rendu, elles ne passent plus que de l'une à l'autre. */
const CLOSES: string[] = ["CANCELLED", "REFUNDED"];
/** Parties de l'atelier : tout ce qui se fabrique l'a été. */
const PARTIES: string[] = ["SHIPPED", "DELIVERED"];
const RANG: Record<string, number> = { PENDING: 0, PAID: 1, SHIPPED: 2, DELIVERED: 3 };

type Article = { id: string; makeBy: Date | null; productId: string | null; variantId: string | null; quantity: number; customization: string | null; madeAt: Date | null };
type OrderSnapshot = {
  id: string;
  status: string;
  paymentMethod: string;
  paidAt: Date | null;
  createdAt: Date;
  paymentDeclaredAt: Date | null;
  estimatedDelivery: Date | null;
  items: Article[];
};

/** L'objet porte déjà le nom ou le dessin de quelqu'un : il ne se revend pas, son stock n'est pas rendu. */
const nominatif = (status: string, item: Pick<Article, "customization" | "madeAt">) => seFabrique(item) && (item.madeAt !== null || PARTIES.includes(status));

/** Ce qui retourne en stock si la commande est annulée maintenant. */
export function repriseDuStock(status: string, items: readonly Pick<Article, "customization" | "madeAt">[]): "tout" | "partie" | "rien" {
  const gardes = items.filter((i) => nominatif(status, i)).length;
  return gardes === 0 ? "tout" : gardes < items.length ? "partie" : "rien";
}

/**
 * Jours ouvrés dont le paiement a repoussé la fabrication : elle commence quand l'argent arrive, pas à la commande. On
 * compte jusqu'au jour où le client a indiqué sa référence s'il l'a fait : le temps que le vendeur vérifie n'est pas à sa charge.
 */
function retardDePaiement(order: OrderSnapshot, paye: Date): number {
  return isMobileMoney(order.paymentMethod) ? businessDaysBetween(madagascarTime(order.createdAt), madagascarTime(order.paymentDeclaredAt ?? paye)) : 0;
}

/** `jours` négatif : l'inverse d'`addBusinessDays`. */
function decaler(date: Date, jours: number): Date {
  if (jours >= 0) return addBusinessDays(date, jours);
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  for (let reste = -jours; reste > 0; ) {
    d.setDate(d.getDate() - 1);
    if (d.getDay() !== 0) reste--;
  }
  return d;
}

/**
 * Change le statut d'une commande, dans sa transaction. `order` est l'instantané lu avant : l'écriture est
 * conditionnée à ce statut, donc deux envois simultanés (double clic, deux onglets) ne passent pas tous les deux.
 * `false` : le statut a changé entre-temps, rien n'est modifié.
 */
export async function transitionOrder(tx: Tx, order: OrderSnapshot, next: { status: OrderStatus; trackingNumber: string | null }): Promise<boolean> {
  const now = new Date();
  const mobile = isMobileMoney(order.paymentMethod);
  const changed = next.status !== order.status;
  const recul = RANG[next.status] < RANG[order.status];
  const data: Prisma.OrderUpdateManyMutationInput = { status: next.status, trackingNumber: next.trackingNumber };
  let jours = 0;
  if (recul) {
    // Les dates des étapes défaites s'effacent ; l'argent remis au livreur n'est reçu qu'à la livraison.
    if (order.status === "DELIVERED") data.deliveredAt = null;
    if (RANG[next.status] < RANG.SHIPPED) data.shippedAt = null;
    if (next.status === "PENDING" || (order.status === "DELIVERED" && !mobile)) data.paidAt = null;
    // La date promise reprend sa place : sans cela, une seconde confirmation la repousserait deux fois.
    if (order.status === "PAID" && order.paidAt) jours = -retardDePaiement(order, order.paidAt);
  } else if (changed) {
    if ((next.status === "PAID" || (next.status === "DELIVERED" && !mobile)) && !order.paidAt) data.paidAt = now;
    if (next.status === "SHIPPED") data.shippedAt = now;
    if (next.status === "DELIVERED") data.deliveredAt = now;
    if (next.status === "PAID" && order.status === "PENDING") jours = retardDePaiement(order, now);
  }
  if (jours !== 0 && order.estimatedDelivery) data.estimatedDelivery = decaler(order.estimatedDelivery, jours);
  const { count } = await tx.order.updateMany({ where: { id: order.id, status: order.status }, data });
  if (count === 0) return false;
  if (jours !== 0) for (const { id, makeBy } of order.items) if (makeBy) await tx.orderItem.update({ where: { id }, data: { makeBy: decaler(makeBy, jours) } });
  // Annulation : le stock est rendu une seule fois, en entrant dans les commandes closes.
  if (!CLOSES.includes(order.status) && CLOSES.includes(next.status)) {
    const rendus = order.items.filter((i) => !nominatif(order.status, i));
    await releaseStock(tx, rendus.flatMap(({ productId, variantId, quantity }) => (productId ? [{ productId, variantId, quantity }] : [])));
  }
  return true;
}

type Lue = Prisma.OrderGetPayload<{ include: { items: true } }>;
type Regle = {
  de: readonly string[];
  vers: OrderStatus | ((o: Lue) => OrderStatus);
  /** Autre condition que le statut ; `false` : la page affichée n'est plus à jour. */
  si?: (o: Lue) => true | Exclude<Issue, "ok">;
  /** Retour en arrière : le client n'est pas prévenu. */
  silencieux?: true;
};

/** Ce que le vendeur peut faire d'une commande : cinq pas en avant, le retour d'un colis, et de quoi revenir sur un clic de trop. */
const GESTES = {
  payer: { de: ["PENDING"], vers: "PAID", si: (o) => isMobileMoney(o.paymentMethod) || "changed" },
  envoyer: {
    de: ["PENDING", "PAID"],
    vers: "SHIPPED",
    si: (o) => {
      const etat = etatVendeur(o);
      return etat === "emballer" || (etat === "fabriquer" ? "notReady" : "changed");
    },
  },
  livrer: { de: ["SHIPPED"], vers: "DELIVERED" },
  annuler: { de: ["PENDING", "PAID"], vers: "CANCELLED" },
  retour: { de: ["SHIPPED", "DELIVERED"], vers: "CANCELLED" },
  // Seulement si l'argent était arrivé : l'e-mail et le suivi annoncent une somme rendue.
  rembourser: { de: ["CANCELLED"], vers: "REFUNDED", si: (o) => o.paidAt !== null || "changed" },
  pasPayee: { de: ["PAID"], vers: "PENDING", si: (o) => (o.readyAt === null && o.items.every((i) => i.madeAt === null)) || "started", silencieux: true },
  pasPartie: { de: ["SHIPPED"], vers: (o) => (isMobileMoney(o.paymentMethod) ? "PAID" : "PENDING"), silencieux: true },
  pasLivree: { de: ["DELIVERED"], vers: "SHIPPED", silencieux: true },
  pasRemboursee: { de: ["REFUNDED"], vers: "CANCELLED", silencieux: true },
} satisfies Record<string, Regle>;
export type Geste = keyof typeof GESTES;

/** Issue d'un geste ; l'action serveur en fait un message. `changed` : la commande n'est plus où la page l'affichait. */
export type Issue = "ok" | "notFound" | "changed" | "notReady" | "started";

/**
 * Fait un geste sur une commande. `prevenir` reçoit l'ancien et le nouveau statut, une fois la transaction validée et
 * seulement pour un pas en avant : l'action serveur y branche l'e-mail au client.
 */
export async function avancer(
  db: Db,
  id: string,
  geste: Geste,
  { trackingNumber, prevenir }: { trackingNumber?: string | null; prevenir?: (from: string, to: OrderStatus) => void } = {},
): Promise<Issue> {
  const regle: Regle = GESTES[geste];
  const fait = await db.$transaction(async (tx) => {
    // La ligne d'abord : un objet coché ou un autre clic au même moment attend, et ce qu'on lit ensuite ne bouge plus.
    const { count } = await tx.order.updateMany({ where: { id }, data: { updatedAt: new Date() } });
    if (count === 0) return "notFound" as const;
    const order = await tx.order.findUniqueOrThrow({ where: { id }, include: { items: true } });
    if (!regle.de.includes(order.status)) return "changed" as const;
    const permis = regle.si?.(order) ?? true;
    if (permis !== true) return permis;
    const status = typeof regle.vers === "function" ? regle.vers(order) : regle.vers;
    const ecrit = await transitionOrder(tx, order, { status, trackingNumber: trackingNumber === undefined ? order.trackingNumber : trackingNumber });
    return ecrit ? { from: order.status, to: status } : ("changed" as const);
  });
  if (typeof fait === "string") return fait;
  if (!regle.silencieux) prevenir?.(fait.from, fait.to);
  return "ok";
}
