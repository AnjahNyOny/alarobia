import { BadgeCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { ProductCard } from "@/components/store/product-card";
import { ReviewForm } from "@/components/store/review-form";
import { Stars } from "@/components/store/stars";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { ratingOf, type CardProduct } from "@/lib/catalog";
import type { ProduitFiche } from "@/lib/fiche";
import { formatMoment } from "@/lib/format";
import { cn } from "@/lib/utils";

const TITRE = "display text-[2.5rem] lg:text-[3.5rem]";

type Props = {
  /** Classes de largeur et de marges, pour s'aligner sur le haut de la page. */
  cadre: string;
  /** Description et caractéristiques : L'établi les montre déjà dans sa bande jaune. */
  descriptif?: boolean;
  product: ProduitFiche;
  /** Note moyenne, écrite dans la langue. */
  average: string;
  related: CardProduct[];
  currency: string;
  wished: Set<string>;
  connecte: boolean;
  mine?: { rating: number; comment: string };
  purchased: boolean;
  /** Auteurs d'avis qui ont acheté le produit. */
  buyers: Set<string | null>;
};

/** Le reste de la fiche, le même pour tous les produits : description, caractéristiques, avis, même rayon. */
export function Suite({ cadre, descriptif = true, product, average, related, currency, wished, connecte, mine, purchased, buyers }: Props) {
  const locale = useLocale();
  const t = useTranslations("product");
  const tc = useTranslations("card");
  const rating = ratingOf(product.reviews);
  const details = product.details.split("\n").filter(Boolean);
  return (
    // `data-entete` vide : le pied noir touche la page (globals.css).
    <div data-entete="" className={cn(cadre, "grid grid-cols-[minmax(0,1fr)] gap-16 py-14 lg:gap-28 lg:py-24")}>
      {descriptif && (
      <div className="grid gap-12 lg:grid-cols-2 lg:gap-15">
        <section aria-labelledby="description-titre" className="min-w-0">
          <h2 id="description-titre" className={TITRE}>
            {t("description")}
          </h2>
          <p className="mt-6 max-w-[56ch] text-[1.1875rem] leading-relaxed">{product.description}</p>
        </section>
        {details.length > 0 && (
          <section aria-labelledby="details-titre" className="min-w-0">
            <h2 id="details-titre" className={TITRE}>
              {t("details")}
            </h2>
            <ul className="mt-6 grid gap-3 text-[1.1875rem]">
              {details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <p className="mt-5 text-[0.9375rem] text-muted-foreground">{t("sku", { sku: product.sku })}</p>
          </section>
        )}
      </div>
      )}

      <section id="avis" aria-labelledby="avis-titre" className="grid scroll-mt-24 gap-12 lg:grid-cols-2 lg:gap-15">
        <div className="min-w-0 lg:max-w-110">
          <h2 id="avis-titre" className={TITRE}>
            {t("reviewsTitle")}
          </h2>
          {rating.count > 0 ? (
            <div className="mt-6">
              <p className="flex items-baseline gap-2.5">
                <span className="display text-[5.5rem] tabular-nums">{average}</span>
                <span className="text-[1.1875rem]">{t("outOf")}</span>
              </p>
              <p className="mt-3 flex items-center gap-2">
                <Stars value={rating.average} /> {tc("reviews", { count: rating.count })}
              </p>
              <ul className="mt-6 grid gap-2" aria-label={t("breakdown")}>
                {[5, 4, 3, 2, 1].map((n) => {
                  const c = product.reviews.filter((r) => r.rating === n).length;
                  return (
                    <li key={n} className="flex items-center gap-3 text-[0.9375rem] tabular-nums">
                      <span className="w-3">{n}</span>
                      <span className="h-3 flex-1 overflow-hidden rounded-full bg-muted">
                        <span className="block h-full rounded-full bg-jaune" style={{ width: `${(c / rating.count) * 100}%` }} />
                      </span>
                      <span className="w-4 text-right">{c}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : (
            <p className="mt-6 text-[1.1875rem]">{t("none")}</p>
          )}

          <div className="mt-10">
            {connecte ? (
              <ReviewForm productId={product.id} initial={mine && { rating: mine.rating, comment: mine.comment }} />
            ) : (
              <Link href={`/login?next=/products/${product.slug}`} className={buttonVariants({ variant: "outline", size: "xl", className: "h-auto min-h-12 border-2 border-foreground py-2 text-center whitespace-normal" })}>
                {t("login")}
              </Link>
            )}
            {connecte && !purchased && !mine && <p className="mt-4 text-[0.9375rem] text-muted-foreground">{t("notBought")}</p>}
          </div>
        </div>

        {rating.count > 0 && (
          <ul className="grid min-w-0 content-start gap-10">
            {product.reviews.map((r) => (
              <li key={r.id}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="text-lg font-bold">{r.user.name}</span>
                  <Stars value={r.rating} />
                  {buyers.has(r.userId) && (
                    <span className="inline-flex items-center gap-1 text-[0.9375rem] text-success">
                      <BadgeCheck className="size-4" aria-hidden /> {t("verified")}
                    </span>
                  )}
                </div>
                <p className="mt-2 max-w-[56ch] text-lg leading-relaxed break-words">{r.comment}</p>
                <time dateTime={r.createdAt.toISOString()} className="mt-1 block text-[0.9375rem] text-muted-foreground">
                  {formatMoment(r.createdAt, locale)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>

      {related.length > 0 && (
        <section aria-labelledby="rayon-titre">
          <h2 id="rayon-titre" className={TITRE}>
            {t("related")}
          </h2>
          <div className="mt-8 grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} currency={currency} wished={wished.has(p.id)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
