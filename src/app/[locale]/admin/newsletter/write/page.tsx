import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Bande } from "@/components/admin/kit";
import { EcranLettre } from "@/components/admin/lettre";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { letterFooter } from "@/lib/mail/newsletter-mails";
import { translateMail } from "@/lib/mail/translate";
import { DAILY_LIMIT } from "@/lib/newsletter-send";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.newsletter");
  return { title: t("writeTitle") };
}

/** Nouvelle lettre. Enregistrée, elle a son adresse (`issues/[id]`) et le même écran : essai, e-mail exact, envoi. */
export default async function WriteIssuePage() {
  await requireAdmin();
  const [t, confirmees] = await Promise.all([getTranslations("admin.newsletter"), db.newsletterSubscriber.count({ where: { confirmedAt: { not: null } } })]);
  return (
    <>
      <Bande fond="ciel" titre={t("writeTitle")} retour={{ href: "/admin/newsletter", label: t("title") }} />
      <EcranLettre avancement={{ delivered: 0, attempted: 0, remaining: confirmees }} plafond={DAILY_LIMIT} pied={letterFooter(translateMail("fr"))} />
    </>
  );
}
