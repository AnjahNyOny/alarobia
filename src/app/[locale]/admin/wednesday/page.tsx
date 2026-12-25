import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Pencil, Trash2 } from "lucide-react";
import { deleteWednesday } from "@/actions/admin/wednesday";
import { ConfirmAction } from "@/components/admin/actions";
import { Card, EmptyState, PageHeader, td, th } from "@/components/admin/ui";
import { WednesdayForm } from "@/components/admin/wednesday-form";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { visibleProductWhere } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { WEDNESDAY_TITLE_MAX } from "@/lib/schemas";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { ecrireJour, etatDuMercredi, jourAffichable, prochainMercrediLibre } from "@/lib/wednesday";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.wednesday");
  return { title: t("metaTitle") };
}

export default async function WednesdayAdminPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit } = await searchParams;
  const [picks, products, locale, t, tc] = await Promise.all([
    db.wednesdayPick.findMany({ orderBy: { date: "desc" }, include: { product: { select: { name: true } } } }),
    db.product.findMany({ where: visibleProductWhere(), orderBy: { name: "asc" }, select: { id: true, name: true, stock: true } }),
    getLocale(),
    getTranslations("admin.wednesday"),
    getTranslations("admin.common"),
  ]);
  const today = madagascarTime();
  const stocks = new Map(products.map((p) => [p.id, p.stock]));
  const editing = picks.find((p) => p.id === edit);
  const day = (date: Date) => formatDate(jourAffichable(date), locale);
  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid gap-4 *:min-w-0 lg:grid-cols-[1fr_340px]">
        <Card flush>
          {picks.length === 0 ? (
            <EmptyState title={t("emptyTitle")} text={t("emptyText")} />
          ) : (
            <div className="relative overflow-x-auto">
              <table className="w-full min-w-[560px]">
                <thead className="border-b bg-muted/40">
                  <tr>
                    <th className={th}>{t("colDate")}</th>
                    <th className={th}>{t("colProduct")}</th>
                    <th className={th}>{t("colTitle")}</th>
                    <th className={th}>{t("colState")}</th>
                    <th className={cn(th, "w-0")}><span className="sr-only">{tc("actions")}</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {picks.map((p) => {
                    const state = etatDuMercredi(p.date, today);
                    const stock = stocks.get(p.productId);
                    // Ce que la boutique ne montrera pas : un produit retiré, ou épuisé pendant sa semaine.
                    const problem = stock === undefined ? t("withdrawn") : stock <= 0 && state !== "passe" ? t("soldOut") : null;
                    return (
                      <tr key={p.id} className={cn("hover:bg-muted/40", p.id === editing?.id && "bg-muted/60")}>
                        <td className={cn(td, "whitespace-nowrap tabular-nums")}>{day(p.date)}</td>
                        <td className={td}>
                          <p className="font-medium">{p.product.name}</p>
                          {problem && <p className="text-xs text-destructive">{problem}</p>}
                        </td>
                        <td className={cn(td, !p.title && "text-muted-foreground")}>{p.title || t("defaultTitle")}</td>
                        <td className={cn(td, "whitespace-nowrap", state === "enCours" ? "font-medium" : "text-muted-foreground")}>{t(`states.${state}`)}</td>
                        <td className={td}>
                          <div className="flex justify-end gap-1">
                            <Link href={`/admin/wednesday?edit=${p.id}`} className={buttonVariants({ variant: "ghost", size: "sm" })} aria-label={t("edit", { date: day(p.date) })}><Pencil aria-hidden /></Link>
                            <ConfirmAction action={deleteWednesday.bind(null, p.id)} title={t("confirmTitle", { date: day(p.date) })} description={t("confirmDescription")}>
                              <Trash2 aria-hidden /><span className="sr-only">{t("delete", { date: day(p.date) })}</span>
                            </ConfirmAction>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        <Card title={editing ? t("editTitle", { date: day(editing.date) }) : t("newTitle")} className="h-fit">
          <WednesdayForm
            key={editing?.id ?? "new"}
            pick={editing && { id: editing.id, date: ecrireJour(editing.date), productId: editing.productId, title: editing.title, titleEn: editing.titleEn, titleMg: editing.titleMg }}
            nextDate={ecrireJour(prochainMercrediLibre(picks.map((p) => p.date), today))}
            titleMax={WEDNESDAY_TITLE_MAX}
            products={products.map((p) => ({ id: p.id, label: p.stock > 0 ? p.name : t("productSoldOut", { name: p.name }) }))}
          />
        </Card>
      </div>
    </>
  );
}
