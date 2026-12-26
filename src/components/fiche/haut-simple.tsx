import type { ShippingZone, StoreSettings } from "@prisma/client";
import type { CSSProperties, ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AddToCart } from "@/components/store/add-to-cart";
import { Stars } from "@/components/store/stars";
import { Link } from "@/i18n/navigation";
import { discountPercent, ratingOf } from "@/lib/catalog";
import { livraisons, tailleTitre, type ProduitFiche } from "@/lib/fiche";
import { formatPrice } from "@/lib/format";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { Conditions } from "./conditions";
import { Livraison } from "./livraison";
import { Photos } from "./photos";

/** Sur le jaune, le gris et le rouge du site n'ont pas assez de contraste : ils foncent. */
const ENCRES = { "--muted-foreground": "#3d3d3d", "--destructive": "#8a1a13" } as CSSProperties;

/** Tailles à choisir : pastilles, la choisie en noir. */
const TAILLES = "[&_input[name=taille]+span]:min-w-12 [&_input[name=taille]+span]:rounded-full [&_input[name=taille]+span]:border-2 [&_input[name=taille]:enabled+span]:border-foreground [&_input[name=taille]:checked+span]:bg-foreground [&_input[name=taille]:checked+span]:text-background";

/** Haut de la fiche d'un produit qu'on ne personnalise pas : l'objet en grand, son prix, et le jour où il arrive. */
export function HautSimple({ product, category, settings, zones, note, favori }: { product: ProduitFiche; category: { slug: string; name: string }; settings: StoreSettings; zones: ShippingZone[]; note: string; favori: ReactNode }) {
  const locale = useLocale();
  const t = useTranslations("product");
  const tc = useTranslations("card");
  const tf = useTranslations("fiche");
  const { currency, freeShippingThresholdCents: seuilCents } = settings;
  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const rating = ratingOf(product.reviews);
  const discount = discountPercent(product.priceCents, product.compareAtCents);
  const photos = product.images.map((i) => i.url);
  const taille = tailleTitre(product.name);
  // Un article épuisé ne part pas : aucun jour de livraison à promettre.
  const arrivees = product.stock > 0 ? livraisons(zones, { aujourdhui: madagascarTime(), prixCents: product.priceCents, seuilCents, currency, locale }) : [];

  return (
    <section data-entete="jaune" aria-labelledby="produit-titre" className="relative -mt-16 overflow-hidden bg-jaune pt-16 lg:-mt-21 lg:pt-0" style={ENCRES}>
      {photos.length > 0 && <Photos images={photos} name={product.name} className="lg:absolute lg:top-21 lg:right-0 lg:bottom-0 lg:left-1/2" />}
      <div className="@container mx-auto w-full max-w-[1440px] lg:min-h-[min(62.5vw,900px)]">
        <div className="px-4 pt-5 pb-11 sm:px-6 lg:w-1/2 lg:px-10 lg:pt-28 lg:pb-14">
          <nav aria-label={t("crumb")}>
            <Link href={`/products?category=${category.slug}`} className="inline-flex min-h-11 items-center underline underline-offset-4 hover:decoration-2">
              {category.name}
            </Link>
          </nav>
          <h1 id="produit-titre" className="display mt-1.5 text-[length:min(var(--tel),5.5rem)] break-words lg:text-(length:--pc)" style={{ "--tel": `${taille.telephone}cqw`, "--pc": `${taille.ordinateur}cqw` } as CSSProperties}>
            {product.name}
          </h1>
          {product.tagline && <p className="mt-6 max-w-110 text-[1.1875rem]">{product.tagline}</p>}
          {rating.count > 0 && (
            <a href="#avis" className="mt-1 inline-flex min-h-11 items-center gap-2 text-[0.9375rem]">
              <Stars value={rating.average} />
              <span className="underline underline-offset-4">{note}</span>
            </a>
          )}

          <div className="mt-5 flex items-center justify-between gap-4 sm:justify-start sm:gap-6">
            <p className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums">
              <span className="text-[2.375rem] leading-tight font-extrabold tracking-[-0.03em] whitespace-nowrap">{prix(product.priceCents)}</span>
              {discount > 0 && (
                <>
                  <s className="text-lg whitespace-nowrap">
                    <span className="sr-only">{tc("oldPrice")} </span>
                    {prix(product.compareAtCents!)}
                  </s>
                  <span className="self-center rounded-full bg-orange px-3 py-1 text-[0.9375rem] font-bold whitespace-nowrap">−{discount} %</span>
                </>
              )}
            </p>
            <div className="shrink-0 [&>button]:border-2 [&>button]:border-foreground [&>button]:bg-transparent [&>button:hover]:bg-white">{favori}</div>
          </div>
          <p className="mt-1 text-[0.9375rem]">{t("taxes")}</p>

          <AddToCart productId={product.id} stock={product.stock} variants={product.variants} priceCents={product.priceCents} currency={currency} className={cn("mt-5 max-w-130", TAILLES)} />

          <section aria-label={t("deliveryTitle")} className="mt-6.5 max-w-115">
            {arrivees.length > 0 && (
              <Livraison ou={tf("ou")} zones={arrivees.map((z) => ({ id: z.id, nom: z.nom, arrivee: tf("chezVous", { jour: z.jour }), livraison: z.prix ? tf("livraison", { prix: z.prix }) : tf("offerte") }))} />
            )}
            <div className="mt-5 grid gap-1 text-[0.9375rem]">
              <Conditions settings={settings} seuil={seuilCents > 0 && product.priceCents < seuilCents ? prix(seuilCents) : null} />
            </div>
          </section>
        </div>
      </div>
    </section>
  );
}
