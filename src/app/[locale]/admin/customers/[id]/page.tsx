import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Email } from "@/components/admin/email";
import { EtatCommande } from "@/components/admin/etat-commande";
import { Bande, boutonBord, boutonNoir, lienTexte, Titre } from "@/components/admin/kit";
import { Vignettes } from "@/components/admin/vignettes";
import { Stars } from "@/components/store/stars";
import { Link } from "@/i18n/navigation";
import { etatVendeur } from "@/lib/a-fabriquer";
import { normalizePhone } from "@/lib/address";
import { requireAdmin } from "@/lib/auth";
import { bilanClient } from "@/lib/clients";
import { adresseCourte, telephoneClient } from "@/lib/commande";
import { db } from "@/lib/db";
import { formatMoment, formatPrice } from "@/lib/format";
import { formatJour } from "@/lib/jour";
import { translateMail } from "@/lib/mail/translate";
import { customerMessage, notifyLocale, smsLink, whatsappLink } from "@/lib/notify-links";
import { siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customers");
  return { title: t("detailMetaTitle") };
}

/** Commandes dont on peut encore dire quelque chose d'utile : pour les autres, la conversation s'ouvre vide. */
const EN_COURS = ["PENDING", "PAID", "SHIPPED"];
/** Avis visibles d'emblée ; les autres se déplient. */
const AVIS_MONTRES = 3;

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [user, { currency }, t, tn, locale] = await Promise.all([
    db.user.findUnique({
      where: { id },
      include: {
        address: true,
        orders: { orderBy: { createdAt: "desc" }, include: { items: { orderBy: { id: "asc" }, select: { id: true, imageUrl: true, customization: true, madeAt: true } } } },
        reviews: { orderBy: { createdAt: "desc" }, include: { product: { select: { name: true } } } },
      },
    }),
    getSettings(),
    getTranslations("admin.customers"),
    getTranslations("admin.notify"),
    getLocale(),
  ]);
  if (!user) notFound();

  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const bilan = bilanClient(user.orders);
  const chiffres = [
    [prix(bilan.paye), t("paid")],
    [String(bilan.commandes), t("orders", { count: bilan.commandes })],
    ...(bilan.moyenne === null ? [] : [[prix(bilan.moyenne), t("average")]]),
  ];

  const derniere = user.orders.at(0);
  const saisi = user.phone || (derniere && telephoneClient(derniere)) || user.address?.phone || "";
  const telephone = normalizePhone(saisi) ?? saisi;
  const message = derniere && EN_COURS.includes(derniere.status) ? customerMessage(derniere, { translate: translateMail, base: siteBase(), currency }) : null;
  const whatsapp = whatsappLink(telephone, message);
  const sms = smsLink(telephone, message);

  const a = user.address;
  const court = a && adresseCourte(a);
  const adresse = a && court ? [a.fullName !== user.name && a.fullName, court.quartier, court.repere, [a.postalCode, a.province !== a.city && a.province].filter(Boolean).join(" ")].filter(Boolean) : [];

  const avis = (r: (typeof user.reviews)[number]) => (
    <li key={r.id}>
      <Stars value={r.rating} className="[&_svg]:size-5.5" />
      <p className="mt-1.5 whitespace-pre-line wrap-anywhere">{r.comment}</p>
      <p className="mt-1 text-[0.9375rem] text-muted-foreground wrap-anywhere">{r.status === "HIDDEN" ? t("reviewHidden", { product: r.product.name }) : r.product.name}</p>
    </li>
  );

  const titre = "display mb-3.5 text-[2.125rem]";
  return (
    <>
      <Bande
        fond="jaune"
        titre={user.name}
        texte={t("since", { date: formatMoment(user.createdAt, locale) })}
        retour={{ href: "/admin/customers", label: t("title") }}
        dessous={
          <dl className="mt-7.5 flex flex-wrap gap-x-8.5 gap-y-5 md:gap-x-16">
            {chiffres.map(([valeur, nom]) => (
              <div key={nom} className="flex flex-col-reverse justify-end">
                <dt className="mt-1.5 text-[1.0625rem]">{nom}</dt>
                <dd className="text-[2rem] leading-none font-extrabold tracking-[-0.04em] whitespace-nowrap md:text-[2.75rem]">{valeur}</dd>
              </div>
            ))}
          </dl>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-11 pt-6.5 pb-8 md:pt-11 xl:grid-cols-[minmax(0,1fr)_18.75rem] xl:gap-16">
        <section aria-labelledby="commandes" className="min-w-0">
          <Titre id="commandes" className="mb-2">
            {t("ordersTitle")}
          </Titre>
          {user.orders.length === 0 ? (
            <p className="mt-4 text-[1.0625rem]">{t("noOrders")}</p>
          ) : (
            <ul>
              {user.orders.map((o) => (
                <li key={o.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3.5 gap-y-2.5 border-b border-border py-4.5 text-[1.0625rem] md:grid-cols-[14rem_minmax(0,1fr)_auto_7rem] md:gap-x-6">
                  <Vignettes items={o.items} taille={74} className="col-span-full md:col-span-1" />
                  <div className="min-w-0 md:col-start-2">
                    <Link href={`/admin/orders/${o.id}`} className="text-[1.375rem] font-bold tracking-[-0.02em] underline-offset-4 after:absolute after:inset-0 hover:underline">
                      {formatJour(o.createdAt, locale)}
                    </Link>
                    <p className="text-muted-foreground wrap-anywhere">{o.number}</p>
                  </div>
                  <b className="text-right text-[1.1875rem] font-bold whitespace-nowrap tabular-nums md:col-start-4 md:row-start-1">{prix(o.totalCents)}</b>
                  <EtatCommande etat={etatVendeur(o)} className="col-start-1 w-fit md:col-start-3 md:row-start-1" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="grid min-w-0 content-start gap-8 text-[1.0625rem] leading-[1.45]">
          <section aria-labelledby="ecrire">
            <h2 id="ecrire" className={titre}>
              {t("contact")}
            </h2>
            {telephone && <p>{telephone}</p>}
            <p className="wrap-anywhere">
              <a href={`mailto:${user.email}`} className="underline-offset-4 hover:underline">
                <Email>{user.email}</Email>
              </a>
            </p>
            {derniere && <p>{t("language", { language: tn(`names.${notifyLocale(derniere)}`) })}</p>}
            {whatsapp && sms && (
              <div className="mt-3.5 flex gap-2">
                <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={cn(boutonNoir, "min-w-0 flex-1 px-3")}>
                  WhatsApp<span className="sr-only"> {tn("newTab")}</span>
                </a>
                <a href={sms} className={cn(boutonBord, "min-w-0 flex-1 px-3")}>
                  SMS
                </a>
              </div>
            )}
          </section>
          <section aria-labelledby="adresse">
            <h2 id="adresse" className={titre}>
              {t("savedAddress")}
            </h2>
            {adresse.length > 0 ? (
              <address className="not-italic">
                {adresse.map((ligne) => (
                  <span key={String(ligne)} className="block wrap-anywhere">
                    {ligne}
                  </span>
                ))}
              </address>
            ) : (
              <p>{t("noAddress")}</p>
            )}
          </section>
          {user.reviews.length > 0 && (
            <section aria-labelledby="avis">
              <h2 id="avis" className={titre}>
                {t("reviews", { count: user.reviews.length })}
              </h2>
              <ul className="grid gap-6">{user.reviews.slice(0, AVIS_MONTRES).map(avis)}</ul>
              {user.reviews.length > AVIS_MONTRES && (
                <details className="mt-3">
                  <summary className={lienTexte}>{t("moreReviews", { count: user.reviews.length - AVIS_MONTRES })}</summary>
                  <ul className="mt-3 grid gap-6">{user.reviews.slice(AVIS_MONTRES).map(avis)}</ul>
                </details>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
