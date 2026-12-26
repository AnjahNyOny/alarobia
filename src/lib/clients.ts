import type { Prisma } from "@prisma/client";
import type { Db } from "./db";
import { paymentState } from "./payment";

type Commande = { status: string; paymentMethod: string; paymentReference: string | null; totalCents: number };

export type Reste = { type: "verifier" } | { type: "attendre" } | { type: "recevoir"; montant: number } | null;
/** `paye` : argent reçu (une commande à la livraison compte une fois livrée). `moyenne` : par commande payée. `reste` : ce qui appelle le vendeur en premier. */
export type Bilan = { paye: number; moyenne: number | null; commandes: number; reste: Reste };

export function bilanClient(commandes: readonly Commande[]): Bilan {
  const etats = commandes.map((o) => ({ etat: paymentState(o), montant: o.totalCents }));
  const somme = (etat: string) => etats.reduce((n, o) => (o.etat === etat ? n + o.montant : n), 0);
  const a = (etat: string) => etats.filter((o) => o.etat === etat).length;
  const paye = somme("received");
  return {
    paye,
    moyenne: a("received") ? Math.round(paye / a("received")) : null,
    commandes: commandes.length,
    reste: a("declared") ? { type: "verifier" } : a("awaiting") ? { type: "attendre" } : a("onDelivery") ? { type: "recevoir", montant: somme("onDelivery") } : null,
  };
}

const OBJETS = 3;

/**
 * Comptes clients, les derniers à avoir commandé d'abord, puis ceux qui n'ont pas encore commandé, du plus récent au plus
 * ancien. La ville est celle de l'adresse enregistrée, sinon celle de la dernière commande ; pas celle d'un cadeau, qui part
 * chez quelqu'un d'autre.
 */
export async function listerClients(db: Db, { q, page: demandee, parPage }: { q: string; page: number; parPage: number }) {
  const texte: Prisma.StringFilter = { contains: q, mode: "insensitive" };
  const where: Prisma.UserWhereInput = {
    role: "CUSTOMER",
    ...(q && { OR: [{ name: texte }, { email: texte }, { address: { city: texte } }, { address: null, orders: { some: { gift: false, city: texte } } }] }),
  };
  const [total, avecCommande] = await Promise.all([db.user.count({ where }), db.user.count({ where: { AND: [where, { orders: { some: {} } }] } })]);
  const pages = Math.max(1, Math.ceil(total / parPage));
  const page = Math.min(Math.max(1, demandee), pages);
  const debut = (page - 1) * parPage;

  const ids: string[] = [];
  if (debut < avecCommande) {
    const rangs = await db.order.groupBy({ by: ["userId"], where: { user: { is: where } }, _max: { createdAt: true }, orderBy: [{ _max: { createdAt: "desc" } }, { userId: "asc" }], skip: debut, take: parPage });
    ids.push(...rangs.map((r) => r.userId!));
  }
  if (ids.length < parPage && debut + ids.length < total) {
    const sans = await db.user.findMany({ where: { AND: [where, { orders: { none: {} } }] }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: Math.max(0, debut - avecCommande), take: parPage - ids.length, select: { id: true } });
    ids.push(...sans.map((u) => u.id));
  }

  const comptes = await db.user.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      name: true,
      email: true,
      createdAt: true,
      address: { select: { city: true } },
      orders: {
        orderBy: { createdAt: "desc" },
        select: { status: true, paymentMethod: true, paymentReference: true, totalCents: true, gift: true, city: true, items: { where: { imageUrl: { not: null } }, orderBy: { id: "asc" }, take: OBJETS, select: { id: true, imageUrl: true, customization: true } } },
      },
    },
  });
  const parId = new Map(comptes.map((c) => [c.id, c]));
  const clients = ids.flatMap((id) => {
    const c = parId.get(id);
    if (!c) return [];
    return [{ id, name: c.name, email: c.email, createdAt: c.createdAt, ville: c.address?.city || c.orders.find((o) => !o.gift && o.city)?.city || null, objets: c.orders.flatMap((o) => o.items).slice(0, OBJETS), bilan: bilanClient(c.orders) }];
  });
  return { clients, total, page, pages };
}
