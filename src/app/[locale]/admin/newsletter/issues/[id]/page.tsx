import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Bande } from "@/components/admin/kit";
import { EcranLettre } from "@/components/admin/lettre";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatJour } from "@/lib/jour";
import { letterFooter, letterPreview } from "@/lib/mail/newsletter-mails";
import { vendorAddress } from "@/lib/mail/order-mails";
import { translateMail } from "@/lib/mail/translate";
import { DAILY_LIMIT, issueProgress } from "@/lib/newsletter-send";
import { siteBase } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.newsletter");
  return { title: t("issueMetaTitle") };
}

/** Une lettre enregistrée : modification tant que rien n'est parti, essai au vendeur, puis envoi par lots avec sa progression. */
export default async function IssuePage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const [issue, progress, t, locale] = await Promise.all([db.newsletterIssue.findUnique({ where: { id } }), issueProgress(db, id), getTranslations("admin.newsletter"), getLocale()]);
  if (!issue) notFound();

  // En français, adressé au vendeur, sans jeton réel : le HTML exact de l'envoi, pied compris.
  const exact = letterPreview(issue, { translate: translateMail, base: siteBase(), vendor: vendorAddress(process.env.SMTP_USER) }).html;
  const modifiable = !issue.sentAt && progress.attempted === 0;
  return (
    <>
      <Bande fond="ciel" titre={issue.sentAt ? t("sentTitle") : modifiable ? t("writeTitle") : t("sendingTitle")} retour={{ href: "/admin/newsletter", label: t("title") }} />
      <EcranLettre
        issue={{ id: issue.id, subject: issue.subject, body: issue.body }}
        modifiable={modifiable}
        envoyee={issue.sentAt ? t("sentSummary", { date: formatJour(issue.sentAt, locale), delivered: progress.delivered }) : undefined}
        avancement={progress}
        plafond={DAILY_LIMIT}
        pied={letterFooter(translateMail("fr"))}
        exact={exact}
      />
    </>
  );
}
