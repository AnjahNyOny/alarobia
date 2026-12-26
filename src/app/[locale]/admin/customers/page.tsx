import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Email } from "@/components/admin/email";
import { Bande, cellule, enTete, lienLigne, Pages, Recherche, tableau, Vide } from "@/components/admin/kit";
import { Vignettes } from "@/components/admin/vignettes";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { listerClients, type Bilan } from "@/lib/clients";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { formatJour } from "@/lib/jour";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.customers");
  return { title: t("metaTitle") };
}
const PER_PAGE = 15;

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const [{ currency }, { clients, total, page, pages }, comptes, t, tc, locale] = await Promise.all([
    getSettings(),
    listerClients(db, { q, page: Number.parseInt(sp.page ?? "1") || 1, parPage: PER_PAGE }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    getTranslations("admin.customers"),
    getTranslations("admin.common"),
    getLocale(),
  ]);
  const prix = (cents: number) => formatPrice(cents, currency, locale);
  /** Sous le montant payé : ce qui reste à faire, sinon le nombre de commandes. */
  const suite = ({ reste, commandes }: Bilan) => (reste?.type === "recevoir" ? t("toReceive", { amount: prix(reste.montant) }) : reste ? t(reste.type === "verifier" ? "toCheck" : "unpaid") : t("orderCount", { count: commandes }));

  return (
    <>
      <Bande fond="jaune" titre={t("title")} texte={t("description", { count: comptes })} />
      <div className="pt-6.5 pb-8 md:pt-9">
        <div className="mb-2 flex flex-col gap-4.5 md:mb-8.5 md:flex-row md:items-center md:justify-between">
          <p className="text-[1.0625rem]">{q ? tc("results", { count: total }) : t("recent")}</p>
          <Recherche action="/admin/customers" placeholder={t("searchPlaceholder")} defaultValue={q} />
        </div>
        {clients.length === 0 ? (
          <Vide titre={t("emptyTitle")} texte={q ? t("emptyFiltered") : t("emptyText")} />
        ) : (
          <>
            <table className={cn(tableau, "hidden table-fixed lg:table")}>
              <thead>
                <tr>
                  <th scope="col" className={cn(enTete, "w-[27%]")}>{t("colCustomer")}</th>
                  <th scope="col" className={cn(enTete, "w-[17%]")}>{t("colCity")}</th>
                  <th scope="col" className={cn(enTete, "w-[17%]")}>{t("colJoined")}</th>
                  <th scope="col" className={cn(enTete, "w-[20%]")}>{t("colItems")}</th>
                  <th scope="col" className={cn(enTete, "w-[19%] pr-0 text-right")}>{t("colPaid")}</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((c) => (
                  <tr key={c.id} className="relative hover:bg-[#f7f7f7]">
                    <td className={cn(cellule, "h-26")}>
                      <Link href={`/admin/customers/${c.id}`} className={cn(lienLigne, "wrap-anywhere")}>
                        {c.name}
                      </Link>
                      <p className="mt-0.5 text-base wrap-anywhere text-muted-foreground">
                        <Email>{c.email}</Email>
                      </p>
                    </td>
                    <td className={cn(cellule, "wrap-anywhere")}>{c.ville}</td>
                    <td className={cellule}>{formatJour(c.createdAt, locale)}</td>
                    <td className={cellule}>
                      <Vignettes items={c.objets} />
                    </td>
                    <td className={cn(cellule, "pr-0 text-right")}>
                      <b className="text-[1.1875rem] font-bold whitespace-nowrap tabular-nums">{prix(c.bilan.paye)}</b>
                      <p className="text-base text-muted-foreground tabular-nums">{suite(c.bilan)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="lg:hidden">
              {clients.map((c) => (
                <li key={c.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3.5 gap-y-1 border-b border-border py-4">
                  <Link href={`/admin/customers/${c.id}`} className="text-xl font-bold tracking-[-0.02em] wrap-anywhere after:absolute after:inset-0">
                    {c.name}
                  </Link>
                  <b className="text-right text-lg font-bold whitespace-nowrap tabular-nums">{prix(c.bilan.paye)}</b>
                  <span className="text-muted-foreground wrap-anywhere">{c.ville}</span>
                  <span className="text-right text-muted-foreground tabular-nums">{suite(c.bilan)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <Pages page={page} pages={pages} href={(n) => `/admin/customers?${new URLSearchParams({ ...(q && { q }), ...(n > 1 && { page: String(n) }) })}`} />
      </div>
    </>
  );
}
