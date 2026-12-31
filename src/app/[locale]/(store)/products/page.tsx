import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { pilule } from "@/components/catalogue/pilule";
import { Rayons } from "@/components/catalogue/rayons";
import { ORDRE_RESTE, RESTE_MAX, Vitrine } from "@/components/catalogue/vitrine";
import { Section } from "@/components/home/section";
import { PageHaut } from "@/components/store/page-haut";
import { ProductCard } from "@/components/store/product-card";
import { SortSelect } from "@/components/store/sort-select";
import { buttonVariants } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getUser } from "@/lib/auth";
import { cardInclude, etabliInclude, visibleProductWhere, wishedIds } from "@/lib/catalog";
import { estVitrine, type ParamsCatalogue as Params } from "@/lib/catalogue";
import { db } from "@/lib/db";
import { currencyLabel, parseAmountToCents } from "@/lib/format";
import { CATEGORY_FIELDS, localize } from "@/lib/localize";
import { catalogPath, pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

const PER_PAGE = 12;

const getCategories = () => db.category.findMany({ orderBy: { position: "asc" }, include: { translations: true } });

export async function generateMetadata({ searchParams }: { searchParams: Promise<Params> }): Promise<Metadata> {
  const [sp, locale, t] = await Promise.all([searchParams, getLocale(), getTranslations("catalog")]);
  const q = sp.q?.trim().slice(0, 80);
  if (q) return { title: t("searchTitle", { q }), robots: { index: false } };
  const page = Number.parseInt(sp.page ?? "1");
  const found = sp.category ? await db.category.findUnique({ where: { slug: sp.category }, include: { translations: true } }) : null;
  // Canonique : le rayon (s'il existe) et la page ; le tri et les filtres renvoient vers la liste de référence (catalogPath).
  const alternates = pageAlternates(siteBase(), locale, catalogPath({ category: found?.slug, page }));
  if (found) {
    const c = localize(found, locale, CATEGORY_FIELDS);
    return { title: c.name, description: c.description, alternates };
  }
  return { title: sp.sale ? t("sale") : t("all"), alternates };
}

export default async function CataloguePage({ searchParams }: { searchParams: Promise<Params> }) {
  const sp = await searchParams;
  const [settings, user, rawCategories, locale, t] = await Promise.all([getSettings(), getUser(), getCategories(), getLocale(), getTranslations("catalog")]);
  // Un rayon sans produit en vente n'est proposé nulle part, sauf s'il est celui de l'adresse.
  const remplis = await db.category.findMany({ where: { products: { some: visibleProductWhere() } }, select: { id: true } });
  const ouverts = new Set(remplis.map((c) => c.id));
  const categories = rawCategories.filter((c) => ouverts.has(c.id) || c.slug === sp.category).map((c) => localize(c, locale, CATEGORY_FIELDS));

  if (estVitrine(sp)) {
    const visible = visibleProductWhere();
    const [produits, reste, wished] = await Promise.all([
      db.product.findMany({ where: { AND: [visible, { customTemplate: { not: "" } }] }, include: { ...cardInclude, ...etabliInclude } }),
      db.product.findMany({ where: { AND: [visible, { customTemplate: "", stock: { gt: 0 } }] }, include: cardInclude, orderBy: ORDRE_RESTE, take: RESTE_MAX }),
      wishedIds(user?.id),
    ]);
    // Rien à personnaliser : la page serait une promesse vide, la liste montre ce qu'il y a (ou dit qu'il n'y a rien).
    if (produits.length > 0) {
      const rayons = categories.map((c) => ({ cle: c.slug, nom: c.name, href: `/products?category=${c.slug}` }));
      return <Vitrine {...{ produits, reste, rayons, wished }} currency={settings.currency} />;
    }
  }

  const category = categories.find((c) => c.slug === sp.category);
  const q = sp.q?.trim().slice(0, 80) ?? "";
  const min = sp.min ? parseAmountToCents(sp.min) : NaN;
  const max = sp.max ? parseAmountToCents(sp.max) : NaN;
  const sort = sp.sort ?? "featured";
  const page = Math.max(1, Number.parseInt(sp.page ?? "1") || 1);

  // La recherche porte sur le français de référence et sur les traductions : « basket » doit trouver un panier.
  // PostgreSQL compare à la lettre près : sans `insensitive`, « CAFÉ » ne trouverait pas « café ».
  const text: Prisma.StringFilter = { contains: q, mode: "insensitive" };
  const matches = (field: "name" | "tagline" | "description") => [{ [field]: text }, { translations: { some: { [field]: text } } }];
  const where: Prisma.ProductWhereInput = {
    AND: [
      visibleProductWhere(),
      ...(q ? [{ OR: [...matches("name"), ...matches("tagline"), ...matches("description")] }] : []),
    ],
    ...(category && { categoryId: category.id }),
    ...(sp.stock && { stock: { gt: 0 } }),
    ...(sp.sale && { compareAtCents: { not: null } }),
    ...((Number.isFinite(min) || Number.isFinite(max)) && {
      priceCents: { ...(Number.isFinite(min) && { gte: min }), ...(Number.isFinite(max) && { lte: max }) },
    }),
  };
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    sort === "price-asc" ? [{ priceCents: "asc" }] : sort === "price-desc" ? [{ priceCents: "desc" }] : sort === "newest" ? [{ createdAt: "desc" }] : [{ featured: "desc" }, { createdAt: "desc" }];

  const [total, products, wished] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({ where, include: cardInclude, orderBy, skip: (page - 1) * PER_PAGE, take: PER_PAGE }),
    wishedIds(user?.id),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  const href = (patch: Partial<Params>) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, page: undefined, ...patch })) if (v) next.set(k, String(v));
    const s = next.toString();
    return s ? `/products?${s}` : "/products";
  };
  /** La première page garde un paramètre : sans aucun, l'adresse est celle de la vitrine. */
  const pageHref = (n: number) => href(n > 1 ? { page: String(n) } : { sort: sp.sort ?? "featured" });
  const hasFilters = !!(sp.min || sp.max || sp.stock || sp.sale);
  // Rien à montrer : une recherche ou un filtre peut l'expliquer (la page lue au-delà de la dernière aussi). « Promotions »
  // seul (lien de la navigation) : il n'y a aucun prix réduit en ce moment. Sinon le rayon, ou tout le catalogue, n'a encore
  // aucun article en ligne ; le rayon et le tri ne retirent rien.
  const otherFilters = !!(q || sp.min || sp.max || sp.stock);
  const empty = total > 0 || otherFilters ? "noMatch" : sp.sale ? "noSale" : category ? "emptyAisle" : "emptyAll";
  const emptyCopy = {
    noMatch: [t("emptyTitle"), t("emptyText")],
    noSale: [t("emptySaleTitle"), t("emptySaleText")],
    emptyAisle: [t("emptyAisleTitle"), t("emptyAisleText")],
    emptyAll: [t("emptyAllTitle"), t("emptyAllText")],
  }[empty];
  const title = q ? t("results", { q }) : sp.sale && !category ? t("sale") : (category?.name ?? t("all"));
  const priceInput = "h-12 w-24 min-w-0 rounded-full border-2 border-foreground bg-white px-5 text-base tabular-nums placeholder:text-muted-foreground";

  const filters = (
    <form action={`/${locale}/products`} className="flex flex-wrap items-end gap-x-5 gap-y-4">
      {sp.category && <input type="hidden" name="category" value={sp.category} />}
      {q && <input type="hidden" name="q" value={q} />}
      {sp.sort && <input type="hidden" name="sort" value={sp.sort} />}
      <fieldset className="min-w-0">
        <legend className="text-base font-[650]">{t("price", { currency: currencyLabel(settings.currency) })}</legend>
        <div className="mt-1.5 flex items-center gap-2">
          <input name="min" inputMode="decimal" defaultValue={sp.min} placeholder={t("min")} aria-label={t("minLabel")} className={priceInput} />
          <span className="text-muted-foreground" aria-hidden>
            –
          </span>
          <input name="max" inputMode="decimal" defaultValue={sp.max} placeholder={t("max")} aria-label={t("maxLabel")} className={priceInput} />
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <label className={pilule(false, "cursor-pointer gap-2.5")}>
          <input type="checkbox" name="stock" value="1" defaultChecked={!!sp.stock} className="size-5 accent-[var(--primary)]" />
          {t("inStock")}
        </label>
        <label className={pilule(false, "cursor-pointer gap-2.5")}>
          <input type="checkbox" name="sale" value="1" defaultChecked={!!sp.sale} className="size-5 accent-[var(--primary)]" />
          {t("onSale")}
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="submit" className={pilule(true)}>
          {t("apply")}
        </button>
        {hasFilters && (
          <Link href={href({ min: undefined, max: undefined, stock: undefined, sale: undefined })} className="flex min-h-11 items-center font-[650] underline underline-offset-4">
            {t("clear")}
          </Link>
        )}
      </div>
    </form>
  );

  // Aucun article en ligne : ni rayon à ouvrir, ni liste à trier.
  const vide = products.length === 0 && empty === "emptyAll";

  return (
    <>
      <PageHaut fond="lilas" titre={title} taille="text-[clamp(2.5rem,12.8cqw,5rem)] lg:text-[6.1cqw]">
        {category?.description && !q && <p className="mb-2 max-w-md">{category.description}</p>}
        <p className="font-bold tabular-nums" role="status">
          {t("count", { count: total })}
        </p>
      </PageHaut>

      <Section fond="bg-white" className="pt-3 pb-14 lg:pt-6.5 lg:pb-22.5">
        {!vide && (
          <>
            <Rayons
              label={t("aisles")}
              rayons={[{ slug: undefined as string | undefined, name: t("allAisles") }, ...categories].map((c) => ({
                cle: c.slug ?? "all",
                nom: c.name,
                href: href({ category: c.slug, q: undefined }),
                actif: c.slug === category?.slug,
              }))}
            />

            <div className="relative mt-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-4 lg:mt-6 lg:gap-x-8 lg:items-end">
              {/* Un seul formulaire : replié derrière une case à cocher sur téléphone, toujours visible sur grand écran. */}
              <div className="min-w-0">
                {/* Sur grand écran, les filtres sont toujours dépliés : la case n'y sert à rien et disparaît (ni focus, ni lecture). */}
                <input id="filtres" type="checkbox" defaultChecked={hasFilters} className="peer sr-only lg:hidden" />
                <label
                  htmlFor="filtres"
                  className={pilule(false, "w-fit cursor-pointer gap-2 peer-checked:bg-muted peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-ring lg:hidden")}
                >
                  <SlidersHorizontal className="size-4" aria-hidden />
                  {t("filters")}
                </label>
                <div className="hidden pt-4 peer-checked:block lg:block lg:pt-0">{filters}</div>
              </div>
              <SortSelect value={sort} />
            </div>
          </>
        )}

        {products.length === 0 ? (
          <div className="mt-10 max-w-xl pb-10 lg:mt-14">
            <p className="display text-4xl lg:text-5xl">{emptyCopy[0]}</p>
            <p className="mt-4 text-lg">{emptyCopy[1]}</p>
            {/* Sur « tous les produits » sans recherche ni filtre, le lien ramènerait à la même page. */}
            {empty !== "emptyAll" && (
              <Link href="/products" className={`${buttonVariants({ size: "2xl" })} mt-7`}>
                {t("emptyCta")}
              </Link>
            )}
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 gap-x-3.5 gap-y-9.5 md:grid-cols-3 lg:mt-11 lg:grid-cols-4 lg:gap-x-5 lg:gap-y-14">
            {products.map((p, i) => (
              <ProductCard
                key={p.id}
                product={p}
                currency={settings.currency}
                wished={wished.has(p.id)}
                priority={i < 4}
                sizes="(min-width: 1440px) 325px, (min-width: 1024px) calc(25vw - 35px), (min-width: 768px) calc(33vw - 25px), (min-width: 640px) calc(50vw - 31px), calc(50vw - 23px)"
              />
            ))}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label={t("pagination")} className="mt-12 flex flex-wrap items-center gap-1 lg:mt-16">
            {page > 1 && (
              <Link href={pageHref(page - 1)} className={buttonVariants({ size: "icon-md", variant: "ghost", className: "size-11" })} aria-label={t("prev")}>
                <ChevronLeft aria-hidden />
              </Link>
            )}
            {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
              <Link
                key={n}
                href={pageHref(n)}
                aria-current={n === page ? "page" : undefined}
                aria-label={t("page", { n })}
                className={buttonVariants({ size: "icon-md", variant: n === page ? "default" : "ghost", className: "size-11 text-base font-[650] tabular-nums" })}
              >
                {n}
              </Link>
            ))}
            {page < pages && (
              <Link href={pageHref(page + 1)} className={buttonVariants({ size: "icon-md", variant: "ghost", className: "size-11" })} aria-label={t("next")}>
                <ChevronRight aria-hidden />
              </Link>
            )}
          </nav>
        )}
      </Section>
    </>
  );
}
