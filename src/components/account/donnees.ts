import "server-only";
import { cache } from "react";
import { getLocale } from "next-intl/server";
import { visibleProductWhere } from "@/lib/catalog";
import { creationsDuClient } from "@/lib/compte";
import { db } from "@/lib/db";
import { localize } from "@/lib/localize";

/** Commandes d'un client, la plus récente d'abord. Lues une seule fois par page : la navigation et l'accueil du compte s'en servent. */
export const commandesDe = cache((userId: string) => db.order.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { items: { orderBy: { id: "asc" } } } }));

/** Ses créations, avec le lien vers la fiche quand l'objet est encore en vente. */
export async function creationsDe(userId: string) {
  const creations = creationsDuClient(await commandesDe(userId));
  const ids = creations.flatMap((c) => c.productId ?? []);
  const [produits, locale] = await Promise.all([
    ids.length ? db.product.findMany({ where: { AND: [visibleProductWhere(), { id: { in: ids } }] }, select: { id: true, slug: true, name: true, translations: true } }) : [],
    getLocale(),
  ]);
  return creations.map(({ productId, titre, objet, ...c }) => {
    const produit = produits.find((p) => p.id === productId);
    // La commande garde le nom français du produit ; en vente, il s'écrit dans la langue du visiteur.
    const nom = produit && localize(produit, locale, ["name"]).name;
    return { ...c, titre: objet === null ? (nom ?? titre) : titre, objet: objet && (nom ?? objet), slug: produit?.slug ?? null };
  });
}
