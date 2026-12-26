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

/** Chute de l'objet dans le harona (et remontée), coupée par prefers-reduced-motion dans globals.css. */
/**
 * Largeur du panier sur téléphone : toute la place, moins sur un écran court. Le titre et le champ du prénom prennent
 * environ 20,5rem ; le panier et ce qui en dépasse font 1,265 fois sa largeur. `svh` : barres du navigateur déduites.
 */
const PANIER = { "--panier": "min(28rem, clamp(15rem, (100svh - 20.5rem) / 1.265, 87.7cqw))" } as CSSProperties;
const TRANSITION = "translate .7s cubic-bezier(.3,1.35,.5,1), opacity .25s, visibility .25s";

/** Le haut de l'accueil : le prénom, les objets à cocher et le harona qui se remplit. */
export function HaronaARemplir({ titre, objets, depart, currency, tousLesProduits }: { titre: string; objets: ObjetHeros[]; depart: CleObjet[]; currency: string; tousLesProduits: string }) {
  const t = useTranslations("home.heros");
  const locale = useLocale();
  const { saisie, nom, ecrire } = usePrenom();
  const [coches, setCoches] = useState<readonly CleObjet[]>(depart);
  const puces = useRef<HTMLUListElement>(null);

  const dedans = objets.filter((o) => coches.includes(o.cle));
  const total = dedans.reduce((somme, o) => somme + o.prixCents, 0);
  const premier = dedans[0];
  const bouton = grandBouton(undefined, "w-full lg:min-h-15 lg:text-[1.1875rem]");

  return (
    <div className="relative lg:min-h-[62.5cqw] lg:px-10 lg:pt-32 lg:pb-10">
      <h1 className="display relative z-10 px-4 pt-19 text-[clamp(2.75rem,14.1cqw,6rem)] sm:px-6 lg:w-[45cqw] lg:p-0 lg:text-[9.44cqw]">{titre}</h1>

      <div
        className={cn(
          "relative mx-auto aspect-[342/312] min-h-0 w-(--panier) max-w-full lg:absolute lg:bottom-[-5.2cqw] lg:left-[51.5cqw] lg:mt-0 lg:aspect-auto lg:w-[44.4cqw] lg:max-w-none",
          objets.length > 0 ? "mt-[calc(var(--panier)*.35)]" : "mt-8",
        )}
        style={PANIER}
      >
        <Harona coloris="lilas" mot={nom}>
          {objets.map((o) => {
            const dehors = !coches.includes(o.cle);
            return (
              <div key={o.cle} className={cn("absolute", dehors && "invisible -translate-y-104 opacity-0")} style={{ ...o.style, transition: TRANSITION }}>
                {o.image}
              </div>
            );
          })}
        </Harona>
      </div>

      <div className="relative z-10 flex flex-col gap-3 bg-white pt-4 pb-4.5 lg:mt-7.5 lg:w-[44cqw] lg:gap-5 lg:bg-transparent lg:p-0">
        <div className="flex flex-col gap-1.5 px-4 sm:px-6 lg:max-w-[34.8cqw] lg:p-0">
          <label htmlFor="prenom" className="text-[0.9375rem] font-semibold">
            {t("champ")}
          </label>
          <input
            id="prenom"
            type="text"
            value={saisie}
            maxLength={PRENOM_MAX}
            autoComplete="off"
            enterKeyHint="done"
            placeholder={t("ecrire")}
            onChange={(e) => ecrire(e.target.value)}
            className="h-14.5 w-full rounded-full border-2 border-foreground bg-white px-6 text-xl font-[650] placeholder:text-muted-foreground"
          />
        </div>

        {objets.length > 0 && (
          <>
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
                        coche ? "bg-primary text-primary-foreground" : "hover:bg-foreground/10",
                      )}
                    >
                      <Signe className="size-4" strokeWidth={3} aria-hidden />
                      {o.puce}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p aria-live="polite" className="px-4 font-[650] sm:px-6 lg:p-0 lg:text-[1.0625rem]">
              {t("total", { count: dedans.length, prix: formatPrice(total, currency, locale) })}
            </p>
          </>
        )}

        <div className="px-4 sm:px-6 lg:max-w-[34.8cqw] lg:p-0">
          {objets.length === 0 ? (
            <Link href="/products" className={bouton}>
              {tousLesProduits}
            </Link>
          ) : premier ? (
            <LienPrenom slug={premier.slug} textMax={premier.textMax} idee={premier.creation} className={bouton}>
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
    </div>
  );
}
