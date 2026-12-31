import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { getTranslations } from "next-intl/server";
import { AvecUneTasse, TASSE } from "@/components/fiche/avec-une-tasse";
import { HautPersonnalisable } from "@/components/fiche/haut-personnalisable";
import { HautSimple } from "@/components/fiche/haut-simple";
import { Suite } from "@/components/fiche/suite";
import { WishlistButton } from "@/components/store/wishlist-button";
import { getUser } from "@/lib/auth";
import { creationDuPanier } from "@/lib/cart";
import { cardInclude, etabliInclude, ratingOf, visibleProductWhere, wishedIds } from "@/lib/catalog";
import { REVENUE_STATUSES } from "@/lib/constants";
import { isColor } from "@/lib/customization";
import { db } from "@/lib/db";
import { produitEtabli } from "@/lib/etabli/produit";
import { ficheInclude } from "@/lib/fiche";
import { enVitrine, produitsParObjet } from "@/lib/home";
import { CATEGORY_FIELDS, localize, PRODUCT_FIELDS } from "@/lib/localize";
import { catalogPath, jsonLdScript, openGraphBase, pageAlternates, schemaPrice, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

const getProduct = cache((slug: string) => db.product.findFirst({ where: { AND: [visibleProductWhere(), { slug }] }, include: ficheInclude }));

/** La tasse à personnaliser en vente, comme on la montre, s'il y en a une. */
const tasseEnVente = async () => enVitrine(produitsParObjet(await db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: "mug", stock: { gt: 0 } }] }, include: etabliInclude })), [TASSE])[0];

/** Autres objets de L'établi : une entrée par produit en vente, pour passer de l'un à l'autre sans rien recharger. */
const objetsPersonnalisables = (locale: string) =>
  db.product
    .findMany({
      where: { AND: [visibleProductWhere(), { customTemplate: { not: "" } }] },
      include: { translations: true, ...etabliInclude },
      orderBy: [{ featured: "desc" }, { createdAt: "asc" }, { id: "asc" }],
    })
    .then((lignes) => lignes.flatMap((p) => produitEtabli(localize(p, locale, PRODUCT_FIELDS)) ?? []));

/** Le clavier d'un téléphone réduit la page au lieu de la recouvrir : le prix et le bouton de L'établi restent visibles. */
export const viewport: Viewport = { interactiveWidget: "resizes-content" };

export async function generateMetadata({ params }: { params: Promise<{ slug: string; locale: string }> }): Promise<Metadata> {
  const { slug, locale } = await params;
  const [raw, { storeName }] = await Promise.all([getProduct(slug), getSettings()]);
  if (!raw) return {};
  const product = localize(raw, locale, PRODUCT_FIELDS);
  const description = product.description.slice(0, 155);
  const alternates = pageAlternates(siteBase(), locale, `/products/${product.slug}`);
  const photo = product.images[0]?.url;
  return {
    title: product.name,
    description,
    alternates,
    // Un openGraph de page remplace celui du layout en entier : on repart de la base commune (nom du site, langue).
    // Sans photo, pas d'openGraph propre : la fiche garde l'image de partage générique.
    ...(photo && { openGraph: { ...openGraphBase(locale, storeName), url: alternates.canonical, title: product.name, description: product.tagline || description, images: [photo] } }),
  };
}

export default async function ProductPage({ params, searchParams }: { params: Promise<{ slug: string; locale: string }>; searchParams: Promise<{ perso?: string | string[]; idee?: string | string[]; couleur?: string | string[]; creation?: string | string[] }> }) {
  const { slug, locale } = await params;
  const raw = await getProduct(slug);
  if (!raw) notFound();
  // Un champ non traduit reste en français : jamais de trou sur la fiche.
  const product = localize(raw, locale, PRODUCT_FIELDS);
  const category = localize(raw.category, locale, CATEGORY_FIELDS);
  const etabli = produitEtabli(product);

  const [settings, user, zones, t, tasse, objets] = await Promise.all([
    getSettings(),
    getUser(),
    db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
    getTranslations("product"),
    // Un article épuisé ne partira pas avec la tasse.
    etabli || product.stock === 0 ? undefined : tasseEnVente(),
    etabli ? objetsPersonnalisables(locale) : [],
  ]);
  const [related, wished, purchased] = await Promise.all([
    db.product.findMany({ where: { AND: [visibleProductWhere(), { categoryId: product.categoryId, id: { not: product.id } }] }, include: cardInclude, take: 4, orderBy: { featured: "desc" } }),
    wishedIds(user?.id),
    user ? db.orderItem.count({ where: { productId: product.id, order: { userId: user.id, status: { in: REVENUE_STATUSES } } } }) : 0,
  ]);
  const buyers = new Set(
    (await db.orderItem.findMany({ where: { productId: product.id, order: { status: { in: REVENUE_STATUSES }, userId: { in: product.reviews.map((r) => r.userId) } } }, select: { order: { select: { userId: true } } } })).map((i) => i.order.userId)
  );

  const { currency } = settings;
  const rating = ratingOf(product.reviews);
  const average = new Intl.NumberFormat(locale === "en" ? "en-GB" : "fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(rating.average);
  const demande = await searchParams;
  const [perso, idee, creation] = [demande.perso, demande.idee, demande.creation].map((v) => (typeof v === "string" ? v : ""));
  const couleur = isColor(demande.couleur) ? demande.couleur : "";
  // « Modifier », dans le panier : la création se rouvre dans L'établi.
  const reprise = etabli && creation ? await creationDuPanier(creation, etabli.id) : null;
  const haut = {
    product,
    category,
    settings,
    zones,
    note: t("ratingLine", { value: average, count: rating.count }),
    favori: <WishlistButton productId={product.id} active={wished.has(product.id)} name={product.name} variant="page" />,
  };

  // Données structurées : la page dans sa langue, son fil d'Ariane (le rayon affiché au-dessus du titre) et le produit.
  const base = siteBase();
  const url = pageAlternates(base, locale, `/products/${product.slug}`).canonical;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "ItemPage", "@id": url, url, name: product.name, inLanguage: locale, breadcrumb: { "@id": `${url}#ariane` }, mainEntity: { "@id": `${url}#produit` } },
      {
        "@type": "BreadcrumbList",
        "@id": `${url}#ariane`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: category.name, item: pageAlternates(base, locale, catalogPath({ category: category.slug })).canonical },
          { "@type": "ListItem", position: 2, name: product.name },
        ],
      },
      {
        "@type": "Product",
        "@id": `${url}#produit`,
        name: product.name,
        description: product.description,
        sku: product.sku,
        url,
        image: product.images.map((i) => new URL(i.url, base).href),
        offers: {
          "@type": "Offer",
          // Les montants sont stockés en unités mineures : 2 500 000 → « 25000 » (ariary).
          price: schemaPrice(product.priceCents),
          priceCurrency: currency,
          availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url,
        },
        ...(rating.count > 0 && { aggregateRating: { "@type": "AggregateRating", ratingValue: rating.average.toFixed(1), reviewCount: rating.count } }),
      },
    ],
  };

  return (
    <>
      {etabli ? (
        <HautPersonnalisable {...haut} etabli={etabli} produits={objets.some((o) => o.id === etabli.id) ? objets : [etabli, ...objets]} perso={perso} idee={idee} couleur={couleur} creation={reprise ? creation : ""} reprise={reprise} />
      ) : (
        <HautSimple {...haut} />
      )}
      {tasse && <AvecUneTasse tasse={tasse} />}
      <Suite
        // Même largeur que le haut de la page.
        cadre="mx-auto w-full max-w-[1440px] px-4 sm:px-6 lg:px-10"
        descriptif={!etabli}
        product={product}
        average={average}
        related={related}
        currency={currency}
        wished={wished}
        connecte={Boolean(user)}
        mine={product.reviews.find((r) => r.userId === user?.id)}
        purchased={purchased > 0}
        buyers={buyers}
      />
      {/* Données structurées pour les moteurs de recherche. */}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    </>
  );
}
