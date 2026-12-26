import type { CSSProperties, ReactNode } from "react";
import { cqw, Section } from "@/components/home/section";
import { Link } from "@/i18n/navigation";

export type Suggestion = { cle: string; href: string; nom: string; prix: string; largeur: number; image: ReactNode };

/** Bande jaune sous le panier : des objets à ajouter, au même nom. Sur téléphone, une rangée qui défile au doigt. */
export function Suggestions({ titre, texte, objets }: { titre: string; texte: string; objets: Suggestion[] }) {
  return (
    <Section fond="bg-jaune" aria-labelledby="suggestions-titre" className="py-12.5 lg:py-20">
      <h2 id="suggestions-titre" className="display text-[clamp(2.25rem,12.3cqw,5rem)] lg:text-[5.83cqw]">
        {titre}
      </h2>
      <p className="mt-3 text-[1.125rem]">{texte}</p>
      <ul className="-mx-4 flex items-end gap-7.5 overflow-x-auto px-4 pt-6.5 pb-2 [scrollbar-width:none] sm:-mx-6 sm:px-6 lg:mx-0 lg:justify-around lg:gap-5 lg:overflow-visible lg:px-0 lg:pt-10">
        {objets.map((o) => (
          <li key={o.cle} className="flex-none">
            <Link href={o.href} className="group flex max-w-52 flex-col items-center gap-3 text-center text-[1.0625rem] leading-[1.3] focus-visible:outline-offset-[-3px] lg:max-w-64">
              <span className="block w-(--tel) lg:w-(--pc)" style={{ "--tel": `${o.largeur * 0.8}px`, "--pc": cqw(o.largeur) } as CSSProperties}>
                {o.image}
              </span>
              <span>
                <b className="block font-bold underline-offset-4 group-hover:underline">{o.nom}</b>
                <span className="whitespace-nowrap">{o.prix}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Section>
  );
}
