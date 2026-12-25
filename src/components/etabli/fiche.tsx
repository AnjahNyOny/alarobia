import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPrice, weekdayName } from "@/lib/format";
import type { Reprise } from "@/lib/etabli/atelier";
import type { ProduitEtabli } from "@/lib/etabli/produit";
import { estimateDelivery, zoneName, type DeliveryDelay } from "@/lib/shipping";
import { TECHNIQUES, type Days } from "@/lib/techniques";
import { cn } from "@/lib/utils";
import { TITRE } from "./titre";
import { EtabliProvider } from "./contexte";
import { Etabli } from "./etabli";
import { MemeDessin } from "./meme-dessin";

type Zone = DeliveryDelay & { name: string; nameEn: string; nameMg: string };

/** Le haut de la fiche d'un produit personnalisable : L'établi, le même dessin sur d'autres objets, la description et la date. */
export async function FicheEtabli({ produit, produits, perso, idee, creation, reprise, currency, aujourdhui, zone, fraisCents, contact, description, children }: {
  produit: ProduitEtabli;
  /** Tous les objets personnalisables en vente, celui-ci compris, avec leur nom dans la langue de la page. */
  produits: ProduitEtabli[];
  perso: string;
  idee: string;
  /** Personnalisation du panier à rouvrir, et son contenu si elle y est toujours. */
  creation: string;
  reprise: Reprise | null;
  currency: string;
  /** Date du calendrier malgache. */
  aujourdhui: Date;
  zone: Zone | undefined;
  fraisCents: number;
  contact: string;
  description: string;
  /** Ce que la fiche a de plus : caractéristiques, note, favori. */
  children: ReactNode;
}) {
  const [t, accueil, locale] = await Promise.all([getTranslations("etabli.bande"), getTranslations("home.groupe"), getLocale()]);
  const nomZone = zone && zoneName(zone, locale);
  const delais = TECHNIQUES.flatMap((technique) => {
    const jours: Days | null = produit.techniques[technique];
    return jours && zone ? [{ technique, jours, date: estimateDelivery(aujourdhui, { minDays: zone.minDays + jours.minDays, maxDays: zone.maxDays + jours.maxDays }) }] : [];
  });
  const duree = ({ minDays: min, maxDays: max }: Days) => (min === max ? t("jours", { max }) : t("joursEntre", { min, max }));
  const [premier, ...suivants] = delais;
  const phrases = premier && [
    t(fraisCents > 0 ? "fait" : "faitOffert", { technique: premier.technique, jours: duree(premier.jours), date: formatDate(premier.date, locale, "weekday"), zone: nomZone!, prix: formatPrice(fraisCents, currency, locale) }),
    ...suivants.map((d) => t("autre", { technique: d.technique, jours: duree(d.jours), date: formatDate(d.date, locale, "weekday") })),
    t("refait"),
  ];
  const titre = cn(TITRE, "mb-4.5 text-[clamp(2.5rem,3.9vw,3.5rem)]");
  return (
    <>
      <h1 id="etabli-titre" className="sr-only">
        {produit.nom}
      </h1>
      <EtabliProvider
        produits={produits}
        produitId={produit.id}
        depart={{ perso, idee, creation }}
        reprise={reprise}
        currency={currency}
        livraison={{ aujourdhui: [aujourdhui.getFullYear(), aujourdhui.getMonth(), aujourdhui.getDate()], zone: zone && nomZone ? { nom: nomZone, minDays: zone.minDays, maxDays: zone.maxDays } : null }}
        groupe={`mailto:${contact}?subject=${encodeURIComponent(accueil("sujet"))}`}
      >
        <Etabli />
        <MemeDessin />
      </EtabliProvider>
      <section className="bg-jaune py-14 lg:py-19">
        <div className="mx-auto grid w-full max-w-360 grid-cols-[minmax(0,1fr)] gap-x-20 gap-y-12 px-4 sm:px-6 lg:grid-cols-2 lg:px-10">
          <div className="text-lg leading-[1.5]">
            <h2 className={titre}>{produit.nom}</h2>
            <p className="max-w-[30rem]">{description}</p>
            {children}
          </div>
          {phrases && (
            <div className="text-lg leading-[1.5]">
              <h2 className={titre}>{t("chezVous", { jour: weekdayName(premier.date, locale) })}</h2>
              <p className="max-w-[30rem]">{phrases.join(" ")}</p>
              <p className="mt-4">
                <Link href="/help#livraison" className="inline-flex min-h-11 items-center font-[650] underline underline-offset-4">
                  {t("ailleurs")}
                </Link>
              </p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
