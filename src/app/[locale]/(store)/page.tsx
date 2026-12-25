import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Creation } from "@/components/creations/creation";
import { HaronaFormes } from "@/components/creations/harona";
import { PrenomProvider } from "@/components/creations/prenom";
import { Broderie } from "@/components/home/broderie";
import { Gestes } from "@/components/home/gestes";
import { EQUIPIERS, Groupe } from "@/components/home/groupe";
import { HaronaARemplir } from "@/components/home/harona-a-remplir";
import { Idees } from "@/components/home/idees";
import { Mercredi } from "@/components/home/mercredi";
import { Offrir } from "@/components/home/offrir";
import { Section, tailles } from "@/components/home/section";
import { Techniques } from "@/components/home/techniques";
import { visibleProductWhere } from "@/lib/catalog";
import { BRODERIE_DES_CENTS } from "@/lib/creations/broderie";
import { afficheUnNom, CREATIONS, type CleCreation } from "@/lib/creations/creations";
import { CADRE_HARONA } from "@/lib/creations/harona";
import { lienFiche } from "@/lib/creations/lien";
import type { CleObjet } from "@/lib/creations/objets";
import { db } from "@/lib/db";
import { formatDate, formatPrice } from "@/lib/format";
import { A_BRODER, CADEAUX, cochesAuDepart, dateSiCommandeAujourdhui, enListe, HEROS, IDEES, LARGEUR_HEROS, prixCreation, produitsParObjet, TECHNIQUES } from "@/lib/home";
import { localize, PRODUCT_FIELDS } from "@/lib/localize";
import { openOperators, operatorList } from "@/lib/payment";
import { jsonLdScript, pageAlternates, siteBase } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { madagascarTime, zoneName } from "@/lib/shipping";

export async function generateMetadata(): Promise<Metadata> {
  // Titre et description viennent du layout ; l'accueil ajoute son adresse canonique et ses équivalents.
  return { alternates: pageAlternates(siteBase(), await getLocale(), "") };
}

/** Largeurs des exemples de techniques, sur ordinateur puis sur téléphone : tous tiennent dans la même hauteur. */
const LARGEUR_TECHNIQUE: Partial<Record<CleObjet, [number, number]>> = { tshirt: [560, 300], tasse: [520, 280], tote: [375, 190], coussin: [540, 290], casquette: [560, 300] };

const HAUTEUR_HARONA = CADRE_HARONA.hauteur / CADRE_HARONA.largeur;
/** Place d'un objet dans un harona de `largeur` pixels, en % pour suivre toutes les tailles d'écran. */
const place = (o: { x: number; y: number; largeur: number; rotation: number }, largeur: number) => ({
  left: `${((o.x / largeur) * 100).toFixed(2)}%`,
  top: `${((o.y / (largeur * HAUTEUR_HARONA)) * 100).toFixed(2)}%`,
  width: `${((o.largeur / largeur) * 100).toFixed(2)}%`,
  rotate: `${o.rotation}deg`,
});

export default async function HomePage() {
  const [settings, locale, t, tp, td, tf, produits, zones] = await Promise.all([
    getSettings(),
    getLocale(),
    getTranslations("home"),
    getTranslations("payment"),
    getTranslations("delivery"),
    getTranslations("product"),
    db.product.findMany({ where: { AND: [visibleProductWhere(), { customTemplate: { not: "" }, stock: { gt: 0 } }] }, include: { translations: true } }),
    db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  const { currency } = settings;
  const prix = (cents: number) => formatPrice(cents, currency, locale);

  // Tout ce que la page propose vient d'ici : un objet sans produit en vente n'y apparaît pas.
  const enVente = produitsParObjet(produits);
  const vendus = <M extends { objet: CleObjet; creation: CleCreation }>(modeles: readonly M[]) =>
    modeles.flatMap((modele) => {
      const produit = enVente[modele.objet];
      return produit ? [{ ...modele, produit, prixCents: prixCreation(produit, modele.objet, modele.creation) }] : [];
    });
  const suitLePrenom = (creation: CleCreation) => afficheUnNom(CREATIONS[creation]);

  const heros = vendus(HEROS);
  const idees = vendus(IDEES);
  const cadeaux = CADEAUX.map((c) => ({ ...c, objets: vendus(c.objets) })).filter((c) => c.objets.length > 0);
  const aBroder = A_BRODER.filter((objet) => enVente[objet]);
  const brode = enVente[aBroder[0]];
  const prixBroderie = prix(BRODERIE_DES_CENTS);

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
  const operators = openOperators(settings);
  const etapes = [
    { titre: t("steps.s1"), textes: [t("steps.s1text")] },
    { titre: t("steps.s2"), textes: [t("steps.made")] },
    {
      titre: t("steps.s3"),
      textes: [t("steps.s3text"), `${t("steps.pay")} ${operators.length > 0 ? t("steps.s2text", { operators: tp("operators", operatorList(operators)) }) : t("steps.s2textCod")}`],
    },
  ];
  const ile = {
    titre: t("ile.titre"),
    fabrication: t("ile.fabrication"),
    zones: zones.map((z) => ({
      id: z.id,
      nom: zoneName(z, locale),
      delai: z.minDays === z.maxDays ? td("delaySingle", { days: z.maxDays }) : td("delayRange", { min: z.minDays, max: z.maxDays }),
      prix: z.priceCents === 0 ? td("free") : prix(z.priceCents),
    })),
    notes: [
      ...(settings.freeShippingThresholdCents > 0 ? [tf("freeFrom", { amount: prix(settings.freeShippingThresholdCents) })] : []),
      ...(zones[0] && enVente.tshirt ? [t("ile.exemple", { date: formatDate(dateSiCommandeAujourdhui(madagascarTime(), zones[0]), locale, "weekday"), zone: zoneName(zones[0], locale) })] : []),
    ],
  };

  return (
    <PrenomProvider repli={t("heros.repli")}>
      <HaronaFormes />
      {/* La section passe sous l'en-tête, transparent sur cette page (globals.css) : un objet peut dépasser derrière lui. */}
      <section data-entete="orange" className="relative -mt-16 overflow-hidden bg-orange lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <HaronaARemplir
            titre={t("title")}
            currency={currency}
            tousLesProduits={t("cta")}
            depart={cochesAuDepart(heros.map((o) => o.objet))}
            objets={heros.map((o) => ({
              cle: o.objet,
              slug: o.produit.slug,
              textMax: o.produit.customTextMax,
              creation: o.creation,
              prixCents: o.prixCents,
              puce: `${t(`objets.${o.objet}.puce`)}, ${prix(o.prixCents)}`,
              commencer: t(`objets.${o.objet}.commencer`),
              seul: t(`objets.${o.objet}.seul`, { prix: prix(o.prixCents) }),
              style: { ...place(o, LARGEUR_HEROS), zIndex: o.plan },
              image: (
                <Creation
                  objet={o.objet}
                  creation={o.creation}
                  couleur={"couleur" in o ? o.couleur : undefined}
                  alt={t(`objets.${o.objet}.alt`)}
                  // Les deux plus grandes à l'écran.
                  priority={o.objet === "tote" || o.objet === "coussin"}
                  sizes={tailles(o.largeur, `(min-width: 511px) ${Math.round(o.largeur * 0.7)}px, ${((o.largeur / LARGEUR_HEROS) * 87.7).toFixed(1)}vw`)}
                />
              ),
            }))}
          />
        </div>
      </section>

      {heros.length > 0 && (
        <Section fond="bg-bleu text-white" aria-labelledby="techniques-titre">
          <Techniques
            titre={t("techniques.titre")}
            bouton={t("techniques.ouvrir")}
            techniques={TECHNIQUES.map((x) => {
              const [ordinateur, telephone] = LARGEUR_TECHNIQUE[x.objet]!;
              const produit = enVente[x.objet];
              return {
                cle: x.cle,
                titre: t(`techniques.${x.cle}`),
                detail: x.cle === "brode" ? t("techniques.brodeDetail", { prix: prixBroderie }) : t(`techniques.${x.cle}Detail`),
                fiche: produit ? { slug: produit.slug, textMax: produit.customTextMax, idee: x.creation } : null,
                image: (
                  <div className="w-(--tel) lg:w-(--pc)" style={{ "--tel": `${telephone}px`, "--pc": `${(ordinateur / 14.4).toFixed(2)}cqw` } as React.CSSProperties}>
                    <Creation objet={x.objet} creation={x.creation} couleur={"couleur" in x ? x.couleur : undefined} alt={t(`objets.${x.objet}.alt`)} sizes={tailles(ordinateur, `${telephone}px`)} />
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
            titre: t(`idees.${i.cle}`),
            nom: localize(i.produit, locale, PRODUCT_FIELDS).name,
            prix: prix(i.prixCents),
            slug: i.produit.slug,
            // Une création sans prénom ouvre la fiche sans texte.
            textMax: suitLePrenom(i.creation) ? i.produit.customTextMax : 0,
            creation: i.creation,
            x: i.x,
            y: i.y,
            largeur: i.largeur,
            image: <Creation objet={i.objet} creation={i.creation} couleur={"couleur" in i ? i.couleur : undefined} alt={t(`objets.${i.objet}.alt`)} sizes={tailles(i.largeur, `${Math.round(Math.min(1, i.largeur / 320) * 236)}px`)} />,
          }))}
        />
      )}

      {cadeaux.length > 0 && (
        <Offrir
          titre={t("offrir.titre")}
          texte={t("offrir.texte")}
          cadeaux={cadeaux.map(({ objets, ...c }) => ({
            nom: c.nom,
            coloris: c.coloris,
            encre: c.encre,
            largeur: c.largeur,
            depasse: Math.max(0, ...objets.map((o) => -o.y)),
            href: lienFiche(objets[0].produit.slug, objets[0].produit.customTextMax, c.nom, objets[0].creation),
            pour: t("offrir.pour", { nom: c.nom }),
            liste: enListe(objets.map((o) => t(`objets.${o.objet as Exclude<CleObjet, "body" | "coque">}.un`)), t("et")),
            total: t("offrir.total", { prix: prix(objets.reduce((somme, o) => somme + o.prixCents, 0)) }),
            objets: objets.map((o) => ({
              cle: o.objet,
              style: place(o, c.largeur),
              // Image muette : la liste écrite dessous dit ce qu'il y a dans le harona.
              image: <Creation objet={o.objet} creation={o.creation} couleur={o.couleur} nom={c.nom} alt="" sizes={tailles(o.largeur, `${Math.round((o.largeur * Math.min(c.largeur, 310)) / c.largeur)}px`)} />,
            })),
          }))}
        />
      )}

      <Broderie
        titre={t("broderie.titre")}
        texte={`${t("broderie.texte")} ${aBroder.length > 0 ? t("broderie.textiles", { liste: enListe(aBroder.map((o) => t(`objets.${o}.textile`)), t("et")), prix: prixBroderie }) : t("broderie.prix", { prix: prixBroderie })}`}
        bouton={t("broderie.bouton")}
        alt={t("broderie.alt")}
        href={brode ? `/products/${brode.slug}` : "/products"}
      />

      {enVente.tshirt && (
        <Groupe
          titre={t("groupe.titre")}
          texte={t("groupe.texte")}
          bouton={t("groupe.bouton")}
          href={`mailto:${settings.contactEmail}?subject=${encodeURIComponent(t("groupe.sujet"))}`}
          alts={Object.fromEntries(EQUIPIERS.map((nom) => [nom, t("groupe.alt", { nom })]))}
        />
      )}

      <Mercredi
        titre={t("mercredi.titre")}
        texte={t("mercredi.texte")}
        bouton={t("mercredi.bouton")}
        gourde={enVente.gourde && <Creation objet="gourde" creation="debout" nom="Soa" alt={t("objets.gourde.alt")} sizes={tailles(92, "(min-width: 484px) 77px, 16vw")} />}
      />

      <Gestes titre={t("steps.title")} etapes={etapes} ile={ile} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
    </PrenomProvider>
  );
}
