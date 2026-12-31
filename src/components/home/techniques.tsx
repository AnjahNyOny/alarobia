"use client";

import { useState, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { CleCreation } from "@/lib/creations/creations";
import { cn } from "@/lib/utils";
import { LienPrenom } from "./lien-prenom";
import { grandBouton, TITRE } from "./section";

export type Technique = { cle: string; titre: string; detail: string; image: ReactNode; /** Fiche de l'objet montré, s'il est en vente. */ fiche: { slug: string; textMax: number; idee: CleCreation; couleur?: string } | null };

/** Les façons de personnaliser : une seule ouverte à la fois, avec son exemple. */
export function Techniques({ titre, bouton, techniques }: { titre: string; bouton: string; techniques: Technique[] }) {
  const [ouverte, setOuverte] = useState(techniques[0].cle);
  const { fiche, image } = techniques.find((x) => x.cle === ouverte)!;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-y-5.5 lg:grid-cols-2 lg:grid-rows-[auto_1fr_auto] lg:gap-x-10 lg:gap-y-8.5">
      <h2 id="techniques-titre" className={cn(TITRE, "lg:max-w-[9ch] lg:text-[7.22cqw]")}>
        {titre}
      </h2>
      {/* Hauteur fixe : passer du sac à la tasse ne déplace rien. */}
      <div key={ouverte} className="flex h-80 items-center justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[43cqw] lg:self-center">
        {image}
      </div>
      <ul className="lg:row-span-2 lg:row-start-2">
        {techniques.map((x) => {
          const ouvert = x.cle === ouverte;
          return (
            <li key={x.cle}>
              <button
                type="button"
                aria-expanded={ouvert}
                aria-controls={`technique-${x.cle}`}
                aria-disabled={ouvert}
                onClick={() => setOuverte(x.cle)}
                className={cn(
                  "min-h-11 py-[3px] text-left text-[clamp(2rem,10.25cqw,3.875rem)] leading-none font-extrabold tracking-[-0.04em] [word-spacing:0.07em] [font-stretch:88%] lg:py-1 lg:text-[4.3cqw] lg:focus-visible:outline-offset-0",
                  ouvert ? "text-white" : "cursor-pointer text-white/62 hover:text-white",
                )}
              >
                {x.titre}
              </button>
              {/* Les autres textes, invisibles, sont empilés sous celui-ci : la hauteur est celle du plus long, la page ne saute pas. */}
              <div id={`technique-${x.cle}`} hidden={!ouvert} className={cn("mt-1 mb-3.5 max-w-115 text-[1.0625rem] lg:text-[1.1875rem]", ouvert && "grid")}>
                {ouvert &&
                  techniques.map((autre) => (
                    <p key={autre.cle} aria-hidden={autre !== x || undefined} className={cn("col-start-1 row-start-1", autre !== x && "invisible")}>
                      {autre.detail}
                    </p>
                  ))}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="lg:col-start-2 lg:row-start-3 lg:text-center">
        {fiche ? (
          <LienPrenom {...fiche} className={grandBouton("clair")}>
            {bouton}
          </LienPrenom>
        ) : (
          <Link href="/products" className={grandBouton("clair")}>
            {bouton}
          </Link>
        )}
      </div>
    </div>
  );
}
