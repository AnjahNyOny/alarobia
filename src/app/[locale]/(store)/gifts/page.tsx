import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Creation } from "@/components/creations/creation";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { PrenomProvider } from "@/components/creations/prenom";
import { cadeauxEnVente } from "@/components/gifts/cadeaux";
import { cartesCadeaux, place } from "@/components/gifts/cartes";
import { Choix } from "@/components/gifts/choix";
import { grandBouton, Section, tailles, TITRE } from "@/components/home/section";
import { PageHaut } from "@/components/store/page-haut";
import { Link } from "@/i18n/navigation";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { hauteurPour } from "@/lib/creations/objets";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { produitsParObjet } from "@/lib/home";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { openOperators } from "@/lib/payment";
import { pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";

export async function generateMetadata(): Promise<Metadata> {
  const [locale, t] = await Promise.all([getLocale(), getTranslations("gifts")]);
  return { title: t("metaTitle"), description: t("metaDescription"), alternates: pageAlternates(siteBase(), locale, "/gifts") };
}

/** Largeur du harona choisi, sur la maquette d'ordinateur puis de téléphone. */
const HARONA = [440, 300] as const;
/** Côté de la case d'une vignette, en pixels. */
const VIGNETTE = 72;

export default async function GiftsPage({ searchParams }: { searchParams: Promise<{ pour?: string | string[] }> }) {
  const [{ pour }, settings, locale, t, th, produits] = await Promise.all([
    searchParams,
    getSettings(),
    getLocale(),
    getTranslations("gifts"),
    getTranslations("home"),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: { translations: true, ...etabliInclude } }),
  ]);
  const { currency } = settings;
  // La commande ne propose l'option cadeau qu'avec un Mobile Money ouvert : sans lui, rien à annoncer.
  const cadeauPossible = openOperators(settings).length > 0;
  const prix = (cents: number) => formatPrice(cents, currency, locale);
  const cadeaux = cadeauxEnVente(produitsParObjet(produits));
  const depart = Math.max(0, cadeaux.findIndex((c) => c.nom === pour));

  return (
    <>
      <HaronaFormes />
      <PageHaut fond="rose" titre={t("titre")} taille="text-[clamp(2.5rem,14.4cqw,6rem)] lg:text-[7.78cqw]">
        {cadeaux.length > 0 ? (
          <p>{t("texte")}</p>
        ) : (
          <Link href="/products" className={grandBouton()}>
            {t("boutique")}
          </Link>
        )}
      </PageHaut>

      {cadeaux.length > 0 && (
        <PrenomProvider repli={th("repli")} defaut={cadeaux[depart].nom}>
          <Choix
            depart={depart}
            mot={cadeauPossible ? { titre: t("mot.titre"), texte: t("mot.texte") } : null}
            cartes={cartesCadeaux(cadeaux, { t: th, prix, href: (c) => `/gifts?pour=${encodeURIComponent(c.nom)}#a-son-nom`, premierVisible: true })}
            haronas={cadeaux.map((c) => ({
              nom: c.nom,
              total: prix(c.totalCents),
              objets: c.objets.map((o) => {
                const [ordinateur, telephone] = HARONA.map((l) => Math.round((o.largeur * l) / c.largeur));
                const vignette = Math.round(Math.min(VIGNETTE, (VIGNETTE * VIGNETTE) / hauteurPour(o.objet, VIGNETTE)));
                const modele = { objet: o.objet, creation: o.creation, couleur: o.couleur, imprime: o.imprime };
                return {
                  cle: o.objet,
                  produit: localize(o.produit, locale, PRODUCT_FIELDS).name,
                  prix: prix(o.prixCents),
                  slug: o.produit.slug,
                  textMax: o.produit.customTextMax,
                  creation: o.creation,
                  couleur: o.couleur,
                  style: place(o, c.largeur),
                  // Images muettes : la liste nomme chaque produit.
                  image: <Creation {...modele} alt="" sizes={tailles(ordinateur, `${telephone}px`)} />,
                  vignette: (
                    <div style={{ width: vignette }}>
                      <Creation {...modele} alt="" sizes={`${vignette}px`} />
                    </div>
                  ),
                };
              }),
            }))}
            textes={{
              rangee: t("rangee"),
              titre: t("nom.titre"),
              champ: t("nom.champ"),
              ecrire: t("nom.ecrire"),
              objets: t("nom.objets"),
              personnaliser: t("nom.personnaliser"),
              total: t("nom.total"),
              conseil: t("nom.conseil"),
            }}
          />
        </PrenomProvider>
      )}

      <Section fond="bg-white" aria-labelledby="livre-titre" className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-2 lg:gap-15">
        <h2 id="livre-titre" className={cn(TITRE, "text-[clamp(2.25rem,12.3cqw,5rem)] lg:text-[5.56cqw]")}>
          {t(cadeauPossible ? "livraison.titre" : "livraison.titreLivreur")}
        </h2>
        <div className="max-w-130 text-[1.1875rem] lg:pt-2">
          {/* Commander de loin demande de payer de loin : sans Mobile Money, c'est la personne livrée qui paie. */}
          <p>{t(cadeauPossible ? "livraison.texte" : "livraison.texteLivreur")}</p>
          <Link href="/help#livraison" className="mt-4 inline-flex min-h-11 items-center font-[650] underline underline-offset-4">
            {t("livraison.lien")}
          </Link>
        </div>
      </Section>
    </>
  );
}
