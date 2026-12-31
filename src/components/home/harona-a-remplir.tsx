"use client";

import { useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Harona } from "@/components/creations/harona";
import { usePrenom } from "@/components/creations/prenom";
import { Link } from "@/i18n/navigation";
import type { CleCreation } from "@/lib/creations/creations";
import type { CleObjet } from "@/lib/creations/objets";
import { PRENOM_MAX } from "@/lib/creations/prenom";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import { LienPrenom } from "./lien-prenom";
import { grandBouton } from "./section";

export type ObjetHeros = {
  cle: CleObjet;
  slug: string;
  textMax: number;
  /** Création montrée dans le harona. */
  creation: CleCreation;
  /** Sa couleur, en hexadécimal : L'établi ouvre l'objet dans la même. */
  couleur?: string;
  prixCents: number;
  /** « Tasse, 15 000 Ar » */
  puce: string;
  /** « Commencer par la tasse » */
  commencer: string;
  /** « Personnaliser la tasse, 15 000 Ar » */
  seul: string;
  image: ReactNode;
  /** Place dans le harona. */
  style: CSSProperties;
};

/**
 * Le haut de l'accueil occupe tout l'écran, bandeau déduit (`--bandeau`, globals.css) : rien de la section suivante ne
 * dépasse, et le bouton est toujours visible. `svh` : barres du navigateur déduites.
 * Sur téléphone, le panier prend la place qui reste entre le titre et le champ : son bas passe derrière le bloc blanc.
 * Sur ordinateur, il remplit la hauteur, et déborde du cadre de 1440 px quand l'écran est plus large.
 */
const MESURES = {
  "--heros": "calc(100svh - var(--bandeau))",
  "--debord": "clamp(0px, (100vw - 1440px) / 3, 10rem)",
  "--panier-pc": "min(46cqw + var(--debord), max(26rem, (var(--heros) - 6.5rem) / 1.1))",
} as CSSProperties;
/** Chute de l'objet dans le harona (et remontée), coupée par prefers-reduced-motion dans globals.css. */
const TRANSITION = "translate .7s cubic-bezier(.3,1.35,.5,1), opacity .25s, visibility .25s";

/** Le haut de l'accueil : le prénom, les objets à cocher et le harona qui se remplit. */
export function HaronaARemplir({ titre, phrase, objets, depart, currency, tousLesProduits }: { titre: string; phrase: string; objets: ObjetHeros[]; depart: CleObjet[]; currency: string; tousLesProduits: string }) {
  const t = useTranslations("home.heros");
  const locale = useLocale();
  const { saisie, nom, ecrire } = usePrenom();
  const [coches, setCoches] = useState<readonly CleObjet[]>(depart);
  const puces = useRef<HTMLUListElement>(null);

  const dedans = objets.filter((o) => coches.includes(o.cle));
  const total = dedans.reduce((somme, o) => somme + o.prixCents, 0);
  const premier = dedans[0];
  const bouton = grandBouton(undefined, "w-full lg:w-auto lg:min-h-15 lg:shrink-0 lg:px-7 lg:text-[1.125rem]");

  return (
    <div className="relative flex min-h-(--heros) flex-col lg:justify-center lg:px-10 lg:pt-24 lg:pb-7" style={MESURES}>
      <div className="relative z-10 px-4 pt-18 sm:px-6 lg:w-[48cqw] lg:p-0">
        <h1 className="display text-[clamp(2.5rem,min(13.6cqw,7.6svh),6rem)] lg:text-[min(8.3cqw,14svh)]">{titre}</h1>
        <p className="mt-2 max-w-[44ch] text-base lg:max-w-[50ch] leading-[1.3] font-medium lg:mt-[clamp(.75rem,2.2svh,1.25rem)] lg:text-[clamp(1.125rem,1.6cqw,1.4375rem)]">{phrase}</p>
      </div>

      <div className="relative min-h-26 flex-1 lg:static lg:min-h-0 lg:flex-none">
        <div className="absolute inset-y-0 left-1/2 aspect-[1/.75] max-w-[min(88cqw,30rem)] -translate-x-1/2 lg:inset-y-auto lg:right-[calc(3.2cqw-var(--debord))] lg:bottom-[calc(var(--panier-pc)*-.13)] lg:left-auto lg:aspect-auto lg:w-(--panier-pc) lg:max-w-none lg:translate-x-0">
          <Harona coloris="lilas" mot={nom} className="max-lg:mt-[33%]">
            <div className="absolute inset-0 translate-y-[1.5%]">
            {objets.map((o) => {
              const dehors = !coches.includes(o.cle);
              return (
                <div key={o.cle} className={cn("absolute", dehors && "invisible -translate-y-104 opacity-0")} style={{ ...o.style, transition: TRANSITION }}>
                  {o.image}
                </div>
              );
            })}
            </div>
          </Harona>
        </div>
      </div>

      <div className="relative z-10 flex flex-col gap-3 bg-white pt-3.5 pb-4 lg:mt-[clamp(1.25rem,3.4svh,2.25rem)] lg:w-[48cqw] lg:gap-4 lg:bg-transparent lg:p-0">
        <div className="flex flex-col gap-1.5 px-4 sm:px-6 lg:p-0">
          <label htmlFor="prenom" className="text-[0.9375rem] font-semibold lg:text-base">
            {t("champ")}
          </label>
          <div className="flex flex-col gap-2.5 lg:flex-row">
            <input
              id="prenom"
              type="text"
              value={saisie}
              maxLength={PRENOM_MAX}
              autoComplete="off"
              enterKeyHint="done"
              placeholder={t("ecrire")}
              onChange={(e) => ecrire(e.target.value)}
              className="h-13 w-full min-w-0 rounded-full border-2 border-foreground bg-white px-6 text-xl font-[650] placeholder:font-medium placeholder:text-muted-foreground lg:h-15 lg:max-w-[24rem] lg:flex-1"
            />
            {objets.length === 0 ? (
              <Link href="/products" className={bouton}>
                {tousLesProduits}
              </Link>
            ) : premier ? (
              <LienPrenom slug={premier.slug} textMax={premier.textMax} idee={premier.creation} couleur={premier.couleur} className={bouton}>
                {dedans.length === 1 ? premier.seul : premier.commencer}
              </LienPrenom>
            ) : (
              // Rien à commander : le bouton ramène aux objets à cocher.
              <button
                type="button"
                onClick={() => puces.current?.querySelector("button")?.focus()}
                className={cn(bouton, "border-2 border-dashed border-foreground bg-transparent text-foreground hover:bg-foreground/10")}
              >
                {t("choisir")}
              </button>
            )}
          </div>
        </div>

        {objets.length > 0 && (
          <>
            <p className="px-4 leading-[1.35] max-lg:[@media(max-height:44rem)]:sr-only sm:px-6 lg:p-0 lg:text-[1.0625rem]">
              <b aria-live="polite" className="font-[650]">
                {t("total", { count: dedans.length, prix: formatPrice(total, currency, locale) })}
              </b>{" "}
              {dedans.length > 1 && <span className="max-lg:[@media(max-height:44rem)]:hidden">{t("unParUn")}</span>}
            </p>
            <ul
              ref={puces}
              aria-label={t("objets")}
              className="relative -my-2 flex gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none] sm:px-6 lg:my-0 lg:flex-wrap lg:gap-2.5 lg:overflow-visible lg:p-0"
            >
              {objets.map((o) => {
                const coche = coches.includes(o.cle);
                const Signe = coche ? Check : Plus;
                return (
                  <li key={o.cle} className="shrink-0">
                    <button
                      type="button"
                      aria-pressed={coche}
                      onClick={() => setCoches(coche ? coches.filter((c) => c !== o.cle) : [...coches, o.cle])}
                      className={cn(
                        "flex min-h-11 items-center gap-1.5 rounded-full border-2 border-foreground px-3.5 text-[0.9375rem] font-[650] whitespace-nowrap lg:min-h-11.5 lg:text-base",
                        coche ? "bg-lilas" : "hover:bg-foreground/10",
                      )}
                    >
                      <Signe className="size-4" strokeWidth={3} aria-hidden />
                      {o.puce}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}

      </div>
    </div>
  );
}
