import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { lien } from "@/components/account/styles";
import { Creation } from "@/components/creations/creation";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { tailles } from "@/components/home/section";
import { Panier } from "@/components/panier/panier";
import { Suggestions } from "@/components/panier/suggestions";
import { Visuel } from "@/components/panier/visuel";
import { CustomSummary } from "@/components/store/custom-summary";
import { HaronaRempli, objetDuHarona } from "@/components/store/harona-rempli";
import { PromoForm } from "@/components/store/promo-form";
import { Link } from "@/i18n/navigation";
import { getUser } from "@/lib/auth";
import { getCart } from "@/lib/cart";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { FORMAT_CREATION } from "@/lib/creations/format";
import { lienFiche } from "@/lib/creations/lien";
import { PRENOM_DEFAUT } from "@/lib/creations/prenom";
import { db } from "@/lib/db";
import { formatPrice } from "@/lib/format";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { aProposer, motDuPanier } from "@/lib/panier";
import { promoLabel, shippingCost } from "@/lib/pricing";
import { premierMot } from "@/lib/etabli/resume";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("cart");
  return { title: t("title"), robots: { index: false } };
}

export default async function CartPage() {
  const [cart, settings, user, locale, t, td, produits, zones] = await Promise.all([
    getCart(),
    getSettings(),
    getUser(),
    getLocale(),
    getTranslations("cart"),
    getTranslations("delivery"),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: { translations: true, ...etabliInclude } }),
    db.shippingZone.findMany({ where: { active: true }, select: { priceCents: true } }),
  ]);
  const prix = (cents: number) => formatPrice(cents, settings.currency, locale);
  const vide = cart.lines.length === 0;
  const mot = motDuPanier(user?.name, cart.lines.flatMap((l) => (l.custom ? ("textes" in l.custom ? (premierMot(l.custom) ?? []) : l.custom.texts) : [])));
  const aPayer = cart.subtotalCents - cart.discountCents;
  const livraison = zones.length > 0 ? Math.min(...zones.map((z) => shippingCost(z, aPayer, settings.freeShippingThresholdCents))) : null;
  const objets = aProposer(produits, cart.lines.map((l) => l.product.customTemplate));

  return (
    <>
      <HaronaFormes />
      <Panier
        haut={
          <div className="flex flex-col">
            <h1 className="display px-4 pt-19.5 text-[clamp(2.5rem,14.36cqw,6rem)] sm:px-6 lg:px-9 lg:pt-28 lg:text-[6.94cqw]">{t("title")}</h1>
            <div className="flex flex-1 flex-col justify-end pt-[min(38.5cqw,12rem)] lg:pt-[18.8cqw] lg:pl-[6.25cqw]">
              {/* Un long panier fait défiler la page : le harona reste au bas de l'écran, coupé comme par le bord de la section. */}
              <HaronaRempli
                objets={cart.lines.flatMap((l) => objetDuHarona(l.key, l.image, l.customization?.format))}
                mot={mot}
                sizes={tailles(270, "(min-width: 500px) 190px, 37vw")}
                className="mx-auto mb-[max(-4.9cqw,-1.5rem)] w-[min(74.4cqw,23rem)] lg:sticky lg:bottom-[-6.6cqw] lg:mx-0 lg:mb-[-6.6cqw] lg:w-[36.1cqw]"
              />
            </div>
          </div>
        }
        lignes={cart.lines.map((l) => ({
          cle: l.key,
          nom: l.fullName,
          quantite: l.quantity,
          max: Math.max(l.maxQuantity, 1),
          prix: Array.from({ length: Math.max(l.maxQuantity, l.quantity) }, (_, i) => prix(l.unitCents * (i + 1))),
          visuel: <Visuel image={l.image} format={l.customization?.format} sizes="120px" />,
          modifier: l.customization?.format === FORMAT_CREATION && (
            <Link href={`/products/${l.product.slug}?creation=${l.customization.id}`} className={lien}>
              {t("edit")}
              <span className="sr-only"> {l.fullName}</span>
            </Link>
          ),
          details: (
            <>
              <Link href={`/products/${l.product.slug}`} className="flex min-h-11 items-end text-lg leading-tight font-bold tracking-[-0.02em] wrap-anywhere underline-offset-4 hover:underline lg:text-[1.375rem]">
                {l.displayName}
              </Link>
              {l.custom && <CustomSummary custom={l.custom} className="mt-0.5 text-base text-foreground" />}
              {l.variantText && <p className="mt-0.5">{l.variantText}</p>}
              {l.insufficientStock && (
                <p role="alert" className="mt-1 font-medium text-destructive">
                  {l.stock === 0 ? t("noStock") : t("onlyLeft", { count: l.stock })}
                </p>
              )}
            </>
          ),
        }))}
        montants={{
          objets: prix(cart.subtotalCents),
          aPayer: prix(aPayer),
          livraison: livraison === null ? null : livraison === 0 ? { libelle: t("shipping"), montant: td("free") } : { libelle: t("withDelivery"), montant: t("from", { price: prix(aPayer + livraison) }) },
        }}
        promo={<PromoForm applied={cart.promo ? { code: cart.promo.code, label: cart.promo.type === "PERCENT" ? promoLabel(cart.promo, prix) : "", montant: prix(cart.discountCents) } : null} />}
        bloque={cart.lines.some((l) => l.insufficientStock)}
        bande={
          objets.length > 0 && (
            <Suggestions
              titre={t(vide ? "startTitle" : "roomTitle")}
              texte={t(vide ? "startText" : "roomText")}
              objets={objets.map((o) => ({
                cle: o.objet,
                href: lienFiche(o.produit.slug, o.produit.customTextMax, mot ?? PRENOM_DEFAUT, o.creation, o.couleur),
                nom: localize(o.produit, locale, PRODUCT_FIELDS).name,
                prix: prix(o.prixCents),
                largeur: o.largeur,
                image: <Creation objet={o.objet} creation={o.creation} couleur={o.couleur} imprime={o.imprime} nom={mot ?? PRENOM_DEFAUT} alt="" sizes={tailles(o.largeur, `${Math.round(o.largeur * 0.8)}px`)} />,
              }))}
            />
          )
        }
      />
    </>
  );
}
