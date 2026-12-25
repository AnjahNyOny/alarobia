import type { ShippingZone, StoreSettings } from "@prisma/client";
import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { BuyBox, CustomizerShell, Stage } from "@/components/customizer/lazy";
// Déclarations des écritures de la personnalisation, importées ici et pas seulement par son code chargé à la demande :
// Next les range alors dans la feuille de la page, écrite dans le HTML (`inlineCss`). Sinon elles arrivaient dans une
// feuille à part, à télécharger avant le premier affichage (2 s de plus en 3G lente). Les fichiers des polices, eux,
// ne sont toujours téléchargés que lorsqu'un texte les utilise. Contrôlé par e2e/performance.spec.ts.
import "@/components/customizer/fonts";
import { Stars } from "@/components/store/stars";
import { Link } from "@/i18n/navigation";
import { discountPercent, ratingOf } from "@/lib/catalog";
import { cleanText, graphemes, type CustomizerOptions } from "@/lib/customization";
import type { ProduitFiche } from "@/lib/fiche";
import { formatDate, formatPrice } from "@/lib/format";
import { shippingCost } from "@/lib/pricing";
import { estimateDelivery, madagascarTime, zoneName } from "@/lib/shipping";
import { Conditions } from "./conditions";

/** Haut de la fiche d'un produit personnalisable : l'outil de personnalisation et l'achat. `perso` : prénom reçu dans l'adresse. */
export function HautPersonnalisable({ product, category, custom, perso, settings, zones, note, favori }: { product: ProduitFiche; category: { slug: string; name: string }; custom: CustomizerOptions; perso: string; settings: StoreSettings; zones: ShippingZone[]; note: string; favori: ReactNode }) {
  const locale = useLocale();
  const t = useTranslations("product");
  const tc = useTranslations("card");
  const td = useTranslations("delivery");
  const { currency } = settings;
  const price = (cents: number) => formatPrice(cents, currency, locale);
  const rating = ratingOf(product.reviews);
  const discount = discountPercent(product.priceCents, product.compareAtCents);
  const today = madagascarTime();
  // Prénom écrit sur la démonstration de l'accueil (« ?perso=Anjah ») : coupé à la longueur que le produit accepte.
  const initialText = graphemes(cleanText(perso)).slice(0, custom.textMax).join("");

  return (
    <div className="container-page pt-6 md:pt-10">
      <nav aria-label={t("crumb")} className="text-sm">
        <Link href={`/products?category=${category.slug}`} className="text-muted-foreground underline underline-offset-4 hover:text-foreground">
          {category.name}
        </Link>
      </nav>

      {/* La colonne de photos et le bloc d'achat partagent le dessin en cours. */}
      <CustomizerShell options={custom} initialText={initialText}>
        <div className="mt-5 grid gap-8 lg:grid-cols-[1.2fr_1fr] lg:gap-12">
          <Stage images={product.images.map((i) => i.url)} name={product.name} />

          <div className="min-w-0">
            <div className="in-data-[custom-mode=custom]:max-lg:flex in-data-[custom-mode=custom]:max-lg:items-baseline in-data-[custom-mode=custom]:max-lg:justify-between in-data-[custom-mode=custom]:max-lg:gap-3">
              <h1 className="display text-4xl sm:text-5xl in-data-[custom-mode=custom]:max-lg:text-xl in-data-[custom-mode=custom]:max-lg:leading-tight">{product.name}</h1>
              {product.tagline && <p className="mt-3 text-lg text-muted-foreground in-data-[custom-mode=custom]:max-lg:hidden">{product.tagline}</p>}

              <p className="mt-6 flex flex-wrap items-baseline gap-x-3 gap-y-1 tabular-nums in-data-[custom-mode=custom]:max-lg:mt-0 in-data-[custom-mode=custom]:max-lg:shrink-0">
                <span className={`display text-5xl tracking-[-0.02em] sm:text-6xl in-data-[custom-mode=custom]:max-lg:text-xl ${discount ? "text-sale" : ""}`}>{price(product.priceCents)}</span>
                {discount > 0 && (
                  <>
                    <s className="text-lg text-muted-foreground in-data-[custom-mode=custom]:max-lg:hidden">
                      <span className="sr-only">{tc("oldPrice")} </span>
                      {price(product.compareAtCents!)}
                    </s>
                    <span className="tag self-center bg-sale text-sm font-semibold text-white in-data-[custom-mode=custom]:max-lg:hidden">−{discount} %</span>
                  </>
                )}
              </p>
            </div>
            <p className="mt-1.5 text-sm text-muted-foreground in-data-[custom-mode=custom]:max-lg:hidden">{t("taxes")}</p>

            {rating.count > 0 && (
              <a href="#avis" className="mt-4 inline-flex items-center gap-2 text-sm in-data-[custom-mode=custom]:max-lg:hidden">
                <Stars value={rating.average} />
                <span className="underline underline-offset-4">{note}</span>
              </a>
            )}

            <div className="mt-6 in-data-[custom-mode=custom]:max-lg:mt-3">
              <BuyBox
                productId={product.id}
                stock={product.stock}
                variants={product.variants}
                priceCents={product.priceCents}
                currency={currency}
                surcharge={`+ ${price(custom.surchargeCents)}`}
                total={price(product.priceCents + custom.surchargeCents)}
              >
                {favori}
              </BuyBox>
            </div>

            {/* L'élément propre à cette page : quel jour le colis arrive, zone par zone, pour une commande passée maintenant. */}
            <section aria-labelledby="livraison-titre" className="mt-8 rounded-sm border-2 border-foreground">
              <div className="px-4 pt-4 sm:px-5">
                <h2 id="livraison-titre" className="display-sm text-2xl">
                  {t("deliveryTitle")}
                </h2>
                {zones.length > 0 && <p className="mt-1 text-muted-foreground">{t("deliveryLead")}</p>}
              </div>
              {zones.length > 0 && (
                <ul className="mt-3 border-t">
                  {zones.map((zone) => {
                    const cost = shippingCost(zone, product.priceCents, settings.freeShippingThresholdCents);
                    return (
                      <li key={zone.id} className="flex items-baseline justify-between gap-4 border-b px-4 py-3 sm:px-5">
                        <div className="min-w-0">
                          <p className="display-sm text-xl first-letter:uppercase">{formatDate(estimateDelivery(today, zone), locale, "weekday")}</p>
                          <p className="text-sm text-muted-foreground">{zoneName(zone, locale)}</p>
                        </div>
                        <p className="shrink-0 font-medium tabular-nums">{cost === 0 ? td("free") : price(cost)}</p>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="grid gap-1 px-4 py-4 text-sm text-muted-foreground sm:px-5">
                <Conditions settings={settings} seuil={settings.freeShippingThresholdCents > 0 && product.priceCents < settings.freeShippingThresholdCents ? price(settings.freeShippingThresholdCents) : null} />
              </div>
            </section>
          </div>
        </div>
      </CustomizerShell>
    </div>
  );
}
