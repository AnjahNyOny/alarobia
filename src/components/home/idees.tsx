import type { CSSProperties, ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { CleCreation } from "@/lib/creations/creations";
import { cn } from "@/lib/utils";
import { LienPrenom } from "./lien-prenom";
import { cqw, grandBouton, Section, TITRE } from "./section";

export type Idee = { cle: string; titre: string; nom: string; prix: string; slug: string; textMax: number; creation: CleCreation; couleur?: string; x: number; y: number; largeur: number; image: ReactNode };

/**
 * Des créations à reprendre. Sur téléphone, une rangée qui défile au doigt. Sur grand écran, le désordre de la maquette
 * quand toutes les idées sont là (`eparpillees`) et que l'écran est assez large ; sinon, des rangées de quatre.
 */
export function Idees({ titre, bouton, idees, eparpillees }: { titre: string; bouton: string; idees: Idee[]; eparpillees: boolean }) {
  return (
    <Section fond="bg-white" aria-labelledby="idees-titre" className={cn(eparpillees && "xl:min-h-[94.5cqw]")}>
      <h2 id="idees-titre" className={cn(TITRE, "lg:max-w-[55cqw]")}>
        {titre}
      </h2>
      <div
        role="region"
        aria-labelledby="idees-titre"
        tabIndex={0}
        className={cn(
          "-mx-4 overflow-x-auto px-4 pt-7.5 pb-2 [scrollbar-width:none] focus-visible:outline-offset-[-3px] focus-visible:shadow-none sm:-mx-6 sm:px-6 lg:mx-0 lg:overflow-visible lg:px-0 lg:pt-14",
          eparpillees && "xl:static",
          !eparpillees && "relative",
        )}
      >
        <ul className={cn("flex items-end gap-5 lg:grid lg:grid-cols-4 lg:gap-x-8 lg:gap-y-14", eparpillees && "xl:block")}>
          {idees.map((i) => (
            <li
              key={i.cle}
              className={cn("w-59 shrink-0 lg:w-auto", eparpillees && "xl:absolute xl:top-(--y) xl:left-(--x) xl:w-(--largeur)")}
              style={{ "--x": cqw(i.x), "--y": cqw(i.y), "--largeur": cqw(i.largeur), "--part": Math.min(1, i.largeur / 320) } as CSSProperties}
            >
              <LienPrenom slug={i.slug} textMax={i.textMax} idee={i.creation} couleur={i.couleur} className="group block">
                <span className={cn("block w-[calc(var(--part)*100%)]", eparpillees && "xl:w-full")}>{i.image}</span>
                <span className="mt-3.5 block text-[1.0625rem] leading-[1.3]">
                  <b className="block font-bold underline-offset-4 group-hover:underline">{i.titre}</b>
                  {i.nom}, <span className="whitespace-nowrap">{i.prix}</span>
                </span>
              </LienPrenom>
            </li>
          ))}
        </ul>
      </div>
      <div className={cn("mt-7 lg:mt-14", eparpillees && "xl:absolute xl:top-[83cqw] xl:left-[56.25cqw] xl:mt-0")}>
        <Link href="/products" className={grandBouton()}>
          {bouton}
        </Link>
      </div>
    </Section>
  );
}
