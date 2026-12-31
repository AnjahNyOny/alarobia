import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Creation } from "@/components/creations/creation";
import { Harona } from "@/components/creations/harona";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { grandBouton, Section, tailles } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { db } from "@/lib/db";
import { weekdayName } from "@/lib/format";
import { enVitrine, produitsParObjet, type Modele } from "@/lib/home";
import { announcedPayment, openOperators, operatorList } from "@/lib/payment";
import { pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { techniquesVendues } from "@/lib/vitrine";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("about")]);
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(siteBase(), locale, "/about") };
}

// Une semaine quelconque commençant un lundi : seuls les noms des jours servent.
const WEEK = Array.from({ length: 7 }, (_, i) => new Date(2026, 10, 16 + i));

const TITRE = "display text-[clamp(2.5rem,11.8cqw,4.75rem)] break-words lg:text-[5.55cqw]";
const DEUX = "grid grid-cols-[minmax(0,1fr)] items-center gap-8.5 py-12 lg:grid-cols-2 lg:gap-20";

/** La casquette de « Fait ici, un par un ». */
const CASQUETTE: Modele = { objet: "casquette", creation: "harona", couleur: "#FFD0E4" };

export default async function AboutPage() {
  const [settings, produits, locale, t, tp] = await Promise.all([
    getSettings(),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: etabliInclude }),
    getLocale(),
    getTranslations("about"),
    getTranslations("payment"),
  ]);
  // Brodée seulement si une casquette se brode vraiment, dans cette couleur.
  const [enVente] = enVitrine(produitsParObjet(produits), [CASQUETTE]);
  const { autres } = techniquesVendues(produits);
  // Les moyens de paiement réellement ouverts, comme à la commande.
  const annonce = announcedPayment(settings);
  return (
    <>
      <HaronaFormes />
      {/* Même remontée sous l'en-tête que PageHaut, dont le titre serait trop grand ici : c'est la semaine qu'on lit. */}
      <section data-entete="lilas" className="relative -mt-16 overflow-hidden bg-lilas lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="px-4 pt-21.5 pb-10 sm:px-6 lg:px-10 lg:pt-31.5 lg:pb-17.5">
            <h1 className="text-lg font-bold lg:text-2xl">{t("title")}</h1>
            <ol aria-label={t("week")} className="mt-4.5 -ml-[0.03em] lg:mt-6.5">
              {WEEK.map((day) => (
                <li key={day.getDay()} className="flex items-baseline gap-3 lg:gap-5">
                  <span lang="mg" className={cn("display leading-[0.98]! lowercase", day.getDay() === 3 ? "text-[19.7cqw] lg:text-[13.6cqw]" : "text-[8.7cqw] text-foreground/72 lg:text-[5.15cqw]")}>
                    {weekdayName(day, "mg")}
                  </span>
                  {locale !== "mg" && <span className="lg:text-lg">{weekdayName(day, locale)}</span>}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <Section fond="bg-white" className={DEUX} aria-labelledby="marche-titre">
        <div>
          <h2 id="marche-titre" className={TITRE}>
            {t("market")}
          </h2>
          <p className="mt-6 max-w-130 text-lg lg:text-[1.1875rem]">{t("marketText")}</p>
        </div>
        <Harona mot="alarobia" className="mx-auto w-67.5 max-w-full lg:w-[29.9cqw]" />
      </Section>

      <Section fond="bg-orange" className={DEUX} aria-labelledby="fait-titre">
        <div className="flex items-end justify-center gap-5">
          <div className="w-[46cqw] max-w-75 lg:w-[20.8cqw] lg:max-w-none">
            <Creation objet="tasse" creation="debout" nom="Hery" alt={t("cupAlt")} sizes={tailles(300, "46vw")} />
          </div>
          <div className="w-[38cqw] max-w-65 lg:w-[18cqw] lg:max-w-none">
            <Creation {...CASQUETTE} imprime={!enVente || enVente.imprime} nom="Soa" alt={t("capAlt")} sizes={tailles(260, "38vw")} />
          </div>
        </div>
        <div>
          <h2 id="fait-titre" className={TITRE}>
            {t("made")}
          </h2>
          <p className="mt-6 max-w-120 text-lg lg:text-[1.1875rem]">{t("madeText", { autres })}</p>
          <p className="mt-3 max-w-120 text-lg lg:text-[1.1875rem]">{annonce === "cod" ? t("payCod") : t(annonce === "both" ? "pay" : "payMobile", { operators: tp("operators", operatorList(openOperators(settings))) })}</p>
        </div>
      </Section>

      <Section fond="bg-jaune" className="flex flex-col items-start gap-7 py-12" aria-labelledby="votre-titre">
        <h2 id="votre-titre" className="display text-[clamp(2.75rem,13.85cqw,5.5rem)] break-words lg:text-[7.65cqw]">
          {t("yours")}
        </h2>
        <Link href="/products" className={grandBouton(undefined, "lg:min-w-67.5")}>
          {t("cta")}
        </Link>
      </Section>
    </>
  );
}
