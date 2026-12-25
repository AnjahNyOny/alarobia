import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { lien, SECTION_COMPTE, TITRE_COMPTE } from "@/components/account/styles";
import { Section } from "@/components/home/section";
import { OrderStatus } from "@/components/order-status";
import { OrderView } from "@/components/store/order-view";
import { PaymentPanel } from "@/components/store/payment-panel";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoment } from "@/lib/format";
import { getSettings } from "@/lib/settings";

export default async function AccountOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  // Le filtre userId empêche de consulter la commande d'un autre client en changeant l'identifiant.
  const [order, settings, locale, t] = await Promise.all([db.order.findFirst({ where: { id, userId: user.id }, include: { items: true } }), getSettings(), getLocale(), getTranslations("order")]);
  if (!order) notFound();
  return (
    <Section fond="bg-white" className={`${SECTION_COMPTE} pt-5 lg:pt-8`}>
      <Link href="/account#commandes" className={lien}>
        {t("back")}
      </Link>
      <h2 className={`${TITRE_COMPTE} mt-5 lg:mt-8`}>{t("heading", { number: order.number })}</h2>
      <div className="mt-4 mb-8 flex flex-wrap items-center gap-x-4 gap-y-2 lg:mb-10">
        <p className="text-[1.0625rem] lg:text-lg">{t("placed", { date: formatMoment(order.createdAt, locale) })}</p>
        <OrderStatus status={order.status} />
      </div>
      <div className="mb-10 max-w-2xl">
        <PaymentPanel order={order} settings={settings} />
      </div>
      <OrderView order={order} currency={settings.currency} />
    </Section>
  );
}
