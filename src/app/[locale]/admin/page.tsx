import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { BientotEpuise, HARONAS_MAX, HaronasDuJour, Ventes, type Chiffre, type HaronaDuJour } from "@/components/admin/aujourdhui";
import { objetDuHarona } from "@/components/store/harona-rempli";
import { EN_ATELIER, GROUPES } from "@/lib/a-fabriquer";
import { bientotEpuises, bilanVentes, bornes, evolution, jourPromis, joursVentes, meilleursProduits, nommer, periodeDe, PERIODES, rangeeDuJour } from "@/lib/aujourdhui";
import { requireAdmin } from "@/lib/auth";
import { prenomClient } from "@/lib/commande";
import { REVENUE_STATUSES } from "@/lib/constants";
import { db } from "@/lib/db";
import { lireCreationCommandee } from "@/lib/etabli/commande";
import { formatDate, formatPrice } from "@/lib/format";
import { isMobileMoney, OPERATOR_NAME } from "@/lib/payment";
import { getSettings } from "@/lib/settings";
import { madagascarTime } from "@/lib/shipping";
import { stockColorName } from "@/lib/variant-choice";
import { variantText } from "@/lib/variants";
import { vignetteDe } from "@/lib/vignette-produit";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin.dashboard");
  return { title: t("metaTitle") };
}

const MEILLEURS = 4;
const STOCKS = 4;
const VIGNETTE = { customTemplate: true, customColors: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } }, variants: { select: { id: true, label: true, color: true, stock: true } } } as const;
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function TodayPage({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireAdmin();
  const jours = periodeDe((await searchParams).p);
  // Les jours sont ceux de Madagascar, quel que soit le fuseau du serveur (UTC en production).
  const aujourdhui = madagascarTime();
  const { premier, debut, avant } = bornes(jours, aujourdhui);

  const [{ currency }, locale, t, couleurs, enCours, vendues, clients, clientsAvant, produits] = await Promise.all([
    getSettings(),
    getLocale(),
    getTranslations("admin.dashboard"),
    getTranslations("customizer.colors"),
    db.order.findMany({ where: { OR: [EN_ATELIER, { ...GROUPES.paiement, paymentReference: { not: null } }] }, include: { items: { orderBy: { id: "asc" } } } }),
    db.order.findMany({
      where: { createdAt: { gte: avant }, status: { in: REVENUE_STATUSES } },
      select: { createdAt: true, totalCents: true, status: true, paymentMethod: true, paymentReference: true, items: { select: { productId: true, name: true, imageUrl: true, quantity: true, priceCents: true } } },
    }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: { gte: debut } } }),
    db.user.count({ where: { role: "CUSTOMER", createdAt: { gte: avant, lt: debut } } }),
    db.product.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, stock: true, ...VIGNETTE } }),
  ]);
  const prix = (cents: number) => formatPrice(cents, currency, locale);

  const rangee = rangeeDuJour(enCours, aujourdhui);
  const aVerifier = rangee.filter((c) => c.etat === "verifier").length;
  const aRemplir = rangee.length - aVerifier;
  const noms = nommer(rangee.map((c) => c.commande));
  const haronas = await Promise.all(
    rangee.slice(0, HARONAS_MAX).map(async ({ commande: o, etat, reste, retard }): Promise<HaronaDuJour> => {
      const commun = {
        id: o.id,
        nom: noms.get(o.id)!,
        prenom: prenomClient(o),
        objets: o.items.flatMap((i) => objetDuHarona(i.id, i.imageUrl, lireCreationCommandee(i.customization) ? 2 : null)),
        rang: await db.order.count({ where: { createdAt: { lt: o.createdAt } } }),
      };
      if (etat === "verifier") return { ...commun, type: "paiement", montant: prix(o.totalCents), moyen: isMobileMoney(o.paymentMethod) ? OPERATOR_NAME[o.paymentMethod] : "", reference: o.paymentReference ?? "" };
      const promis = o.estimatedDelivery && jourPromis(o.estimatedDelivery, aujourdhui, locale);
      return {
        ...commun,
        type: "travail",
        travail: etat === "fabriquer" ? t("aFabriquer", { n: reste }) : t("aEmballer"),
        promis: promis && t("promis", { proche: promis.proche ?? "non", jour: promis.jour }),
        retard: retard && t("retard", { quoi: retard }),
      };
    }),
  );
  const br = () => <br />;
  const titre = aRemplir > 0 ? t.rich("remplir", { n: aRemplir, br }) : aVerifier > 0 ? t.rich("verifierTitre", { n: aVerifier, br }) : t.rich("rien", { br });
  const suite = aVerifier === 0 ? t("verifies") : aRemplir > 0 ? t("verifier", { n: aVerifier }) : "";

  const { periode, precedente } = bilanVentes(vendues, debut);
  const chiffre = (label: string, valeur: string, actuel: number, precedent: number): Chiffre => {
    const ecart = evolution(actuel, precedent);
    const note = ecart === null ? t("sansComparaison") : ecart === 0 ? t("pareil", { jours }) : t("evolution", { valeur: `${ecart > 0 ? "+" : "−"}${Math.abs(ecart)}`, jours });
    return { label, valeur, note };
  };
  const chiffres = [
    chiffre(t("encaisse"), prix(periode.encaisse), periode.encaisse, precedente.encaisse),
    chiffre(t("orders"), String(periode.commandes), periode.commandes, precedente.commandes),
    chiffre(t("averageOrder"), prix(periode.moyen), periode.moyen, precedente.moyen),
    chiffre(t("newCustomers"), String(clients), clients, clientsAvant),
  ];
  const parJour = joursVentes(vendues, premier, jours);
  const meilleur = parJour.reduce((m, j) => (j.cents > m.cents ? j : m));
  const [premierJour, dernierJour] = [formatDate(premier, locale, "day"), formatDate(aujourdhui, locale, "day")];

  const recentes = vendues.filter((c) => c.createdAt >= debut);
  const meilleurs = meilleursProduits(recentes, MEILLEURS);
  const fiches = await db.product.findMany({ where: { id: { in: meilleurs.flatMap((m) => m.productId ?? []) } }, select: { id: true, name: true, ...VIGNETTE } });

  const bas = bientotEpuises(produits);

  return (
    <>
      <HaronasDuJour titre={titre} phrase={`${majuscule(formatDate(aujourdhui, locale, "weekday"))}. ${suite}`.trim()} haronas={haronas} total={rangee.length} />
      <Ventes
        periode={jours}
        periodes={PERIODES}
        chiffres={chiffres}
        resume={meilleur.cents > 0 ? t("resume", { total: prix(periode.encaisse), debut: premierJour, fin: dernierJour, jour: formatDate(meilleur.jour, locale, "day"), montant: prix(meilleur.cents) }) : null}
        histogramme={{
          jours: parJour.map((j) => ({ cle: j.jour.toISOString(), cents: j.cents, texte: majuscule(t("lecture", { jour: formatDate(j.jour, locale, "weekday"), montant: prix(j.cents) })), commandes: t("chartOrders", { count: j.commandes }) })),
          meilleur: t("meilleurJour", { montant: prix(meilleur.cents) }),
          debut: premierJour,
          fin: dernierJour,
        }}
        meilleurs={meilleurs.map((m) => {
          const fiche = fiches.find((f) => f.id === m.productId);
          return { cle: m.cle, nom: fiche?.name ?? m.nom, image: fiche ? vignetteDe(fiche) : m.image ? { src: m.image, largeur: 180, hauteur: 180, detouree: false } : null, vendus: m.vendus, montant: prix(m.cents) };
        })}
      />
      <BientotEpuise
        articles={bas.slice(0, STOCKS).map(({ cle, produit, label, color, stock }) => ({
          cle,
          produit: produit.id,
          nom: [produit.name, variantText(label, stockColorName(color, couleurs))].filter(Boolean).join(", "),
          image: vignetteDe(color ? { ...produit, variants: [{ color }] } : produit),
          stock,
        }))}
        reste={bas.length > STOCKS}
      />
    </>
  );
}
