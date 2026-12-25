import type { Prisma } from "@prisma/client";
import { formatDate, formatPrice } from "./format";
import { shippingCost } from "./pricing";
import { estimateDelivery, zoneName, type DeliveryDelay } from "./shipping";

/** Ce que la fiche d'un produit calcule pour s'afficher. Lu par le serveur seulement. */

/** Tout ce que la page lit d'un produit. */
export const ficheInclude = {
  category: { include: { translations: true } },
  translations: true,
  images: { orderBy: { position: "asc" } },
  variants: { orderBy: { position: "asc" }, select: { id: true, label: true, color: true, stock: true } },
  printAreas: true,
  reviews: { where: { status: "PUBLISHED" }, orderBy: { createdAt: "desc" }, include: { user: { select: { name: true } } } },
} satisfies Prisma.ProductInclude;

export type ProduitFiche = Prisma.ProductGetPayload<{ include: typeof ficheInclude }>;

type ZoneTarifee = DeliveryDelay & { id: string; name: string; nameEn: string; nameMg: string; priceCents: number };

/** `prix` : `null` quand la livraison est offerte. */
export type LivraisonZone = { id: string; nom: string; jour: string; prix: string | null };

/** Jour de livraison au plus tard et prix, zone par zone, pour un article commandé `aujourdhui` (date du calendrier malgache). */
export function livraisons(zones: readonly ZoneTarifee[], { aujourdhui, prixCents, seuilCents, currency, locale }: { aujourdhui: Date; prixCents: number; seuilCents: number; currency: string; locale: string }): LivraisonZone[] {
  return zones.map((zone) => {
    const cout = shippingCost(zone, prixCents, seuilCents);
    return { id: zone.id, nom: zoneName(zone, locale), jour: formatDate(estimateDelivery(aujourdhui, zone), locale, "weekday"), prix: cout === 0 ? null : formatPrice(cout, currency, locale) };
  });
}

/** Chasse moyenne d'une lettre de titre (`display`), en part du corps, arrondie vers le haut. */
const CHASSE = 0.47;
/** Largeur de la colonne du titre, en `cqw`. */
const COLONNE = { ordinateur: 43, telephone: 89 };

/** Corps du titre en `cqw`, selon la longueur du nom : le plus long mot tient toujours sur une ligne, jusqu'à une vingtaine de lettres. */
export function tailleTitre(nom: string) {
  const [ordinateur, telephone] = nom.length <= 24 ? [7.2, 14.3] : nom.length <= 44 ? [5.9, 12.3] : [4.4, 10.3];
  const mot = Math.max(1, ...nom.split(/\s+/).map((m) => m.length));
  const borne = (taille: number, colonne: number) => Number(Math.max(taille / 2, Math.min(taille, colonne / (CHASSE * mot))).toFixed(2));
  return { ordinateur: borne(ordinateur, COLONNE.ordinateur), telephone: borne(telephone, COLONNE.telephone) };
}
