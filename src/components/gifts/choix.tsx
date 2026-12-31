"use client";

import { useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react";
import { Harona } from "@/components/creations/harona";
import { usePrenom } from "@/components/creations/prenom";
import { LienPrenom } from "@/components/home/lien-prenom";
import { RangeeHaronas, type HaronaCadeau } from "@/components/home/offrir";
import { TITRE } from "@/components/home/section";
import { buttonVariants } from "@/components/ui/button";
import type { CleCreation } from "@/lib/creations/creations";
import { PRENOM_MAX } from "@/lib/creations/prenom";
import { cn } from "@/lib/utils";

/** Ancre de la section où l'on écrit le nom ; les liens des haronas y mènent (gifts/page.tsx). */
const ANCRE = "a-son-nom";

export type HaronaAComposer = {
  nom: string;
  /** Somme des objets, déjà écrite. */
  total: string;
  /** `image` et `vignette` suivent le nom écrit. */
  objets: { cle: string; produit: string; prix: string; slug: string; textMax: number; creation: CleCreation; couleur?: string; image: ReactNode; vignette: ReactNode; style: CSSProperties }[];
};

type Textes = { rangee: string; titre: string; champ: string; ecrire: string; objets: string; personnaliser: string; total: string; conseil: string };

/**
 * Les haronas à offrir, puis celui qu'on a choisi, à composer objet par objet. Sans JavaScript, chaque harona est un lien
 * vers cette même page, qui le montre choisi (`?pour=`). `mot` : la carte écrite à la main et le colis sans prix, demandés à la commande.
 * `haronas` et `cartes` : mêmes haronas, dans le même ordre.
 */
export function Choix({ cartes, haronas, depart, mot, textes }: { cartes: HaronaCadeau[]; haronas: HaronaAComposer[]; depart: number; mot: { titre: string; texte: string } | null; textes: Textes }) {
  const { saisie, nom, ecrire } = usePrenom();
  const [rang, setRang] = useState(depart);
  const section = useRef<HTMLElement>(null);
  const { objets, total } = haronas[rang];
  const { coloris, encre } = cartes[rang];
  // Place des objets qui dépassent, la même pour tous les haronas : en changer ne déplace pas le titre.
  const depasse = Math.max(...cartes.map((c) => c.depasse / c.largeur));

  const choisir = (e: MouseEvent, choisi: number) => {
    // Ouverture dans un autre onglet : le lien s'en charge.
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    setRang(choisi);
    ecrire(haronas[choisi].nom);
    section.current?.focus({ preventScroll: true });
    // Défilement doux ou immédiat : c'est la feuille de style qui le dit (prefers-reduced-motion).
    section.current?.scrollIntoView({ block: "start" });
  };

  return (
    <>
      <div className="overflow-hidden bg-rose">
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="px-4 pb-11.5 sm:px-6 lg:px-10 lg:pb-21">
            <RangeeHaronas cadeaux={cartes} auClic={choisir} aria-label={textes.rangee} />
          </div>
        </div>
      </div>

      <section
        ref={section}
        id={ANCRE}
        tabIndex={-1}
        aria-labelledby={`${ANCRE}-titre`}
        className="overflow-hidden bg-orange focus-visible:outline-offset-[-3px] focus-visible:shadow-none"
      >
        <div className="@container mx-auto w-full max-w-[1440px]">
          <div className="grid grid-cols-[minmax(0,1fr)] gap-y-8.5 px-4 pt-13.5 pb-12.5 [--harona:min(76.9cqw,22rem)] sm:px-6 lg:grid-cols-2 lg:grid-rows-[auto_1fr] lg:gap-x-15 lg:px-10 lg:pt-24 lg:pb-27.5 lg:[--harona:30.6cqw]">
            <h2 id={`${ANCRE}-titre`} className={cn(TITRE, "lg:text-[6.94cqw]")}>
              {textes.titre}
            </h2>

            <div className="mx-auto w-(--harona) lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center" style={{ paddingTop: `calc(var(--harona) * ${depasse.toFixed(3)})` }}>
              <Harona coloris={coloris} mot={nom} encre={encre} className="w-full">
                {objets.map((o) => (
                  <div key={`${rang}-${o.cle}`} className="absolute z-2" style={o.style}>
                    {o.image}
                  </div>
                ))}
              </Harona>
            </div>

            <div className="flex w-full max-w-130 flex-col gap-6">
              <div>
                <label htmlFor="nom-harona" className="font-bold">
                  {textes.champ}
                </label>
                <input
                  id="nom-harona"
                  type="text"
                  value={saisie}
                  maxLength={PRENOM_MAX}
                  autoComplete="off"
                  enterKeyHint="done"
                  placeholder={textes.ecrire}
                  onChange={(e) => ecrire(e.target.value)}
                  className="mt-2 block h-13.5 w-full rounded-full border-2 border-foreground bg-white px-5.5 text-[1.0625rem] font-medium placeholder:text-muted-foreground"
                />
              </div>
              <ul aria-label={textes.objets} className="flex flex-col gap-4">
                {objets.map((o) => (
                  <li key={`${rang}-${o.cle}`} className="flex items-center gap-4">
                    <div className="flex size-18 shrink-0 items-center justify-center">{o.vignette}</div>
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-2">
                      <p className="min-w-0 flex-1 basis-36 text-[1.0625rem] leading-[1.35]">
                        <b className="block font-bold">{o.produit}</b>
                        {o.prix}
                      </p>
                      <LienPrenom slug={o.slug} textMax={o.textMax} idee={o.creation} couleur={o.couleur} className={buttonVariants({ size: "md", className: "h-11 text-base font-[650]" })}>
                        {textes.personnaliser} <span className="sr-only">{o.produit}</span>
                      </LienPrenom>
                    </div>
                  </li>
                ))}
              </ul>
              <p className="flex flex-wrap items-baseline justify-between gap-x-4">
                <span className="text-[1.0625rem] font-bold">{textes.total}</span>
                <b className="text-[2.125rem] leading-none font-extrabold tracking-[-0.04em] tabular-nums">{total}</b>
              </p>
              {objets.length > 1 && <p className="text-[1.0625rem]">{textes.conseil}</p>}
              {mot && (
                <div className="border-t-2 border-foreground pt-5 text-[1.0625rem]">
                  <h3 className="text-xl font-bold">{mot.titre}</h3>
                  <p className="mt-1">{mot.texte}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
