import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { Harona } from "@/components/creations/harona";
import { Link } from "@/i18n/navigation";
import type { ColorisHarona } from "@/lib/creations/harona";
import { cn } from "@/lib/utils";
import { cqw, Section, TITRE } from "./section";

export type HaronaCadeau = {
  nom: string;
  coloris: ColorisHarona;
  encre: string;
  largeur: number;
  /** Ce que les objets dépassent au-dessus du harona, en pixels de la maquette. */
  depasse: number;
  href: string;
  pour: string;
  liste: string;
  total: string;
  objets: { cle: string; image: ReactNode; style: CSSProperties }[];
};

/**
 * Les haronas à offrir, côte à côte sur ordinateur, à faire défiler sur téléphone. Son nom accessible : `aria-label` ou
 * `aria-labelledby`. `auClic` (page Offrir) : reçoit le clic sur un harona, en plus de son lien.
 */
export function RangeeHaronas({ cadeaux, auClic, ...nom }: { cadeaux: HaronaCadeau[]; auClic?: (e: MouseEvent, rang: number) => void } & ({ "aria-label": string } | { "aria-labelledby": string })) {
  const depasse = Math.max(...cadeaux.map((c) => c.depasse));
  return (
    <div
      role="region"
      {...nom}
      tabIndex={0}
      className="relative -mx-4 overflow-x-auto px-6.5 pt-(--haut-tel) pb-2 [scrollbar-width:none] focus-visible:outline-offset-[-3px] focus-visible:shadow-none sm:-mx-6 lg:mx-0 lg:overflow-visible lg:px-0 lg:pt-(--haut)"
      style={{ "--haut": cqw(depasse + 36), "--haut-tel": `${depasse + 20}px` } as CSSProperties}
    >
      <ul className={cn("flex items-end gap-8.5 lg:gap-4", cadeaux.length > 3 ? "lg:justify-between" : "lg:justify-evenly")}>
        {cadeaux.map((c, rang) => (
          <li key={c.nom} className="w-(--largeur-tel) shrink-0 lg:w-(--largeur) lg:shrink" style={{ "--largeur": cqw(c.largeur), "--largeur-tel": `min(${Math.min(c.largeur, 310)}px, 84cqw)` } as CSSProperties}>
            <Link href={c.href} prefetch={false} onClick={auClic && ((e) => auClic(e, rang))} className="group flex flex-col items-center gap-4.5">
              <Harona coloris={c.coloris} mot={c.nom} encre={c.encre} className="w-full">
                {c.objets.map((o) => (
                  <div key={o.cle} className="absolute z-2" style={o.style}>
                    {o.image}
                  </div>
                ))}
              </Harona>
              <span className="block text-center text-lg leading-[1.35]">
                <b className="block font-bold underline-offset-4 group-hover:underline">{c.pour}</b>
                <span className="block">{c.liste}</span>
                <span className="block">{c.total}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Des idées de haronas à offrir : ni un lot ni un prix de lot, seulement la somme des objets en vente. */
export function Offrir({ titre, texte, lien, cadeaux }: { titre: string; texte: string; lien: string; cadeaux: HaronaCadeau[] }) {
  return (
    <Section id="offrir" fond="bg-rose scroll-mt-4" aria-labelledby="offrir-titre">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between lg:gap-10">
        <h2 id="offrir-titre" className={cn(TITRE, "lg:max-w-[62cqw]")}>
          {titre}
        </h2>
        <div className="max-w-md text-[1.0625rem] lg:max-w-82.5 lg:text-[1.1875rem]">
          <p>{texte}</p>
          <Link href="/gifts" className="mt-1 inline-flex min-h-11 items-center font-[650] underline underline-offset-4">
            {lien}
          </Link>
        </div>
      </div>
      <RangeeHaronas cadeaux={cadeaux} aria-labelledby="offrir-titre" />
    </Section>
  );
}
