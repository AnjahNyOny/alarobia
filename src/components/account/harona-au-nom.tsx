"use client";

import type { ReactNode } from "react";
import { Harona } from "@/components/creations/harona";
import { usePrenom } from "@/components/creations/prenom";

/**
 * Le harona de la connexion, au nom écrit dans le formulaire. Il est coupé par le bas : par la page sur ordinateur, par le
 * panneau du formulaire sur téléphone. Les marges du haut laissent la place des objets qui en dépassent.
 */
export function HaronaAuNom({ coussin, gourde, casquette }: { coussin: ReactNode; gourde: ReactNode; casquette: ReactNode }) {
  const { nom } = usePrenom();
  return (
    <div
      aria-hidden
      data-harona={nom}
      className="mx-auto mt-[min(33.3cqw,10.6rem)] aspect-[260/163] w-[66.7cqw] min-h-0 max-w-85 lg:mt-auto lg:mb-[-5.3cqw] lg:ml-[9cqw] lg:aspect-auto lg:w-[32.64cqw] lg:max-w-none lg:pt-[15cqw]"
    >
      <Harona coloris="bleu" mot={nom} encre="#ffffff">
        <div className="absolute top-[-36.06%] left-[7.69%] z-1 w-[44.23%] -rotate-9">{coussin}</div>
        <div className="absolute top-[-39.22%] left-[51.92%] z-2 w-[17.69%] rotate-5">{gourde}</div>
        <div className="absolute top-[-1.87%] left-[61.54%] z-3 w-[36.54%] rotate-11">{casquette}</div>
      </Harona>
    </div>
  );
}
