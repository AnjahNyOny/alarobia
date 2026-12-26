import { getTranslations } from "next-intl/server";
import { lien, SECTION_COMPTE, TITRE_COMPTE } from "@/components/account/styles";
import { grandBouton, Section } from "@/components/home/section";
import { ProductCard } from "@/components/store/product-card";
import { Link } from "@/i18n/navigation";
import { requireUser } from "@/lib/auth";
import { cardInclude } from "@/lib/catalog";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

export default async function WishlistPage() {
  const user = await requireUser("/account/wishlist");
  const [items, { currency }, t] = await Promise.all([
    db.wishlistItem.findMany({ where: { userId: user.id, product: { status: "ACTIVE" } }, orderBy: { createdAt: "desc" }, include: { product: { include: cardInclude } } }),
    getSettings(),
    getTranslations("account"),
  ]);
  return (
    <Section fond="bg-white" className={`${SECTION_COMPTE} pt-5 lg:pt-8`}>
      <Link href="/account" className={lien}>
        {t("back")}
      </Link>
      <h2 className={`${TITRE_COMPTE} mt-5 lg:mt-8`}>{t("wishlistTitle")}</h2>
      {items.length === 0 ? (
        <div className="mt-5 text-[1.0625rem] lg:text-lg">
          <p className="font-bold">{t("wishlistEmptyTitle")}</p>
          <p className="mt-1">{t("wishlistEmptyText")}</p>
          <Link href="/products" className={grandBouton(undefined, "mt-6")}>
            {t("ordersEmptyCta")}
          </Link>
        </div>
      ) : (
        <div className="mt-7 grid grid-cols-2 gap-x-3 gap-y-9 sm:gap-x-5 md:grid-cols-3 lg:mt-10 lg:grid-cols-4">
          {items.map(({ product }) => (
            <ProductCard key={product.id} product={product} currency={currency} wished />
          ))}
        </div>
      )}
    </Section>
  );
}
