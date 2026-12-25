import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import { Bande, boutonNoir, lienTexte, Vide } from "@/components/admin/kit";
import { Fleches, FormulaireZone, LienZone, LivraisonOfferte, OuvrirZone } from "@/components/admin/livraison";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { datePromise } from "@/lib/fabrication";
import { formatDate, formatPrice } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";

/** Un objet imprimé se fabrique en un jour : c'est l'exemple que donnent les dates de cette page. */
const IMPRESSION = [{ fabrication: { minDays: 1, maxDays: 1 } }];

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.shipping");
  return { title: t("metaTitle") };
}

export default async function ShippingPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  await requireAdmin();
  const { edit } = await searchParams;
  const [zones, settings, locale, t, tl] = await Promise.all([
    db.shippingZone.findMany({ orderBy: [{ position: "asc" }, { name: "asc" }] }),
    getSettings(),
    getLocale(),
    getTranslations("admin.shipping"),
    getTranslations("admin.languages.names"),
  ]);
  const modifiee = zones.find((z) => z.id === edit);
  const aujourdhui = madagascarTime();
  // La première zone ouverte sert d'exemple sur l'accueil : c'est elle que l'ordre désigne.
  const exemple = zones.find((z) => z.active)?.id;
  const { currency, freeShippingThresholdCents } = settings;

  return (
    <>
      <Bande fond="lilas" titre={t("title")} texte={t("description")}>
        <LienZone actuel={modifiee?.id} className={cn(boutonNoir, "px-5.5")}>
          <Plus className="size-5" strokeWidth={2.4} aria-hidden /> {t("add")}
        </LienZone>
      </Bande>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-9 pt-6 pb-6 xl:grid-cols-[minmax(0,1fr)_350px] xl:gap-13">
        {zones.length === 0 ? (
          <Vide titre={t("emptyTitle")} texte={t("emptyText")} />
        ) : (
          <ul aria-label={t("list")} className="@container min-w-0">
            {zones.map((z, i) => {
              const manque = [!z.nameEn && tl("en"), !z.nameMg && tl("mg")].filter(Boolean).join(", ");
              return (
                <li
                  key={z.id}
                  className="grid grid-cols-[58px_minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 border-b border-border py-5 text-[1.0625rem] leading-[1.45] @2xl:grid-cols-[44px_minmax(0,1fr)_auto_58px_auto] @2xl:gap-x-5"
                >
                  <Fleches id={z.id} name={z.name} place={i + 1} count={zones.length} className="col-start-2 row-start-2 justify-self-start @2xl:col-start-1 @2xl:row-start-1 @2xl:flex-col" />
                  <div className={cn("col-span-2 col-start-1 row-start-1 min-w-0 wrap-anywhere @2xl:col-span-1 @2xl:col-start-2", !z.active && "text-foreground/80")}>
                    <h2 className="text-[1.4375rem] leading-tight font-[750] tracking-[-0.025em] @2xl:text-[1.6875rem]">{z.name}</h2>
                    <p>{t("days", { min: z.minDays === z.maxDays ? "same" : String(z.minDays), max: z.maxDays })}</p>
                    <p className="text-muted-foreground">{z.active ? t("latest", { date: formatDate(datePromise(aujourdhui, IMPRESSION, z), locale, "weekday") }) : t("closed")}</p>
                    {manque && <p className="text-base text-muted-foreground">{t("toTranslate", { languages: manque })}</p>}
                    {z.id === exemple && <p className="text-base text-muted-foreground">{t("example")}</p>}
                  </div>
                  <p className="col-start-3 row-start-1 text-right text-[1.375rem] font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums @2xl:text-[1.6875rem]">{z.priceCents === 0 ? t("free") : formatPrice(z.priceCents, currency, locale)}</p>
                  <div className="col-start-1 row-start-2 flex @2xl:col-start-4 @2xl:row-start-1">
                    <OuvrirZone id={z.id} name={z.name} active={z.active} />
                  </div>
                  <LienZone edit={z.id} actuel={modifiee?.id} label={t("editZone", { name: z.name })} className={cn(lienTexte, "col-start-3 row-start-2 justify-self-end text-[1.0625rem] @2xl:col-start-5 @2xl:row-start-1")}>
                    {t("edit")}
                  </LienZone>
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid grid-cols-[minmax(0,1fr)] content-start items-start gap-5 md:max-xl:grid-cols-2 xl:pt-3.5">
          <LivraisonOfferte seuilCents={freeShippingThresholdCents} currency={currency} />
          <FormulaireZone key={modifiee?.id ?? "nouvelle"} zone={modifiee} currency={currency} />
        </div>
      </div>
    </>
  );
}
