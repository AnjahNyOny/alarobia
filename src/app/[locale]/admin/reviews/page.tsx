import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { deleteReview, setReviewStatus } from "@/actions/admin/reviews";
import { ImageProduit } from "@/components/admin/image-produit";
import { Interrupteur, Supprimer } from "@/components/admin/interrupteur";
import { Bande, Pages, Puces, Vide } from "@/components/admin/kit";
import { Stars } from "@/components/store/stars";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoment } from "@/lib/format";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.reviews");
  return { title: t("metaTitle") };
}

async function publier(id: string, published: boolean) {
  "use server";
  await setReviewStatus(id, published ? "PUBLISHED" : "HIDDEN");
}

const PAR_PAGE = 20;

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = sp.status === "HIDDEN" || sp.status === "PUBLISHED" ? sp.status : undefined;
  const where = status ? { status } : {};
  const [counts, note, t, tc, locale] = await Promise.all([
    db.review.groupBy({ by: ["status"], _count: true }),
    db.review.aggregate({ where: { status: "PUBLISHED" }, _avg: { rating: true } }),
    getTranslations("admin.reviews"),
    getTranslations("admin.common"),
    getLocale(),
  ]);
  const nombre = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const total = nombre("PUBLISHED") + nombre("HIDDEN");
  const pages = Math.max(1, Math.ceil((status ? nombre(status) : total) / PAR_PAGE));
  // Page vidée par une suppression, ou adresse modifiée à la main : la plus proche qui existe.
  const page = Math.min(pages, Math.max(1, Math.floor(Number(sp.page)) || 1));
  const avis = await db.review.findMany({
    where,
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * PAR_PAGE,
    take: PAR_PAGE,
    include: { user: { select: { name: true } }, product: { select: { name: true, slug: true, customTemplate: true, customColors: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } } } },
  });
  const cetteAnnee = madagascarTime().getFullYear();
  const lien = (s: string | undefined, p = 1) => {
    const params = new URLSearchParams({ ...(s && { status: s }), ...(p > 1 && { page: String(p) }) });
    return `/admin/reviews${params.size ? `?${params}` : ""}`;
  };
  return (
    <>
      <Bande fond="rose" titre={t("title")} texte={t("description")}>
        {note._avg.rating != null && (
          <div className="md:text-right">
            <p className="text-5xl leading-[0.9] font-extrabold tracking-[-0.045em] md:text-7xl md:leading-[0.9]">{new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(note._avg.rating)}</p>
            <p className="mt-2 text-[1.0625rem] leading-snug">{t("average")}</p>
          </div>
        )}
      </Bande>
      <div className="pt-5 pb-6 md:pt-7.5">
        <Puces
          current={status ?? ""}
          puces={[
            { value: "", label: tc("all"), href: lien(undefined), count: total },
            { value: "PUBLISHED", label: t("tabPublished"), href: lien("PUBLISHED"), count: nombre("PUBLISHED") },
            { value: "HIDDEN", label: t("tabHidden"), href: lien("HIDDEN"), count: nombre("HIDDEN") },
          ]}
        />
        {avis.length === 0 ? (
          total === 0 ? <Vide titre={t("emptyTitle")} texte={t("emptyText")} /> : <Vide titre={status === "HIDDEN" ? t("emptyHidden") : t("emptyPublished")} />
        ) : (
          <ul>
            {avis.map((a) => (
              <li key={a.id} className="grid grid-cols-[minmax(0,1fr)] items-center gap-3.5 border-b border-[#dcdcdc] py-7 text-[1.0625rem] md:grid-cols-[7.5rem_minmax(0,1fr)_auto] md:gap-x-6 xl:grid-cols-[11.25rem_minmax(0,1fr)_10.625rem] xl:gap-8.5">
                <div className="flex md:justify-center">
                  <ImageProduit produit={a.product} taille={150} className="max-h-32 max-w-30 xl:max-h-40 xl:max-w-37.5" photoClassName="size-30 rounded-[1.6rem] xl:size-37.5" />
                </div>
                <div className={cn("min-w-0", a.status === "HIDDEN" && "text-muted-foreground")}>
                  <Stars value={a.rating} className="[&>svg]:size-5.5 [&>svg]:stroke-[1.6] [&>svg]:text-foreground" />
                  <p className="my-2.5 max-w-150 text-[1.375rem] leading-[1.2] font-[650] tracking-[-0.025em] wrap-anywhere whitespace-pre-line md:my-3 xl:text-[1.6875rem]">{a.comment}</p>
                  <p className="wrap-anywhere">{t("by", { name: a.user.name, date: formatMoment(a.createdAt, locale, madagascarTime(a.createdAt).getFullYear() === cetteAnnee ? "day" : "long") })}</p>
                  <Link href={`/products/${a.product.slug}`} className="inline-flex min-h-6 items-center text-muted-foreground underline-offset-4 wrap-anywhere hover:text-foreground hover:underline">
                    {a.product.name}
                  </Link>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 md:flex-col md:items-start">
                  <Interrupteur checked={a.status === "PUBLISHED"} action={publier.bind(null, a.id)} label={t("publish", { name: a.user.name })} textes={{ on: t("published"), off: t("hidden") }} />
                  <Supprimer action={deleteReview.bind(null, a.id)} titre={t("confirmTitle")} description={t("confirmDescription")} label={t("delete", { name: a.user.name })} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <Pages page={page} pages={pages} href={(p) => lien(status, p)} />
      </div>
    </>
  );
}
