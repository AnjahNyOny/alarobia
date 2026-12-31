import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Creation } from "@/components/creations/creation";
import { HaronaFormes } from "@/components/creations/harona-formes";
import { PrenomProvider } from "@/components/creations/prenom";
import { PRENOM_DEFAUT } from "@/lib/creations/prenom";
import { cadeauxEnVente } from "@/components/gifts/cadeaux";
import { cartesCadeaux, place } from "@/components/gifts/cartes";
import { Broderie } from "@/components/home/broderie";
import { Gestes } from "@/components/home/gestes";
import { EQUIPIERS, Groupe } from "@/components/home/groupe";
import { HaronaARemplir } from "@/components/home/harona-a-remplir";
import { Idees } from "@/components/home/idees";
import { Mercredi } from "@/components/home/mercredi";
import { Offrir } from "@/components/home/offrir";
import { Section, tailles } from "@/components/home/section";
import { Techniques } from "@/components/home/techniques";
import { zonesAffichees } from "@/components/store/zones";
import { etabliInclude, visibleProductWhere } from "@/lib/catalog";
import { afficheUnNom, CREATIONS, type CleCreation } from "@/lib/creations/creations";
import { lienFiche } from "@/lib/creations/lien";
import type { CleObjet } from "@/lib/creations/objets";
import { db } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { cochesAuDepart, dateSiCommandeAujourdhui, enListe, enVitrine, HEROS, IDEES, largeurIdeeTel, largeurMemeIdee, LARGEUR_HEROS, produitsParObjet, seBrodent, techniquesMontrees, type Modele } from "@/lib/home";
import { whatsappLink } from "@/lib/notify-links";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { announcedPayment, openOperators, operatorList } from "@/lib/payment";
import { jsonLdScript, pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { madagascarTime, zoneName } from "@/lib/shipping";
import { montrable, techniquesVendues } from "@/lib/vitrine";

export async function generateMetadata(): Promise<Metadata> {
  // Titre et description viennent du layout ; l'accueil ajoute son adresse canonique et ses équivalents.
  return { alternates: pageAlternates(siteBase(), await getLocale(), "") };
}

/** Largeurs des exemples de techniques, sur ordinateur puis sur téléphone : tous tiennent dans la même hauteur. */
const LARGEUR_TECHNIQUE: Partial<Record<CleObjet, [number, number]>> = { tshirt: [560, 300], tasse: [520, 280], tote: [375, 190], coussin: [540, 290], casquette: [560, 300] };
/** Titres des idées pensées brodées, tant qu'on les montre imprimées. */
const TITRES_IMPRIMES = { zebu: "zebuImprime", orchidee: "orchideeImprime" } as const;

export default async function HomePage() {
  const [settings, locale, t, tg, tp, td, tf, produits, zones] = await Promise.all([
    getSettings(),
    getLocale(),
    getTranslations("home"),
    getTranslations("gifts"),
    getTranslations("payment"),
    getTranslations("delivery"),
    getTranslations("product"),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: { translations: true, ...etabliInclude } }),
    db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  const { currency } = settings;
  const prix = (cents: number) => formatPrice(cents, currency, locale);

  // Tout ce que la page propose vient d'ici : un objet sans produit en vente n'y apparaît pas, et les autres s'y montrent
  // tels que L'établi les rendra (couleur, technique, prix).
  const enVente = produitsParObjet(produits);
  const suitLePrenom = (creation: CleCreation) => afficheUnNom(CREATIONS[creation]);

  const heros = enVitrine(enVente, HEROS);
  const idees = enVitrine(enVente, IDEES);
  const memeIdee = (o: Modele) => largeurMemeIdee(o, idees);
  const techniques = techniquesMontrees(enVente);
  const cadeaux = cadeauxEnVente(enVente);
  // Broderie et tressage ne s'annoncent que si un produit en vente les propose vraiment.
  const { autres, broderieDes } = techniquesVendues(produits);
  const aBroder = seBrodent(enVente);
  const brode = enVente[aBroder[0]];
  const prixBroderie = prix(broderieDes ?? 0);
  const gourde = enVente.gourde && montrable(enVente.gourde, { objet: "gourde", creation: "debout" });

  const base = siteBase();
  const home = pageAlternates(base, locale, "").canonical;
  // Données structurées : la boutique (une seule, quelle que soit la langue) et le site dans la langue de la page.
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        "@id": `${base}/#boutique`,
        name: settings.storeName,
        url: home,
        logo: `${base}/apple-icon.png`,
        email: settings.contactEmail,
        areaServed: { "@type": "Country", name: "Madagascar" },
      },
      { "@type": "WebSite", "@id": `${home}#site`, url: home, name: settings.storeName, description: t("lead"), inLanguage: locale, publisher: { "@id": `${base}/#boutique` } },
    ],
  };

  // Les moyens de paiement réellement ouverts : un opérateur sans numéro marchand n'est pas proposé à la commande.
  const annonce = announcedPayment(settings);
  const operateurs = { operators: tp("operators", operatorList(openOperators(settings))) };
  const etapes = [
    { titre: t("steps.s1"), textes: [t("steps.s1text")] },
    { titre: t("steps.s2"), textes: [t("steps.made", { autres })] },
    {
      titre: t("steps.s3"),
      textes: [t("steps.s3text"), `${t("steps.pay")} ${annonce === "cod" ? t("steps.s2textCod") : t(annonce === "both" ? "steps.s2text" : "steps.s2textMobile", operateurs)}`],
    },
  ];
  const ile = {
    titre: t("ile.titre"),
    fabrication: t("ile.fabrication", { autres }),
    zones: zonesAffichees(zones, { locale, currency, td }),
    notes: [
      ...(settings.freeShippingThresholdCents > 0 ? [tf("freeFrom", { amount: prix(settings.freeShippingThresholdCents) })] : []),
      ...(zones[0] && enVente.tshirt ? [t("ile.exemple", { date: formatDate(dateSiCommandeAujourdhui(madagascarTime(), zones[0]), locale, "weekday"), zone: zoneName(zones[0], locale) })] : []),
    ],
  };

  return (
    <PrenomProvider repli={PRENOM_DEFAUT} defaut="">
      <HaronaFormes />
      {/* La section passe sous l'en-tête, transparent sur cette page (globals.css) : un objet peut dépasser derrière lui. */}
      <section data-entete="orange" className="relative -mt-16 overflow-hidden bg-orange lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <HaronaARemplir
            titre={t("title")}
            phrase={t("phrase")}
            currency={currency}
            tousLesProduits={t("cta")}
            depart={cochesAuDepart(heros.map((o) => o.objet))}
            objets={heros.map((o) => ({
              cle: o.objet,
              slug: o.produit.slug,
              textMax: o.produit.customTextMax,
              creation: o.creation,
              couleur: o.couleur,
              prixCents: o.prixCents,
              puce: `${t(`objets.${o.objet}.puce`)}, ${prix(o.prixCents)}`,
              commencer: t(`objets.${o.objet}.commencer`),
              seul: t(`objets.${o.objet}.seul`, { prix: prix(o.prixCents) }),
              style: { ...place(o, LARGEUR_HEROS), zIndex: o.plan },
              image: (
                <Creation
                  objet={o.objet}
                  creation={o.creation}
                  couleur={o.couleur}
                  imprime={o.imprime}
                  alt={t(`objets.${o.objet}.alt`)}
                  // Les deux plus grandes à l'écran.
                  priority={o.objet === "tote" || o.objet === "coussin"}
                  sizes={tailles(o.largeur, memeIdee(o) ? `${memeIdee(o)}px` : `(min-width: 511px) ${Math.round(o.largeur * 0.7)}px, ${((o.largeur / LARGEUR_HEROS) * 87.7).toFixed(1)}vw`)}
                />
              ),
            }))}
          />
        </div>
      </section>

      {heros.length > 0 && techniques.length > 0 && (
        <Section fond="bg-bleu text-white" aria-labelledby="techniques-titre">
          <Techniques
            titre={t("techniques.titre")}
            bouton={t("techniques.ouvrir")}
            techniques={techniques.map((x) => {
              const [ordinateur, telephone] = LARGEUR_TECHNIQUE[x.objet]!;
              const { produit } = x;
              return {
                cle: x.cle,
                titre: t(`techniques.${x.cle}`),
                detail: x.cle === "brode" ? t("techniques.brodeDetail", { prix: prixBroderie }) : t(`techniques.${x.cle}Detail`),
                fiche: produit ? { slug: produit.slug, textMax: produit.customTextMax, idee: x.creation, couleur: x.couleur } : null,
                image: (
                  <div className="w-(--tel) lg:w-(--pc)" style={{ "--tel": `${telephone}px`, "--pc": `${(ordinateur / 14.4).toFixed(2)}cqw` } as React.CSSProperties}>
                    <Creation objet={x.objet} creation={x.creation} couleur={x.couleur} imprime={x.imprime} alt={t(`objets.${x.objet}.alt`)} sizes={tailles(ordinateur, `${telephone}px`)} />
                  </div>
                ),
              };
            })}
          />
        </Section>
      )}

      {idees.length > 0 && (
        <Idees
          titre={t("idees.titre")}
          bouton={t("idees.toutes")}
          eparpillees={idees.length === IDEES.length}
          idees={idees.map((i) => ({
            cle: i.cle,
            titre: t(`idees.${i.imprime && i.cle in TITRES_IMPRIMES ? TITRES_IMPRIMES[i.cle as keyof typeof TITRES_IMPRIMES] : i.cle}`),
            nom: localize(i.produit, locale, PRODUCT_FIELDS).name,
            prix: prix(i.prixCents),
            slug: i.produit.slug,
            // Une création sans prénom ouvre la fiche sans texte.
            textMax: suitLePrenom(i.creation) ? i.produit.customTextMax : 0,
            creation: i.creation,
            couleur: i.couleur,
            x: i.x,
            y: i.y,
            largeur: i.largeur,
            image: <Creation objet={i.objet} creation={i.creation} couleur={i.couleur} imprime={i.imprime} alt={t(`objets.${i.objet}.alt`)} sizes={tailles(i.largeur, `${largeurIdeeTel(i)}px`)} />,
          }))}
        />
      )}

      {cadeaux.length > 0 && (
        <Offrir
          titre={t("offrir.titre")}
          texte={t("offrir.texte")}
          lien={tg("accueil")}
          cadeaux={cartesCadeaux(cadeaux, { t, prix, largeurTel: memeIdee, href: ({ nom, objets: [premier] }) => lienFiche(premier.produit.slug, premier.produit.customTextMax, nom, premier.creation, premier.couleur) })}
        />
      )}

      {broderieDes !== null && (
        <Broderie
          titre={t("broderie.titre")}
          texte={`${t("broderie.texte")} ${aBroder.length > 0 ? t("broderie.textiles", { liste: enListe(aBroder.map((o) => t(`objets.${o}.textile`)), t("et")), prix: prixBroderie }) : t("broderie.prix", { prix: prixBroderie })}`}
          bouton={t("broderie.bouton")}
          alt={t("broderie.alt")}
          // L'écusson montré, brodé sur le premier de ces textiles.
          href={brode ? lienFiche(brode.slug, 0, "", "ecusson") : "/products"}
        />
      )}

      {enVente.tshirt && (
        <Groupe
          titre={t("groupe.titre")}
          texte={t("groupe.texte")}
          bouton={t("groupe.bouton")}
          href={whatsappLink(settings.whatsappNumber, t("groupe.sujet")) ?? `mailto:${settings.contactEmail}?subject=${encodeURIComponent(t("groupe.sujet"))}`}
          alts={Object.fromEntries(EQUIPIERS.map((nom) => [nom, t("groupe.alt", { nom })]))}
        />
      )}

      <Mercredi
        titre={t("mercredi.titre")}
        texte={t("mercredi.texte")}
        bouton={t("mercredi.bouton")}
        gourde={gourde && <Creation objet="gourde" creation="debout" couleur={gourde.couleur} nom="Soa" alt={t("objets.gourde.alt")} sizes={tailles(92, "(min-width: 484px) 77px, 16vw")} />}
      />

      <Gestes titre={t("steps.title")} etapes={etapes} ile={ile} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    </PrenomProvider>
  );
}
