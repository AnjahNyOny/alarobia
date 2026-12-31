import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { grandBouton, Section, TITRE } from "@/components/home/section";
import { NewsletterForm } from "@/components/store/newsletter-form";
import { eventailDe, exempleDe, lienExemple } from "@/components/wednesday/exemples";
import { GrandObjet } from "@/components/wednesday/objet";
import { Precedents } from "@/components/wednesday/precedents";
import { Link } from "@/i18n/navigation";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { customizerOptions } from "@/lib/customization";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";
import { cn } from "@/lib/utils";
import { choixDuMercredi, jourEnBase, jourEtMois, phraseDuMercredi, PRECEDENTS_MAX } from "@/lib/wednesday";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("wednesday")]);
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(siteBase(), locale, "/wednesday") };
}

const include = { translations: true, images: { orderBy: { position: "asc" }, take: 1 }, ...etabliInclude } as const;

/** Une phrase longue, ou un mot qui ne tiendrait pas dans la colonne, s'écrit plus petit. */
const estLongue = (phrase: string) => phrase.length > 34 || phrase.split(/\s+/).some((mot) => mot.length > 11);

export default async function WednesdayPage() {
  const aujourdhui = madagascarTime();
  const [{ currency }, locale, t, th, lignes] = await Promise.all([
    getSettings(),
    getLocale(),
    getTranslations("wednesday"),
    getTranslations("home"),
    // Les mercredis à venir et les produits retirés de la vente ne sortent pas de la base.
    db.wednesdayPick.findMany({
      where: { date: { lte: jourEnBase(aujourdhui) }, product: visibleProductWhere() },
      orderBy: { date: "desc" },
      take: PRECEDENTS_MAX + 1,
      include: { product: { include } },
    }),
  ]);
  const { enCours, precedents } = choixDuMercredi(lignes, aujourdhui);
  // Sans choix cette semaine : la dernière nouveauté en stock.
  const produit = enCours?.product ?? (await db.product.findFirst({ where: { AND: [visibleProductWhere(), { stock: { gt: 0 } }] }, orderBy: { createdAt: "desc" }, include }));

  const nomDe = (p: NonNullable<typeof produit>) => localize(p, locale, PRODUCT_FIELDS);
  const photoDe = (p: NonNullable<typeof produit>) => (p.images[0] ? { url: p.images[0].url, alt: nomDe(p).name } : null);
  const titre = enCours ? (phraseDuMercredi(enCours, locale) ?? t("phrase")) : t("nouveautes");
  const longue = estLongue(titre);

  const exemple = produit && exempleDe(produit);
  const creation = produit && customizerOptions(produit);
  const prixCents = !produit ? 0 : exemple ? exemple.prixCents : creation ? produit.priceCents + creation.surchargeCents : produit.priceCents;

  return (
    <>
      {/* La section passe sous l'en-tête, qui prend sa couleur (globals.css, `data-entete`). */}
      <section data-entete="jaune" className="relative -mt-16 overflow-hidden bg-jaune lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div
            className={cn(
              "grid grid-cols-[minmax(0,1fr)] gap-y-6.5 px-4 pt-21 pb-10 sm:px-6 lg:px-10 lg:pt-30 lg:pb-16",
              produit && "lg:min-h-[62.5cqw] lg:grid-cols-[45.8cqw_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-y-8.5",
            )}
          >
            <h1 className={cn("display break-words", longue ? "text-[clamp(2.25rem,12.3cqw,5rem)] lg:text-[6.6cqw]" : "text-[clamp(2.75rem,15.9cqw,6rem)] lg:text-[9.17cqw]")}>{titre}</h1>
            {produit ? (
              <>
                <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
                  <GrandObjet exemple={exemple} gourdes={eventailDe(produit)} photo={photoDe(produit)} alt={exemple ? th(`objets.${exemple.objet}.alt`) : nomDe(produit).name} />
                </div>
                <div className="text-lg lg:text-[1.3125rem]">
                  <p className="max-w-115">
                    <b className="block font-bold">{nomDe(produit).name}</b>
                    {nomDe(produit).tagline}
                  </p>
                  <p className="mt-2.5 mb-4.5">
                    <b className="block text-[2.5rem] leading-tight font-extrabold tracking-[-0.04em] tabular-nums lg:text-[3.375rem]">{formatPrice(prixCents, currency, locale)}</b>
                    {creation && <span className="block text-[1.0625rem]">{t("avecCreation")}</span>}
                  </p>
                  <Link href={lienExemple(produit, exemple)} prefetch={false} className={grandBouton(undefined, "lg:min-w-75")}>
                    {creation && creation.textMax > 0 ? t("prenom") : t("voir")}
                  </Link>
                  {!enCours && (
                    <p className="mt-2">
                      <Link href="/products?sort=newest" className="inline-flex min-h-11 items-center text-[1.0625rem] font-[650] underline underline-offset-4">
                        {t("toutes")}
                      </Link>
                    </p>
                  )}
                </div>
              </>
            ) : (
              <p className="max-w-115 text-lg lg:text-[1.3125rem]">{t("vide")}</p>
            )}
          </div>
        </div>
      </section>

      {precedents.length > 0 && (
        <Precedents
          titre={t("avant")}
          precedents={precedents.map(({ id, date, product }) => {
            const montre = exempleDe(product);
            return { id, jour: jourEtMois(date, locale), nom: nomDe(product).name, href: lienExemple(product, montre), exemple: montre, photo: photoDe(product) };
          })}
        />
      )}

      <Section fond="bg-primary text-primary-foreground" aria-labelledby="lettre-titre" className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2 lg:items-end lg:gap-15">
        <h2 id="lettre-titre" className={cn(TITRE, "text-[clamp(2.25rem,12.8cqw,5rem)] lg:text-[6.1cqw]")}>
          {t("lettre.titre")}
        </h2>
        <div>
          <NewsletterForm grand={{ label: t("lettre.champ"), bouton: t("lettre.bouton") }} />
          <p className="mt-3.5">{t("lettre.texte")}</p>
        </div>
      </Section>
    </>
  );
}
