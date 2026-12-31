import type { Prisma } from "@prisma/client";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import type { CSSProperties } from "react";
import { Creation } from "@/components/creations/creation";
import { PrenomProvider } from "@/components/creations/prenom";
import { LienPrenom } from "@/components/home/lien-prenom";
import { grandBouton, Section, tailles, TITRE } from "@/components/home/section";
import { PageHaut } from "@/components/store/page-haut";
import { ProductCard } from "@/components/store/product-card";
import { WishlistButton } from "@/components/store/wishlist-button";
import { Link } from "@/i18n/navigation";
import type { CardProduct } from "@/lib/catalog";
import { COLONNE, GROUPES, OCCASIONS, rangerVitrine, type CarteVitrine } from "@/lib/catalogue";
import { afficheUnNom, CREATIONS, type CleCreation } from "@/lib/creations/creations";
import { PRENOM_DEFAUT } from "@/lib/creations/prenom";
import { formatPrice } from "@/lib/format";
import { enVitrine, produitsParObjet, type ProduitPersonnalisable } from "@/lib/home";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { cn } from "@/lib/utils";
import { ChampPrenom } from "./champ-prenom";
import { Grille } from "./grille";
import { Rayons, type Rayon } from "./rayons";

/** Produits non personnalisables montrés sous la vitrine, mis en avant d'abord. */
export const RESTE_MAX = 6;
export const ORDRE_RESTE: Prisma.ProductOrderByWithRelationInput[] = [{ featured: "desc" }, { createdAt: "desc" }];

/** Largeur d'une photo du catalogue, à côté des objets détourés (colonne de 330 px). */
const LARGEUR_PHOTO = 270;
/** Les objets tiennent un peu plus de place dans la colonne étroite d'un téléphone (maquette : 168 px, objets à 54 %). */
const PART_TELEPHONE = 1.06;
/** Formes des photos du marché, en alternance : haut rond, carré arrondi, bas rond. */
const FORMES = ["rounded-t-[200px] rounded-b-[30px]", "rounded-[30px]", "rounded-t-[30px] rounded-b-[200px]"];

function taillesCarte(largeur: number, total: number) {
  const part = largeur / COLONNE;
  const tel = Math.min(1, part * PART_TELEPHONE);
  const telephone = `(min-width: 768px) ${total < 3 ? `${Math.round(part * 360)}px` : `${(part * 31).toFixed(1)}vw`}, ${total === 1 ? `${Math.round(tel * 272)}px` : `calc(${(tel * 50).toFixed(1)}vw - ${Math.round(tel * 23)}px)`}`;
  return total < 3 ? `(min-width: 1024px) ${Math.round(part * 440)}px, ${telephone}` : tailles(total === 3 ? part * 440 : largeur, telephone);
}

type ProduitVitrine = CardProduct & ProduitPersonnalisable;
type Props = { produits: ProduitVitrine[]; reste: CardProduct[]; rayons: Rayon[]; currency: string; wished: Set<string> };

/** /products sans recherche ni filtre : ce qu'on personnalise, des occasions, puis le reste du marché. */
export async function Vitrine({ produits, reste, rayons, currency, wished }: Props) {
  const [locale, t, tc, th, tCarte] = await Promise.all([getLocale(), getTranslations("boutique"), getTranslations("catalog"), getTranslations("home"), getTranslations("card")]);
  const cartes = rangerVitrine(produits);
  const groupes = GROUPES.filter((g) => cartes.some((c) => c.groupe === g));
  const occasions = enVitrine(produitsParObjet(produits), OCCASIONS);
  // Une création sans prénom ouvre la fiche sans texte.
  const textMax = (produit: CardProduct, creation?: CleCreation) => (creation && !afficheUnNom(CREATIONS[creation]) ? 0 : produit.customTextMax);

  const carte = ({ produit, modele, prixCents, epuise }: CarteVitrine<ProduitVitrine>, i: number) => {
    const { name, images } = localize(produit, locale, PRODUCT_FIELDS);
    const largeur = modele?.largeur ?? LARGEUR_PHOTO;
    const sizes = taillesCarte(largeur, cartes.length);
    const part = largeur / COLONNE;
    // Dans le coin de la photo, ou dans celui de la colonne pour un objet détouré : jamais sur la création.
    const favori = (
      <div className={cn("absolute top-0 right-0 z-10 [&>button]:size-11", modele && "[&>button]:top-0 [&>button]:right-0 [&>button]:bg-transparent")}>
        <WishlistButton productId={produit.id} active={wished.has(produit.id)} name={name} />
      </div>
    );
    return (
      <>
        <div className="relative flex items-end justify-center">
          <div
            className="w-(--tel) md:w-(--pc)"
            style={{ "--tel": `${(Math.min(1, part * PART_TELEPHONE) * 100).toFixed(1)}%`, "--pc": `${(part * 100).toFixed(1)}%` } as CSSProperties}
          >
            {modele ? (
              <Creation objet={modele.objet} creation={modele.creation} couleur={modele.couleur} imprime={modele.imprime} alt={t("apercu", { nom: name })} sizes={sizes} priority={i < 4} />
            ) : (
              <div className="relative aspect-square overflow-hidden rounded-[30px] bg-[#f0efea]">
                {images[0] && <Image src={images[0].url} alt="" fill sizes={sizes} preload={i < 4} className={cn("object-cover", epuise && "opacity-55")} />}
                {favori}
                {epuise && <span className="absolute top-3 left-3 rounded-full bg-background px-3 py-1 text-sm font-bold">{tCarte("soldOut")}</span>}
              </div>
            )}
          </div>
          {modele && favori}
        </div>
        <div className="mt-3.5 text-center text-[0.9375rem] leading-[1.3] lg:text-[1.0625rem]">
          <h2 className="font-bold">
            {/* Le lien couvre toute la carte ; le bouton favori reste au-dessus. */}
            <LienPrenom
              slug={produit.slug}
              textMax={textMax(produit, modele?.creation)}
              idee={modele?.creation}
              couleur={modele?.couleur}
              className="underline-offset-4 outline-none after:absolute after:inset-x-0 after:top-0 after:bottom-6 after:rounded-2xl hover:underline focus-visible:shadow-none focus-visible:after:outline-3 focus-visible:after:outline-ring lg:after:bottom-12"
            >
              {name}
            </LienPrenom>
          </h2>
          <p>
            <span className="whitespace-nowrap tabular-nums">{formatPrice(prixCents, currency, locale)}</span>
            <span className="max-lg:hidden"> {t("avecCreation")}</span>
          </p>
        </div>
      </>
    );
  };

  return (
    <PrenomProvider repli={PRENOM_DEFAUT} defaut="">
      <PageHaut fond="lilas" titre={t("titre")} taille="lg:text-[7.5cqw]">
        <ChampPrenom label={t("prenom")} placeholder={th("heros.ecrire")} />
      </PageHaut>

      <Section fond="bg-white" className="px-0 pt-3 pb-3 sm:px-0 lg:px-0 lg:pt-6.5 lg:pb-6.5">
        <Grille
          titre={t("filtres")}
          tout={t("tout")}
          puces={groupes.length > 1 ? groupes.map((cle) => ({ cle, nom: t(`groupes.${cle}`) })) : []}
          cartes={cartes.map((c, i) => ({ cle: c.produit.id, groupe: c.groupe, contenu: carte(c, i) }))}
        />
      </Section>

      {occasions.length > 0 && (
        <section aria-labelledby="occasions-titre" className="relative bg-foreground">
          <h2 id="occasions-titre" className="sr-only">
            {t("occasions")}
          </h2>
          <div role="region" aria-labelledby="occasions-titre" tabIndex={0} className="relative overflow-x-auto [scrollbar-width:none] focus-visible:shadow-none focus-visible:outline-offset-[-6px]">
            <ul className="flex">
              {occasions.map((o) => (
                <li key={o.cle} className={cn("min-w-0 shrink-0 grow basis-67.5 lg:shrink lg:basis-0", o.fond)}>
                  <LienPrenom
                    slug={o.produit.slug}
                    textMax={textMax(o.produit, o.creation)}
                    idee={o.creation}
                    couleur={o.couleur}
                    className="group flex h-95 flex-col items-center justify-between px-5 pt-6.5 pb-10 focus-visible:shadow-none focus-visible:outline-current focus-visible:-outline-offset-8 lg:h-130 lg:pt-8.5"
                  >
                    <span className="@container w-full text-center">
                      <span className="display text-[min(2.5rem,17cqi)] underline-offset-8 group-hover:underline lg:text-[min(3.125rem,17cqi)]">{t(`occasion.${o.cle}`)}</span>
                    </span>
                    <span className="block w-full max-w-50 lg:max-w-67.5">
                      <Creation objet={o.objet} creation={o.creation} couleur={o.couleur} imprime={o.imprime} alt={th(`objets.${o.objet}.alt`)} sizes="(min-width: 1240px) 270px, (min-width: 1024px) 220px, 200px" />
                    </span>
                  </LienPrenom>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {reste.length > 0 && (
        <Section fond="bg-white" aria-labelledby="reste-titre" className="pt-13.5 pb-12.5 lg:py-22.5">
          <h2 id="reste-titre" className={cn(TITRE, "text-[clamp(2.5rem,12.8cqw,5rem)] lg:text-[6.1cqw]")}>
            {t("reste")}
          </h2>
          <div
            role="region"
            aria-labelledby="reste-titre"
            tabIndex={0}
            className="relative -mx-4 overflow-x-auto px-4 pt-6.5 pb-2 [scrollbar-width:none] focus-visible:shadow-none focus-visible:outline-offset-[-3px] sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0 lg:pt-11"
          >
            <ul className="flex gap-4 lg:grid lg:grid-cols-3 lg:gap-x-7 lg:gap-y-12">
              {reste.map((p, i) => (
                <li key={p.id} className="w-55 shrink-0 lg:w-auto">
                  <ProductCard product={p} currency={currency} wished={wished.has(p.id)} cadre={cn("aspect-[220/270] lg:aspect-[49/42]", FORMES[i % FORMES.length])} etiquetteCentree={i % 3 === 0} sizes={tailles(435, "220px")} />
                </li>
              ))}
            </ul>
          </div>
          <Rayons label={tc("aisles")} rayons={rayons} className="mt-8 lg:mt-14" />
          <div className="mt-6 lg:mt-8">
            <Link href="/products?sort=newest" className={grandBouton()}>
              {t("toutVoir")}
            </Link>
          </div>
        </Section>
      )}
    </PrenomProvider>
  );
}
