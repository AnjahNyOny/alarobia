import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { DeuxColonnes } from "@/components/info/deux-colonnes";
import { FormulaireContact } from "@/components/info/formulaire-contact";
import { OuvreAncre } from "@/components/info/ouvre-ancre";
import { LienWhatsapp } from "@/components/store/lien-whatsapp";
import { PageHaut } from "@/components/store/page-haut";
import { Zones, zonesAffichees } from "@/components/store/zones";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { announcedPayment, openOperators, operatorList } from "@/lib/payment";
import { CONTACT_MESSAGE_MAX } from "@/lib/schemas";
import { pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { techniquesVendues } from "@/lib/vitrine";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("help")]);
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(siteBase(), locale, "/help") };
}

const QUESTIONS = ["photo", "technique", "time", "mistake", "custom", "group", "account", "promo", "soldOut"] as const;
const TEXTE = "max-w-140 text-[1.0625rem] lg:text-lg";

function Question({ id, titre, open, children }: { id?: string; titre: string; open?: boolean; children: ReactNode }) {
  return (
    <details id={id} open={open} className="group scroll-mt-20 py-1.5 lg:scroll-mt-6">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-5 text-[1.3125rem] leading-tight font-[750] text-balance tracking-[-0.02em] [&::-webkit-details-marker]:hidden">
        {titre}
        <span aria-hidden="true" className="shrink-0 text-3xl leading-none font-medium group-open:hidden">
          +
        </span>
        <span aria-hidden="true" className="hidden shrink-0 text-3xl leading-none font-medium group-open:block">
          −
        </span>
      </summary>
      <div className="pt-1 pb-3.5">{children}</div>
    </details>
  );
}

export default async function HelpPage() {
  const [s, zones, produits, locale, td, t, tp] = await Promise.all([
    getSettings(),
    db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: etabliInclude }),
    getLocale(),
    getTranslations("delivery"),
    getTranslations("help"),
    getTranslations("payment"),
  ]);
  const email = s.contactEmail;
  const prix = (cents: number) => formatPrice(cents, s.currency, locale);
  // « Imprimé ou brodé ? » et les délais d'une broderie : seulement si un produit en vente se brode.
  const { autres, broderieDes } = techniquesVendues(produits);
  const questions = QUESTIONS.filter((cle) => cle !== "technique" || broderieDes !== null);
  // Les moyens de paiement réellement ouverts : ce sont ceux que la commande propose.
  const annonce = announcedPayment(s);
  const ecrire = (texte: ReactNode) => (
    <a href="#ecrire" className="font-semibold underline underline-offset-4">
      {texte}
    </a>
  );
  const retours = [
    [t("r1"), t("r1text", { email })],
    [t("r2"), t("r2text")],
    [t("r3"), t("r3text")],
  ];
  return (
    <>
      <PageHaut fond="bleu" titre={t("title")}>
        <p>{t("lead")}</p>
      </PageHaut>

      <DeuxColonnes id="livraison" fond="bg-white" titre={t("delivery")}>
        {zones.length > 0 ? (
          <>
            <p className="mb-2.5 max-w-130 text-[1.0625rem] lg:text-[1.1875rem]">{t("making", { autres })}</p>
            <Zones zones={zonesAffichees(zones, { locale, currency: s.currency, td })} />
          </>
        ) : (
          <p className={TEXTE}>{td("none", { email })}</p>
        )}
        {s.freeShippingThresholdCents > 0 && <p className={`mt-3 ${TEXTE}`}>{t("freeFrom", { amount: prix(s.freeShippingThresholdCents) })}</p>}
        <p className={`mt-3 ${TEXTE}`}>{t("deliveryNote")}</p>
      </DeuxColonnes>

      <DeuxColonnes id="paiement" fond="bg-rose" titre={t("payment")}>
        <p className="max-w-130 text-lg lg:text-[1.1875rem]">{annonce === "cod" ? t("payCod") : t(annonce === "both" ? "pay" : "payMobile", { operators: tp("operators", operatorList(openOperators(s))) })}</p>
      </DeuxColonnes>

      <DeuxColonnes id="questions" fond="bg-white" titre={t("faq")}>
        {questions.map((cle, i) => (
          <Question key={cle} titre={t(`questions.${cle}.q`)} open={i === 0}>
            <p className={TEXTE}>{t.rich(`questions.${cle}.a`, { ecrire, autres, price: prix(broderieDes ?? 0) })}</p>
          </Question>
        ))}
        <Question id="retours" titre={t("questions.returns.q")}>
          {/* Numérotation justifiée : les trois étapes se suivent. */}
          <ol className={`grid list-decimal gap-3 pl-6 marker:font-bold ${TEXTE}`}>
            {retours.map(([titre, texte]) => (
              <li key={titre} className="break-words">
                <b className="font-bold">{titre}</b> {texte}
              </li>
            ))}
          </ol>
        </Question>
        <OuvreAncre />
      </DeuxColonnes>

      {/* Le rouge des erreurs est assombri ici : celui du site n'atteint pas 4,5:1 sur le jaune. */}
      <DeuxColonnes id="ecrire" fond="bg-jaune [--destructive:#8a1c15]" titre={t("contact.title")}>
        <FormulaireContact max={CONTACT_MESSAGE_MAX} textes={{ message: t("contact.message"), messagePlaceholder: t("contact.messagePlaceholder"), from: t("contact.from"), send: t("contact.send") }} />
        <p className="mt-3.5 text-[1.0625rem]">{t("contact.delay")}</p>
        <p className="text-[1.0625rem] break-words">
          {t.rich("contact.direct", {
            email,
            adresse: (texte) => (
              <a href={`mailto:${email}`} className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4">
                {texte}
              </a>
            ),
          })}
        </p>
        {s.whatsappNumber && (
          <p className="text-[1.0625rem] break-words">
            {t.rich("contact.whatsapp", {
              number: s.whatsappNumber,
              lien: (texte) => (
                <LienWhatsapp numero={s.whatsappNumber} className="inline-flex min-h-11 items-center font-semibold whitespace-nowrap underline underline-offset-4">
                  {texte}
                </LienWhatsapp>
              ),
            })}
          </p>
        )}
      </DeuxColonnes>
    </>
  );
}
