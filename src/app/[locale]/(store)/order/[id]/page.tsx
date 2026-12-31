import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { commandeOuRefus } from "@/components/suivi/acces";
import { CartePaiement, lienAide } from "@/components/suivi/carte-paiement";
import { Etapes } from "@/components/suivi/etapes";
import { Objets } from "@/components/suivi/objets";
import { Resume } from "@/components/suivi/resume";
import { getUser } from "@/lib/auth";
import { momentDe } from "@/lib/commande";
import { formatPrice } from "@/lib/format";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("order");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Le suivi d'une commande : où elle en est, ce qu'il y a dedans, à qui elle va. Adresse des e-mails et des SMS au client. */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings, user, locale, t] = await Promise.all([commandeOuRefus(id), getSettings(), getUser(), getLocale(), getTranslations("order")]);
  const moment = momentDe(order);
  const attendu = moment === "aPayer" || moment === "aVerifier";
  const amount = formatPrice(order.totalCents, settings.currency, locale);
  const rienAFabriquer = !order.items.some((i) => i.customization);
  const clos =
    moment === "annulee"
      ? !order.paidAt
        ? t("cancelled")
        : isMobileMoney(order.paymentMethod)
          ? t("cancelledPaid", { amount, operator: OPERATOR_NAME[order.paymentMethod] })
          : t("cancelledPaidCash", { amount })
      : moment === "remboursee" && t.rich("refunded", { amount, ecrire: lienAide });

  return (
    <>
      <section data-entete="vert" className="relative -mt-16 overflow-hidden bg-vert text-white [--ring:#ffffff] lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className={cn("grid grid-cols-[minmax(0,1fr)] gap-5 px-4 pt-21 pb-8.5 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:gap-15 lg:px-10 lg:pt-32.5 lg:pb-17.5", attendu ? "lg:grid-rows-[auto_1fr] lg:gap-y-10" : "lg:items-end")}>
            <div>
              <h1 className="display text-[clamp(2.75rem,15.9cqw,6rem)] break-words lg:text-[9.45cqw]">
                {t.rich(`moment.${moment === "fabrication" && rienAFabriquer ? "preparation" : moment}`, { mot: (chunks) => <span className="whitespace-nowrap">{chunks}</span> })}
              </h1>
              <p className="mt-3.5 text-lg font-[650] lg:mt-6 lg:text-[1.3125rem]">{t("heading", { number: order.number })}</p>
              {clos && <p className="mt-4 max-w-140 text-lg leading-normal lg:text-xl">{clos}</p>}
            </div>
            {/* À payer : la carte prend la colonne de droite, visible dès l'arrivée ; les étapes passent sous le titre. */}
            {attendu && (
              <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
                <CartePaiement order={order} settings={settings} />
              </div>
            )}
            <Etapes order={order} currency={settings.currency} />
          </div>
        </div>
      </section>
      <section className="bg-white">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-8.5 px-4 py-11 sm:px-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center lg:gap-15 lg:px-10 lg:py-20">
            <Objets order={order} currency={settings.currency} />
            <Resume order={order} currency={settings.currency} connecte={user !== null} whatsapp={settings.whatsappNumber} />
          </div>
        </div>
      </section>
    </>
  );
}
