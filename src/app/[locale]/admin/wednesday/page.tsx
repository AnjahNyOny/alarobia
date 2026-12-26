import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Bande, boutonNoir, lienTexte, Pastille, Vide } from "@/components/admin/kit";
import { VignetteProduit } from "@/components/admin/produits";
import { LienMercredi, WednesdayForm } from "@/components/admin/wednesday-form";
import { requireAdmin } from "@/lib/auth";
import { visibleProductWhere } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/format";
import { WEDNESDAY_TITLE_MAX } from "@/lib/schemas";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { vignetteDe } from "@/lib/vignette-produit";
import { ecrireJour, etatDuMercredi, jourAffichable, prochainMercrediLibre } from "@/lib/wednesday";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.wednesday");
  return { title: t("metaTitle") };
}

const TONS = { enCours: "vert", aVenir: "bord", passe: "gris" } as const;

export default async function WednesdayAdminPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit } = await searchParams;
  const [picks, products, locale, t, tc] = await Promise.all([
    db.wednesdayPick.findMany({
      orderBy: { date: "desc" },
      include: { product: { select: { name: true, customTemplate: true, customColors: true, variants: { select: { color: true } }, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } } },
    }),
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
      <Bande fond="rose" titre={t("title")} texte={t("description")}>
        <LienMercredi actuel={editing?.id} className={boutonNoir}>
          <Plus aria-hidden /> {t("add")}
        </LienMercredi>
      </Bande>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-9 pt-3 md:pt-6 xl:grid-cols-[minmax(0,1fr)_21.875rem] xl:gap-13">
        {picks.length === 0 ? (
          <Vide titre={t("emptyTitle")} texte={t("emptyText")} />
        ) : (
          <ul className="min-w-0">
            {picks.map((p) => {
              const state = etatDuMercredi(p.date, today);
              const stock = stocks.get(p.productId);
              // Ce que la boutique ne montrera pas : un produit retiré, ou épuisé pendant sa semaine.
              const problem = stock === undefined ? t("withdrawn") : stock <= 0 && state !== "passe" ? t("soldOut") : null;
              return (
                <li key={p.id} className="grid grid-cols-[4.875rem_minmax(0,1fr)] items-center gap-x-4 border-b py-4.5 text-[1.0625rem] leading-snug md:grid-cols-[5.25rem_minmax(0,1fr)_auto] md:gap-x-6">
                  <VignetteProduit vignette={vignetteDe(p.product)} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <h2 className="text-[1.4375rem] leading-tight font-bold tracking-[-0.025em] md:text-[1.6875rem]">{day(p.date)}</h2>
                      <Pastille ton={TONS[state]}>{t(`states.${state}`)}</Pastille>
                    </div>
                    <p className="mt-1.5 wrap-anywhere">{p.product.name}</p>
                    <p className="wrap-anywhere text-muted-foreground">{p.title || t("defaultTitle")}</p>
                    {problem && <p className="text-base font-semibold text-[#a8260b]">{problem}</p>}
                  </div>
                  <LienMercredi edit={p.id} actuel={editing?.id} label={t("edit", { date: day(p.date) })} className={cn(lienTexte, "w-fit max-md:col-start-2")}>
                    {tc("edit")}
                  </LienMercredi>
                </li>
              );
            })}
          </ul>
        )}
        <div className="min-w-0 xl:pt-3.5">
          <WednesdayForm
            key={editing?.id ?? "nouveau"}
            pick={editing && { id: editing.id, date: ecrireJour(editing.date), jour: day(editing.date), productId: editing.productId, title: editing.title, titleEn: editing.titleEn, titleMg: editing.titleMg }}
            nextDate={ecrireJour(prochainMercrediLibre(picks.map((p) => p.date), today))}
            titleMax={WEDNESDAY_TITLE_MAX}
            products={products.map((p) => ({ id: p.id, label: p.stock > 0 ? p.name : t("productSoldOut", { name: p.name }) }))}
          />
        </div>
      </div>
    </>
  );
}
