"use client";

import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

/*
 * Les tracés du harona ne sont chargés que si la page s'affiche : Next met la page introuvable et la page d'erreur dans la
 * réponse de toutes les autres pages. Si le réseau manque aussi pour eux, la page se passe du dessin.
 */
const HaronaSeul = dynamic(() => import("./harona-seul").then((m) => m.HaronaSeul).catch(() => () => null));

/** Page introuvable et page d'erreur : grand titre sur bleu, un bouton, et un harona vide qui sort en bas de l'écran. */
export function PageVide({ titre, texte, children }: { titre: "notFoundTitle" | "errorTitle"; texte: "notFoundText" | "errorText"; children: ReactNode }) {
  const t = useTranslations("pages");
  return (
    <section data-entete="bleu" className="relative -mt-16 overflow-hidden bg-bleu text-white lg:-mt-21">
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className="relative px-4 pt-23 sm:px-6 lg:min-h-[max(42rem,62.5cqw)] lg:px-10 lg:pt-[11.8cqw] lg:pb-14">
          <div className="relative z-1 lg:max-w-[52.8cqw]">
            <h1 className="display text-[clamp(2.75rem,16.9cqw,6.5rem)] break-words lg:text-[9.45cqw]">{t(titre)}</h1>
            <p className="my-5 max-w-105 text-lg lg:my-7.5 lg:text-xl">{t(texte)}</p>
            {children}
          </div>
          <div aria-hidden="true" className="pointer-events-none mx-auto mt-15 -mb-4 w-[min(77cqw,26rem)] rotate-12 lg:absolute lg:right-[3.5cqw] lg:-bottom-[1cqw] lg:m-0 lg:w-[41.7cqw] lg:rotate-14">
            <HaronaSeul mot={t("oops")} />
          </div>
        </div>
      </div>
    </section>
  );
}
