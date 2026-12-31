import type { ShippingZone, StoreSettings } from "@prisma/client";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { FicheEtabli } from "@/components/etabli/fiche";
import { Stars } from "@/components/store/stars";
import { Link } from "@/i18n/navigation";
import { ratingOf } from "@/lib/catalog";
import type { Reprise } from "@/lib/etabli/atelier";
import type { ProduitEtabli } from "@/lib/etabli/produit";
import type { ProduitFiche } from "@/lib/fiche";
import { shippingCost } from "@/lib/pricing";
import { madagascarTime } from "@/lib/shipping";

type Props = {
  product: ProduitFiche;
  category: { slug: string; name: string };
  etabli: ProduitEtabli;
  /** Tous les objets personnalisables en vente, celui-ci compris. */
  produits: ProduitEtabli[];
  /** Prénom, idée et couleur de l'objet reçus dans l'adresse. */
  perso: string;
  idee: string;
  couleur: string;
  /** Personnalisation du panier à rouvrir, et son contenu si elle y est toujours. */
  creation: string;
  reprise: Reprise | null;
  settings: StoreSettings;
  zones: ShippingZone[];
  note: string;
  favori: ReactNode;
};

/** Haut de la fiche d'un produit personnalisable : L'établi, puis la description et la date dans la bande jaune. */
export function HautPersonnalisable({ product, category, etabli, produits, perso, idee, couleur, creation, reprise, settings, zones, note, favori }: Props) {
  const t = useTranslations("product");
  const details = product.details.split("\n").filter(Boolean);
  const rating = ratingOf(product.reviews);
  const [zone] = zones;
  return (
    <FicheEtabli
      produit={etabli}
      produits={produits}
      perso={perso}
      idee={idee}
      couleur={couleur}
      creation={creation}
      reprise={reprise}
      currency={settings.currency}
      aujourdhui={madagascarTime()}
      zone={zone}
      fraisCents={zone ? shippingCost(zone, product.priceCents, settings.freeShippingThresholdCents) : 0}
      contact={settings.contactEmail}
      description={product.description}
    >
      {details.length > 0 && (
        <ul className="mt-5 max-w-[30rem] list-disc pl-5">
          {details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-base">
        {t("sku", { sku: product.sku })}{" "}
        <Link href={`/products?category=${category.slug}`} className="underline underline-offset-4">
          {category.name}
        </Link>
      </p>
      <div className="mt-5 flex flex-wrap items-center gap-4">
        {favori}
        {rating.count > 0 && (
          <a href="#avis" className="inline-flex min-h-11 items-center gap-2 text-base">
            <Stars value={rating.average} />
            <span className="underline underline-offset-4">{note}</span>
          </a>
        )}
      </div>
    </FicheEtabli>
  );
}
