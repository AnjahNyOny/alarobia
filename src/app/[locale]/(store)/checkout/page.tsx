import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Visuel } from "@/components/panier/visuel";
import { CheckoutForm } from "@/components/store/checkout-form";
import { Link } from "@/i18n/navigation";
import { redirectTo } from "@/i18n/server";
import { getUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { adresseCourte } from "@/lib/commande";
import { prenomDe } from "@/lib/compte";
import { db } from "@/lib/db";
import { datePromise, joursDeFabrication, plusLong } from "@/lib/fabrication";
import { formatDate, formatPrice } from "@/lib/format";
import { quiRetient } from "@/lib/panier";
import { availablePaymentMethods } from "@/lib/payment";
import { shippingCost } from "@/lib/pricing";
import { getSettings } from "@/lib/settings";
import { madagascarTime, zoneName } from "@/lib/shipping";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("checkout");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Le récapitulatif colle en haut de l'écran s'il y tient (sa hauteur dépend du nombre de lignes), sinon en bas. */
const colle = (lignes: number) => {
  const HAUT = { court: "[@media(min-height:50rem)]:lg:top-8 [@media(min-height:50rem)]:lg:bottom-auto [@media(min-height:50rem)]:lg:mt-0", long: "[@media(min-height:62rem)]:lg:top-8 [@media(min-height:62rem)]:lg:bottom-auto [@media(min-height:62rem)]:lg:mt-0" };
  return `lg:mt-auto lg:bottom-6 ${lignes <= 3 ? HAUT.court : lignes <= 5 ? HAUT.long : ""}`;
};

const TITRE = "display text-[clamp(2.5rem,13.85cqw,6rem)] lg:text-[7.2cqw]";

export default async function CheckoutPage() {
  const [cart, settings, user] = await Promise.all([getCart(), getSettings(), getUser()]);
  if (cart.lines.length === 0 || cart.lines.some((l) => l.insufficientStock)) return redirectTo("/cart");
  const [address, zones, locale, t, td, tk] = await Promise.all([
    user ? db.address.findUnique({ where: { userId: user.id } }) : null,
    db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
    getLocale(),
    getTranslations("checkout"),
    getTranslations("delivery"),
    getTranslations("cart"),
  ]);

  if (zones.length === 0)
    return (
      <section data-entete="blanc" className="@container mx-auto w-full max-w-[1440px] px-4 pt-4 pb-20 sm:px-6 lg:px-10 lg:pt-12">
        <h1 className={TITRE}>{t("title")}</h1>
        <p className="mt-6 max-w-prose text-lg wrap-anywhere">{td("none", { email: settings.contactEmail })}</p>
      </section>
    );

  const prix = (cents: number) => formatPrice(cents, settings.currency, locale);
  const base = cart.subtotalCents - cart.discountCents;
  const aujourdhui = madagascarTime();
  const lignes = cart.lines.map((l) => ({ ...l, fabrication: joursDeFabrication(l.product, l.customization) }));
  const retient = quiRetient(lignes);
  const adresse = address && adresseCourte(address);

  return (
    <CheckoutForm
      zones={zones.map((zone) => ({
        id: zone.id,
        name: zoneName(zone, locale),
        // Écrite ici, côté serveur : le navigateur du client peut être dans un autre fuseau.
        date: formatDate(datePromise(aujourdhui, lignes, zone), locale, "weekday"),
        costCents: shippingCost(zone, base, settings.freeShippingThresholdCents),
      }))}
      paymentMethods={availablePaymentMethods(settings)}
      currency={settings.currency}
      baseCents={base}
      aFabriquer={plusLong(lignes) !== null}
      defaults={{ email: user?.email, fullName: address?.fullName ?? user?.name, phone: address?.phone ?? user?.phone, district: adresse?.quartier, line2: adresse?.repere, senderName: user && prenomDe(user.name), senderPhone: address?.phone ?? user?.phone }}
      colle={colle(lignes.length + (cart.promo ? 1 : 0))}
      haut={
        <>
          <h1 className={TITRE}>{t("title")}</h1>
          {!user && (
            <p className="mt-4 max-w-150 lg:mt-6 lg:text-[1.0625rem]">
              {t.rich("guest", {
                link: (texte) => (
                  <Link href="/login?next=/checkout" className="font-[650] underline underline-offset-4 hover:decoration-2">
                    {texte}
                  </Link>
                ),
              })}
            </p>
          )}
        </>
      }
      articles={
        <>
          <ul>
            {lignes.map((l) => (
              <li key={l.key} className="grid grid-cols-[70px_minmax(0,1fr)_auto] items-center gap-4 py-1.5 text-[1.0625rem] max-[359px]:grid-cols-[52px_minmax(0,1fr)_auto] max-[359px]:gap-3">
                <Visuel image={l.image} format={l.customization?.format} sizes="70px" />
                <span className="leading-snug wrap-anywhere">
                  {l.fullName}
                  {l.quantity > 1 && <span className="whitespace-nowrap"> × {l.quantity}</span>}
                </span>
                <b className="font-bold whitespace-nowrap tabular-nums">{prix(l.lineTotalCents)}</b>
              </li>
            ))}
          </ul>
          {cart.promo && (
            <p className="flex justify-between gap-4 pt-4 text-[1.0625rem]">
              <span className="wrap-anywhere">{tk("discountCode", { code: cart.promo.code })}</span>
              <b className="font-bold whitespace-nowrap tabular-nums">−{prix(cart.discountCents)}</b>
            </p>
          )}
        </>
      }
      notes={
        <>
          {retient &&
            (retient.fabrication.minDays === retient.fabrication.maxDays
              ? t("holds", { name: retient.displayName, days: retient.fabrication.maxDays })
              : t("holdsRange", { name: retient.displayName, min: retient.fabrication.minDays, max: retient.fabrication.maxDays }))}{" "}
          {lignes.some((l) => l.customization) && t("redo")}
        </>
      }
    />
  );
}
