import type { CSSProperties } from "react";
import { Section, TITRE } from "@/components/home/section";
import { Link } from "@/i18n/navigation";
import type { CleObjet } from "@/lib/creations/objets";
import { cn } from "@/lib/utils";
import { largeurObjet, PetitObjet, type Photo } from "./objet";

export type Precedent = { id: string; jour: string; nom: string; slug: string; objet: CleObjet | null; photo: Photo | null };

/** Les objets des mercredis passés, posés sur la même ligne ; à faire défiler sur téléphone. */
export function Precedents({ titre, precedents }: { titre: string; precedents: Precedent[] }) {
  return (
    <Section fond="bg-white" aria-labelledby="avant-titre">
      <h2 id="avant-titre" className={cn(TITRE, "text-[clamp(2.25rem,12.3cqw,5rem)] lg:text-[6.1cqw]")}>
        {titre}
      </h2>
      <div
        role="region"
        aria-labelledby="avant-titre"
        tabIndex={0}
        className="relative -mx-4 mt-5 overflow-x-auto px-4 py-2.5 [scrollbar-width:none] focus-visible:outline-offset-[-3px] focus-visible:shadow-none sm:-mx-6 sm:px-6 lg:mx-0 lg:mt-10 lg:overflow-visible lg:px-0"
      >
        {/* Deux rangées communes : les objets posés sur la même ligne, même sous un nom qui en prend deux. */}
        <ul className={cn("grid grid-flow-col grid-rows-[auto_auto] justify-start gap-x-8.5 gap-y-3.5", precedents.length > 2 ? "lg:auto-cols-fr lg:justify-stretch" : "lg:gap-x-25")}>
          {precedents.map((p) => (
            <li key={p.id} className="row-span-2 grid w-(--tel) min-w-36 grid-rows-subgrid justify-self-center lg:w-[max(var(--pc),13rem)] lg:max-w-full lg:min-w-0" style={{ "--tel": `${largeurObjet(p.objet) * 0.75}px`, "--pc": `${largeurObjet(p.objet)}px` } as CSSProperties}>
              <Link href={`/products/${p.slug}`} prefetch={false} className="group row-span-2 grid grid-rows-subgrid justify-items-center text-center text-[1.0625rem] leading-[1.35]">
                <span className="block w-full max-w-(--tel) self-end lg:max-w-(--pc)">
                  <PetitObjet objet={p.objet} photo={p.photo} />
                </span>
                <span className="block">
                  <b className="block font-bold">{p.jour}</b>
                  <span className="block underline-offset-4 group-hover:underline">{p.nom}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}
