import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Plus } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { FlashToast } from "@/components/admin/actions";
import { Bande, boutonNoir, enTete, Pages, Puces, Recherche, tableau, Vide } from "@/components/admin/kit";
import { FiltreRayon, LigneProduit, type ProduitListe } from "@/components/admin/produits";
import { Link } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { broderieCachee, compterFiltres, dansFiltre, FILTRES, prixBoutique } from "@/lib/liste-produits";
import { PRODUCT_FIELDS, untranslatedFields } from "@/lib/localize";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { vignetteDe } from "@/lib/vignette-produit";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.products");
  return { title: t("metaTitle") };
}

const PER_PAGE = 12;

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ f?: string; q?: string; category?: string; page?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const filtre = FILTRES.find((f) => f === sp.f) ?? "tout";
  const q = sp.q?.trim() ?? "";
  const text: Prisma.StringFilter = { contains: q, mode: "insensitive" }; // « TASSE » trouve « Tasse en grès »
  const [{ currency }, rayons, liste, t, tp, locale] = await Promise.all([
    getSettings(),
    db.category.findMany({ orderBy: { position: "asc" }, select: { id: true, name: true } }),
    // Tout le catalogue, en quelques colonnes : les filtres se comptent sur les totaux par taille.
    // Par date de création : un stock changé ne déplace pas sa ligne.
    db.product.findMany({
      where: { ...(q && { OR: [{ name: text }, { sku: text }] }), ...(sp.category && { categoryId: sp.category }) },
      orderBy: [{ createdAt: "desc" }, { name: "asc" }],
      select: { id: true, status: true, stock: true, customTemplate: true, variants: { select: { label: true, color: true, stock: true } } },
    }),
    getTranslations("admin.products"),
    getTranslations("admin.product"),
    getLocale(),
  ]);
  const nombres = compterFiltres(liste);
  const retenus = liste.filter((p) => dansFiltre(p, filtre)).map((p) => p.id);
  const pages = Math.max(1, Math.ceil(retenus.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(sp.page ?? "1") || 1));
  const ids = retenus.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const lignes = await db.product.findMany({
    where: { id: { in: ids } },
    include: { category: true, images: { orderBy: { position: "asc" }, take: 1 }, variants: { orderBy: { position: "asc" } }, translations: true, printAreas: true },
  });
  lignes.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));

  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const produits = lignes.map((p): ProduitListe => {
    // Langues où un champ rempli en français n'est pas traduit (même règle que les onglets de la fiche).
    const [en, mg] = ["en", "mg"].map((l) => untranslatedFields(p, p.translations.find((tr) => tr.locale === l), PRODUCT_FIELDS).length > 0);
    const { cents, technique, brodeCents } = prixBoutique(p);
    const tailles = broderieCachee(p);
    return {
      id: p.id,
      nom: p.name,
      rayon: p.category.name,
      brouillon: p.status === "DRAFT" ? tp("statuses.DRAFT") : null,
      aTraduire: en || mg ? t(`toTranslate.${en && mg ? "both" : en ? "en" : "mg"}`) : null,
      vignette: vignetteDe(p),
      prix: {
        montant: prix(cents),
        // Le prix barré du vendeur est celui de l'objet nu : il monte avec la face faite, comme le prix.
        barre: p.compareAtCents ? prix(p.compareAtCents + cents - p.priceCents) : null,
        detail: technique && (brodeCents === null ? t(`techniques.${technique}`) : t("printedEmbroidered", { price: prix(brodeCents) })),
      },
      broderie: tailles.length === 0 ? null : tailles[0] === "" ? t("embroideryHiddenOne") : t("embroideryHidden", { count: tailles.length, sizes: tailles.join(", ") }),
      stock: p.stock,
      cases: p.variants.map(({ id, label, color, stock }) => ({ id, label, color, stock })),
    };
  });

  const params = { f: filtre === "tout" ? undefined : filtre, q: q || undefined, category: sp.category };
  const href = (patch: Record<string, string | undefined>) => {
    const suite = new URLSearchParams(Object.entries({ ...params, ...patch }).flatMap(([k, v]) => (v ? [[k, v]] : [])));
    return suite.size ? `/admin/products?${suite}` : "/admin/products";
  };
  const th = enTete;
  const ajouter = (
    <Link href="/admin/products/new" className={boutonNoir}>
      <Plus aria-hidden /> {t("add")}
    </Link>
  );

  return (
    <>
      <FlashToast messages={{ created: t("flashCreated"), updated: t("flashUpdated") }} />
      <Bande fond="rose" titre={t("title")} texte={t("description")}>
        {ajouter}
      </Bande>
      <div className="grid grid-cols-[minmax(0,1fr)] pt-6.5 md:pt-9">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-x-5 gap-y-2.5 xl:grid-cols-[minmax(0,1fr)_15.625rem] xl:items-center">
          <Recherche action="/admin/products" placeholder={t("searchPlaceholder")} defaultValue={q} hidden={{ f: params.f, category: sp.category }} className="md:w-full xl:order-last" />
          <Puces
            current={filtre}
            puces={FILTRES.filter((f) => f !== "archive" || nombres.archive > 0 || filtre === "archive").map((f) => ({ value: f, label: t(`filters.${f}`), href: href({ f: f === "tout" ? undefined : f }), count: nombres[f] }))}
          />
        </div>
        <div className="mt-1.5 mb-1 lg:mb-3.5">
          <FiltreRayon rayon={sp.category ?? ""} rayons={rayons} params={{ f: params.f, q: params.q }} />
        </div>
        {produits.length === 0 ? (
          liste.length === 0 && !q && !sp.category ? (
            <Vide titre={t("emptyTitle")} texte={t("emptyText")}>
              {ajouter}
            </Vide>
          ) : (
            <Vide titre={t("emptyFilteredTitle")} texte={t("emptyFiltered")} />
          )
        ) : (
          <table role="table" className={cn(tableau, "max-lg:block")}>
            <thead role="rowgroup" className="max-lg:hidden">
              <tr role="row">
                <th role="columnheader" scope="col" className={cn(th, "relative w-[11%]")}>
                  <span className="sr-only">{t("colPhoto")}</span>
                </th>
                <th role="columnheader" scope="col" className={cn(th, "w-[39%]")}>{t("colProduct")}</th>
                <th role="columnheader" scope="col" className={cn(th, "w-[25%]")}>{t("colPrice")}</th>
                <th role="columnheader" scope="col" className={cn(th, "w-[25%]")}>{t("colStock")}</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="max-lg:block">
              {produits.map((p) => (
                <LigneProduit key={p.id} produit={p} rafraichir={filtre !== "bas"} />
              ))}
            </tbody>
          </table>
        )}
        <Pages page={page} pages={pages} href={(n) => href({ page: n > 1 ? String(n) : undefined })} />
      </div>
    </>
  );
}
