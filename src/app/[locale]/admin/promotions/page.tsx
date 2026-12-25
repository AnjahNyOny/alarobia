import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { deletePromo, togglePromo } from "@/actions/admin/promotions";
import { FormulaireCode } from "@/components/admin/codes";
import { Interrupteur, Supprimer } from "@/components/admin/interrupteur";
import { Bande, Vide, Volet } from "@/components/admin/kit";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { calendarDayKey, formatMoment, formatPrice } from "@/lib/format";
import { promoLabel } from "@/lib/pricing";
import { etatPromo } from "@/lib/promo";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.promotions");
  return { title: t("metaTitle") };
}

export default async function PromosPage() {
  await requireAdmin();
  const [codes, { currency }, t, locale] = await Promise.all([db.promoCode.findMany({ orderBy: { createdAt: "desc" } }), getSettings(), getTranslations("admin.promotions"), getLocale()]);
  const now = new Date();
  const aujourdhui = madagascarTime(now);
  const date = (d: Date) => formatMoment(d, locale, madagascarTime(d).getFullYear() === aujourdhui.getFullYear() ? "day" : "long");
  const price = (cents: number) => formatPrice(cents, currency, locale);
  return (
    <>
      <Bande fond="ciel" titre={t("title")} texte={t("description")} />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-10 pt-6 pb-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-8 xl:gap-13">
        <div className="@container">
          {codes.length === 0 ? (
            <Vide titre={t("emptyTitle")} texte={t("emptyText")} />
          ) : (
            <ul>
              {codes.map((c) => {
                const etat = etatPromo(c, now);
                return (
                  <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2.5 border-b border-[#dcdcdc] py-6 text-[1.0625rem] leading-snug @min-[40rem]:grid-cols-[minmax(0,1fr)_13.125rem_7.5rem] @min-[40rem]:gap-6">
                    {/* Un code qui ne marche plus s'efface un peu, même si l'interrupteur est resté allumé. */}
                    <div className={cn("min-w-0", etat !== "actif" && "text-foreground/80")}>
                      <h2 className={cn("display leading-none wrap-anywhere @min-[40rem]:text-[3.375rem] @min-[40rem]:leading-none", c.code.length > 9 ? "text-[2.125rem]" : "text-[2.5rem]")}>{c.code}</h2>
                      <p className="mt-1.5">
                        <b className="text-xl font-[750] whitespace-nowrap">{promoLabel({ type: c.type === "PERCENT" ? "PERCENT" : "FIXED", value: c.value }, price)}</b>, {c.minSubtotalCents > 0 ? t("minSubtotal", { amount: price(c.minSubtotalCents) }) : t("noMinimum")}
                      </p>
                    </div>
                    <div className="col-start-1 @min-[40rem]:col-start-2">
                      <p>{c.maxUses != null ? t("usedOf", { count: c.usedCount, max: c.maxUses }) : t("used", { count: c.usedCount })}</p>
                      <p className="text-muted-foreground">{c.expiresAt ? t(etat === "fini" ? "ended" : "until", { date: date(c.expiresAt) }) : t("noEnd")}</p>
                      <Supprimer action={deletePromo.bind(null, c.id)} titre={t("confirmTitle", { code: c.code })} description={t("confirmDescription")} label={t("delete", { code: c.code })} />
                    </div>
                    <Interrupteur
                      checked={c.active}
                      action={togglePromo.bind(null, c.id)}
                      label={t("toggle", { code: c.code })}
                      textes={{ on: t(`states.${etat === "arrete" ? "actif" : etat}`), off: t(`states.${etat === "actif" ? "arrete" : etat}`) }}
                      className="col-start-2 row-span-2 row-start-1 flex-col items-end gap-1.5 text-base @min-[40rem]:col-start-3 @min-[40rem]:row-span-1"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <Volet fond="ciel" titre={t("newTitle")} className="self-start lg:mt-3.5">
          <FormulaireCode currency={currency} aujourdhui={calendarDayKey(aujourdhui)} />
        </Volet>
      </div>
    </>
  );
}
