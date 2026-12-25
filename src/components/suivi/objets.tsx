import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Photo } from "@/components/account/photo";
import { tailles } from "@/components/home/section";
import { CustomSummary } from "@/components/store/custom-summary";
import { decrireArticle } from "@/lib/etabli/commande";
import { formatPrice } from "@/lib/format";
import type { CommandeVisible } from "@/lib/order-access";
import { formatDe } from "@/lib/suivi";
import { stockColorName, variantLine } from "@/lib/variant-choice";

/** Ce qu'il y a dans la commande, tel que le client l'a voulu : une rangée qui défile sur téléphone. */
export function Objets({ order, currency }: { order: CommandeVisible; currency: string }) {
  const t = useTranslations("order");
  const tk = useTranslations("cart");
  const colorName = useTranslations("customizer.colors");
  const locale = useLocale();
  const price = (cents: number) => formatPrice(cents, currency, locale);
  const sizes = tailles(280, "225px");
  return (
    // tabIndex : la rangée défile aussi au clavier.
    <div role="region" aria-label={t("items")} tabIndex={0} className="relative -mx-4 overflow-x-auto px-4 py-1.5 focus-visible:outline-offset-[-3px] focus-visible:shadow-none sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0">
      <ul className="flex w-max gap-6.5 lg:w-auto lg:flex-wrap lg:gap-x-[3.4cqw] lg:gap-y-12">
        {order.items.map((item) => {
          const custom = decrireArticle(item.customization);
          const variante = variantLine(tk, item.variantLabel, stockColorName(item.variantColor, colorName));
          return (
            <li key={item.id} className="w-56 shrink-0 text-center leading-snug lg:w-[19.44cqw]">
              {item.imageUrl && formatDe(item.customization) === 2 ? (
                <Image src={item.imageUrl} alt="" width={600} height={600} sizes={sizes} className="aspect-square w-full object-contain object-bottom" />
              ) : (
                <Photo src={item.imageUrl} sizes={sizes} className="rounded-[28px]" />
              )}
              <b className="mt-3 block text-[1.0625rem] font-bold break-words">{item.name}</b>
              {variante && <p className="mt-1">{variante}</p>}
              {custom && <CustomSummary custom={custom} className="mt-1 text-base text-foreground" />}
              <p className="mt-1 tabular-nums">{item.quantity > 1 ? `${item.quantity} × ${price(item.priceCents)}` : price(item.priceCents)}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
