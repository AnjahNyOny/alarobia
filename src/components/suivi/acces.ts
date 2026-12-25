import "server-only";
import { notFound } from "next/navigation";
import { redirectTo } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { commandeVisible, type CommandeVisible } from "@/lib/order-access";

/**
 * La commande de la page, ou un refus. Celle d'un compte, ouverte sans être connecté (lien d'un e-mail), passe par la
 * connexion ; toute autre commande refusée est introuvable.
 */
export async function commandeOuRefus(id: string): Promise<CommandeVisible> {
  const order = await commandeVisible(id);
  if (order) return order;
  if (!(await getUser()) && (await db.order.count({ where: { id, userId: { not: null } } })) > 0) return redirectTo(`/login?next=${encodeURIComponent(`/order/${id}`)}`);
  notFound();
}
