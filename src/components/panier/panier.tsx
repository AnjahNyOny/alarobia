"use client";

import { useOptimistic, useState, useTransition, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { setCartQuantity } from "@/actions/cart";
import { lien } from "@/components/account/styles";
import { grandBouton } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { Barre, BOUTON_BARRE } from "./barre";
import { Quantite } from "./quantite";

export type LigneDuPanier = {
  cle: string;
  /** Nom avec taille et couleur, pour les lecteurs d'écran. */
  nom: string;
  quantite: number;
  max: number;
  /** Prix de la ligne pour chaque quantité possible, déjà écrits : le changement s'affiche avant la réponse du serveur. */
  prix: string[];
  visuel: ReactNode;
  details: ReactNode;
  /** Lien qui rouvre une création dans L'établi. */
  modifier: ReactNode;
};

type Montants = {
  objets: string;
  /** Total des objets, remise déduite. */
  aPayer: string;
  livraison: { libelle: string; montant: string } | null;
};

/**
 * La page du panier : le harona (`haut`), les lignes et le total dans un panneau blanc, les idées à ajouter (`bande`), et la
 * barre du téléphone. La quantité et le prix d'une ligne changent tout de suite ; les totaux viennent toujours du serveur
 * et s'effacent à moitié en l'attendant.
 */
export function Panier({ haut, bande, lignes, montants, promo, bloque }: { haut: ReactNode; bande: ReactNode; lignes: LigneDuPanier[]; montants: Montants; promo: ReactNode; bloque: boolean }) {
  const t = useTranslations("cart");
  const [enCours, start] = useTransition();
  const [echec, setEchec] = useState(false);
  const [vues, appliquer] = useOptimistic(lignes, (etat, { cle, quantite }: { cle: string; quantite: number }) =>
    etat.flatMap((l) => (l.cle !== cle ? [l] : quantite > 0 ? [{ ...l, quantite }] : [])),
  );
  const changer = (cle: string, quantite: number) =>
    start(async () => {
      setEchec(false);
      appliquer({ cle, quantite });
      try {
        await setCartQuantity(cle, quantite);
      } catch {
        start(() => setEchec(true));
      }
    });
  const retirer = (cle: string) => {
    // Le bouton disparaît avec sa ligne : le focus repart du contenu, pas du haut de la page.
    document.getElementById("contenu")?.focus({ preventScroll: true });
    changer(cle, 0);
  };
  const vide = lignes.length === 0;
  const attente = cn("transition-opacity", enCours && "opacity-40");
  const commander = (className?: string) => (
    <Link href="/checkout" className={grandBouton(undefined, className)}>
      {t("checkout")}
    </Link>
  );

  return (
    <div className="[&_:is(a,button,input,summary)]:scroll-mb-28 lg:[&_:is(a,button,input,summary)]:scroll-mb-4">
      <section data-entete="orange" className="relative -mt-16 overflow-clip bg-orange lg:-mt-21">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="lg:grid lg:min-h-[max(62.5cqw,44rem)] lg:grid-cols-2">
            {haut}
            <div className="relative z-9 rounded-t-[34px] bg-white px-4 pt-3.5 pb-6 sm:px-6 lg:rounded-t-none lg:rounded-l-[56px] lg:px-[3.9cqw] lg:pt-[max(6.4cqw,6rem)] lg:pb-11">
              <div aria-hidden className="absolute inset-y-0 left-full hidden w-screen bg-white lg:block" />
              {vide ? (
                <div className="py-7.5">
                  <p className="mb-5 text-[1.375rem]">{t("empty")}</p>
                  <Link href="/products" className={grandBouton()}>
                    {t("personalize")}
                  </Link>
                </div>
              ) : (
                <>
                  <ul>
                    {vues.map((l) => (
                      <li key={l.cle} className="grid grid-cols-[88px_minmax(0,1fr)] items-center gap-x-4 gap-y-1 py-4 lg:[@media(max-height:48rem)]:py-2 max-[359px]:grid-cols-[64px_minmax(0,1fr)] lg:grid-cols-[min(8.3cqw,120px)_minmax(0,1fr)_auto] lg:gap-x-[1.8cqw]">
                        <div className="max-lg:row-span-2">{l.visuel}</div>
                        <div className="min-w-0">
                          {l.details}
                          <div className="flex flex-wrap gap-x-5">
                            {l.modifier}
                            <button type="button" onClick={() => retirer(l.cle)} className={cn(lien, "min-w-11 cursor-pointer")}>
                              {t("remove")}
                              <span className="sr-only"> {l.nom}</span>
                            </button>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 lg:flex-col lg:items-end">
                          <b className="text-xl font-extrabold tracking-[-0.03em] whitespace-nowrap tabular-nums lg:text-2xl">{l.prix[l.quantite - 1]}</b>
                          <Quantite valeur={l.quantite} max={l.max} nom={l.nom} changer={(q) => changer(l.cle, q)} />
                        </div>
                      </li>
                    ))}
                  </ul>
                  {echec && (
                    <p role="alert" className="py-2 font-medium text-destructive">
                      {t("updateFailed")}
                    </p>
                  )}
                  {promo}
                  <dl aria-busy={enCours} className={cn("text-[1.125rem] tabular-nums", attente)}>
                    <div className="hidden items-baseline justify-between gap-4 pt-3 pb-1.5 lg:flex">
                      <dt className="text-xl font-bold">{t("items")}</dt>
                      <dd aria-live="polite" className="text-[2.75rem] leading-tight font-extrabold tracking-[-0.04em] whitespace-nowrap">
                        {montants.objets}
                      </dd>
                    </div>
                    {montants.livraison && (
                      <div className="flex flex-wrap justify-between gap-x-4 pt-4 pb-1 lg:pt-0 lg:pb-5.5">
                        <dt>{montants.livraison.libelle}</dt>
                        <dd className="font-bold whitespace-nowrap">{montants.livraison.montant}</dd>
                      </div>
                    )}
                  </dl>
                  {bloque ? <p className="mt-3 hidden font-medium text-destructive lg:block">{t("blocked")}</p> : <div className="hidden lg:block">{commander("min-h-15 w-full text-[1.1875rem]")}</div>}
                </>
              )}
            </div>
          </div>
        </div>
      </section>
      {bande}
      {!vide && (
        <Barre montant={<span className={attente}>{montants.aPayer}</span>} precision={bloque ? <span className="font-medium text-destructive">{t("blocked")}</span> : t("withoutDelivery")}>
          {!bloque && commander(BOUTON_BARRE)}
        </Barre>
      )}
    </div>
  );
}
