import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { discountPercent, isNew, type CardProduct } from "@/lib/catalog";
import { formatPrice } from "@/lib/format";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { cn } from "@/lib/utils";
import { WishlistButton } from "./wishlist-button";

export function ProductCard({
  product: raw,
  currency,
  wished = false,
  priority = false,
  // Largeur réelle de la carte : deux colonnes sous 768 px, marges de la page (16 px, puis 24 px dès 640 px) et
  // espace entre colonnes (12 px, puis 20 px) déduits. À 390 px en densité 2, la carte affiche 346 pixels : le
  // navigateur prend la photo de 384 px au lieu de celle de 640 px (deux fois moins lourde).
  sizes = "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, (min-width: 640px) calc(50vw - 34px), calc(50vw - 22px)",
  cadre = "aspect-square rounded-[30px]",
  etiquetteCentree = false,
}: {
  product: CardProduct;
  currency: string;
  wished?: boolean;
  priority?: boolean;
  sizes?: string;
  /** Proportions et arrondis de la photo. */
  cadre?: string;
  /** Pour une photo au sommet rond, qui couperait une étiquette dans le coin. */
  etiquetteCentree?: boolean;
}) {
  const t = useTranslations("card");
  const locale = useLocale();
  const product = localize(raw, locale, PRODUCT_FIELDS);
  const image = product.images[0];
  const discount = discountPercent(product.priceCents, product.compareAtCents);
  const soldOut = product.stock === 0;

  const etiquette = soldOut
    ? { texte: t("soldOut"), fond: "bg-background" }
    : discount
      ? { texte: `−${discount} %`, fond: "bg-orange" }
      : isNew(product.createdAt)
        ? { texte: t("new"), fond: "bg-jaune" }
        : null;

  return (
    <article className="group relative">
      <div className="relative">
        <div className={cn("relative overflow-hidden bg-[#f0efea]", cadre)}>
          {image && <Image src={image.url} alt="" fill sizes={sizes} preload={priority} className={cn("object-cover", soldOut && "opacity-55")} />}
          {/* Une seule étiquette par carte, dans l'ordre d'importance pour l'acheteur. */}
          {etiquette && <span className={cn("absolute top-3 rounded-full px-2.5 py-1 text-xs font-bold text-foreground sm:px-3 sm:text-sm", etiquetteCentree ? "left-1/2 -translate-x-1/2" : "left-2.5 sm:left-3", etiquette.fond)}>{etiquette.texte}</span>}
        </div>
        <div className="absolute top-0 right-0 z-10 [&>button]:size-11">
          <WishlistButton productId={product.id} active={wished} name={product.name} />
        </div>
      </div>
      <div className="mt-3.5 text-[0.9375rem] leading-[1.35] lg:text-[1.0625rem]">
        <h3 className="font-bold">
          {/* Le lien couvre toute la carte ; le bouton favori reste au-dessus. */}
          <Link
            href={`/products/${product.slug}`}
            className="underline-offset-4 outline-none after:absolute after:inset-0 after:rounded-[30px] group-hover:underline focus-visible:shadow-none focus-visible:after:outline-3 focus-visible:after:outline-offset-3 focus-visible:after:outline-ring"
          >
            {product.name}
          </Link>
        </h3>
        <p className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
          <span className="whitespace-nowrap">{formatPrice(product.priceCents, currency, locale)}</span>
          {discount > 0 && (
            <s className="text-sm whitespace-nowrap text-muted-foreground">
              <span className="sr-only">{t("oldPrice")} </span>
              {formatPrice(product.compareAtCents!, currency, locale)}
            </s>
          )}
        </p>
      </div>
    </article>
  );
}
