import "server-only";
import { cache } from "react";
import { getUser } from "./auth";
import { db } from "./db";

/**
 * Une commande que le visiteur a le droit de voir, avec ses articles ; `null` sinon. Celle d'un compte n'appartient qu'à ce
 * compte (et au vendeur) ; celle d'un invité se retrouve par son lien, dont l'identifiant ne se devine pas.
 */
export const commandeVisible = cache(async (id: string) => {
  const [order, user] = await Promise.all([db.order.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } } } }), getUser()]);
  if (!order || (order.userId && order.userId !== user?.id && user?.role !== "ADMIN")) return null;
  return order;
});

export type CommandeVisible = NonNullable<Awaited<ReturnType<typeof commandeVisible>>>;
