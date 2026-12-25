import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { Download, Plus } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { removeNewsletterSubscriber } from "@/actions/admin/newsletter";
import { Email } from "@/components/admin/email";
import { Supprimer } from "@/components/admin/interrupteur";
import { Bande, boutonBord, boutonNoir, Pages, Pastille, Recherche, Titre, Vide } from "@/components/admin/kit";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatJour } from "@/lib/jour";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.newsletter");
  return { title: t("metaTitle") };
}
const PER_PAGE = 10;
/** Lettres listées : les plus récentes. Une boutique en écrit quelques-unes par mois. */
const ISSUES_SHOWN = 30;

/** Les lettres et leur envoi, puis les adresses inscrites depuis le pied de page. Seules les adresses confirmées reçoivent la lettre. */
export default async function NewsletterPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const where: Prisma.NewsletterSubscriberWhereInput = q ? { email: { contains: q, mode: "insensitive" } } : {};
  const total = await db.newsletterSubscriber.count({ where });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, Number.parseInt(sp.page ?? "1") || 1), pages);
  const [subscribers, all, confirmed, issues, deliveries, t, tc, locale] = await Promise.all([
    db.newsletterSubscriber.findMany({ where, orderBy: [{ createdAt: "desc" }, { id: "asc" }], skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    db.newsletterSubscriber.count(),
    db.newsletterSubscriber.count({ where: { confirmedAt: { not: null } } }),
    db.newsletterIssue.findMany({ orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: ISSUES_SHOWN, select: { id: true, subject: true, sentAt: true } }),
    db.newsletterDelivery.groupBy({ by: ["issueId", "ok"], _count: { _all: true } }),
    getTranslations("admin.newsletter"),
    getTranslations("admin.common"),
    getLocale(),
  ]);
  // Lignes réservées par lettre (toutes, et réussies). Une lettre dont l'envoi a commencé est prévue pour toutes les
  // adresses confirmées, une lettre envoyée l'a été pour ses lignes (une désinscription supprime les siennes).
  const counts = new Map<string, { attempted: number; delivered: number }>();
  for (const d of deliveries) {
    const c = counts.get(d.issueId) ?? { attempted: 0, delivered: 0 };
    c.attempted += d._count._all;
    if (d.ok) c.delivered += d._count._all;
    counts.set(d.issueId, c);
  }
  return (
    <>
      <Bande fond="ciel" titre={t("title")} texte={t("description", { count: all, confirmed })}>
        <Link href="/admin/newsletter/write" className={boutonNoir}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden />
          {t("write")}
        </Link>
      </Bande>

      <section aria-label={t("lettersTitle")} className="pt-5 md:pt-7.5">
        {issues.length === 0 ? (
          <Vide titre={t("lettersEmptyTitle")} texte={t("lettersEmptyText")} />
        ) : (
          <ul>
            {issues.map((issue) => {
              const c = counts.get(issue.id) ?? { attempted: 0, delivered: 0 };
              return (
                <li key={issue.id} className="relative grid grid-cols-[minmax(0,1fr)] items-center gap-x-6 gap-y-1.5 border-b border-border py-5.5 text-[1.0625rem] lg:grid-cols-[minmax(0,1fr)_16.25rem]">
                  <Link href={`/admin/newsletter/issues/${issue.id}`} className="text-[1.4375rem] leading-[1.15] font-bold tracking-[-0.025em] wrap-anywhere underline-offset-4 after:absolute after:inset-0 hover:underline md:text-[1.75rem]">
                    {issue.subject}
                  </Link>
                  {issue.sentAt || c.attempted > 0 ? (
                    <p>
                      <b className="block font-bold">{issue.sentAt ? t("statusSent", { date: formatJour(issue.sentAt, locale) }) : t("statusSending")}</b>
                      <span className="text-muted-foreground tabular-nums">{t("deliveredOf", { delivered: c.delivered, planned: issue.sentAt ? c.attempted : confirmed })}</span>
                    </p>
                  ) : (
                    <p>
                      <Pastille ton="jaune">{t("statusDraft")}</Pastille>
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="adresses" className="pt-12 pb-8 md:pt-16">
        <div className="flex flex-col items-start justify-between gap-4.5 lg:flex-row lg:items-end">
          <Titre id="adresses" note={all > 0 && t("subscribersDescription")}>
            {t("subscribersTitle")}
          </Titre>
          {all > 0 && (
            // Simple lien : la route est hors des pages traduites, le Link de next-intl y ajouterait la langue.
            <a href="/api/admin/newsletter" download className={boutonBord}>
              <Download className="size-5" strokeWidth={2.4} aria-hidden />
              {t("download")}
            </a>
          )}
        </div>
        {all > 0 && <Recherche action="/admin/newsletter" placeholder={t("searchPlaceholder")} defaultValue={q} className="mt-4.5" />}
        {q && <p className="mt-4 text-[1.0625rem] text-muted-foreground tabular-nums">{tc("results", { count: total })}</p>}
        {subscribers.length === 0 ? (
          <Vide titre={t("emptyTitle")} texte={q ? t("emptyFiltered") : t("emptyText")} />
        ) : (
          <ul className="mt-3">
            {subscribers.map((s) => (
              <li key={s.id} className="grid min-h-17 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 gap-y-0.5 border-b border-border py-1 text-[1.0625rem] lg:grid-cols-[minmax(0,1fr)_10rem_10rem_5.625rem]">
                <p className="font-semibold wrap-anywhere">
                  <Email>{s.email}</Email>
                </p>
                <p className="hidden tabular-nums lg:block">{formatJour(s.createdAt, locale)}</p>
                <p className={s.confirmedAt ? "col-start-1 text-base lg:col-start-auto lg:text-[1.0625rem]" : "col-start-1 text-base text-muted-foreground lg:col-start-auto lg:text-[1.0625rem]"}>{s.confirmedAt ? t("confirmed") : t("notConfirmed")}</p>
                <div className="col-start-2 row-span-2 row-start-1 justify-self-end lg:col-start-auto lg:row-span-1 lg:row-start-auto">
                  <Supprimer action={removeNewsletterSubscriber.bind(null, s.id)} titre={t("confirmTitle", { email: s.email })} description={t("confirmDescription")} label={t("removeAddress", { email: s.email })} confirmLabel={t("remove")}>
                    {t("remove")}
                  </Supprimer>
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pages page={page} pages={pages} href={(n) => `/admin/newsletter?${new URLSearchParams({ ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`} />
      </section>
    </>
  );
}
