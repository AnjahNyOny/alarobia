import type { ReactNode } from "react";
import { Harona } from "@/components/creations/harona";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { grandBouton, Section, TITRE } from "./section";

export function Mercredi({ titre, texte, bouton, gourde }: { titre: string; texte: string; bouton: string; gourde: ReactNode }) {
  return (
    <Section fond="bg-jaune" aria-labelledby="mercredi-titre" className="pb-0 lg:min-h-[41.7cqw] lg:pb-16">
      <h2 id="mercredi-titre" className={cn(TITRE, "text-[clamp(2.75rem,16.4cqw,6.5rem)] lg:max-w-[42cqw] lg:text-[calc(11.5cqw-1rem)]")}>
        {titre}
      </h2>
      <div className="mt-4 flex flex-col gap-5 lg:absolute lg:bottom-16 lg:right-[36.5cqw] lg:mt-0 lg:w-[17cqw] lg:min-w-48 lg:gap-4.5">
        <p className="max-w-md text-[1.0625rem] lg:text-lg">{texte}</p>
        <Link href="/products?sort=newest" className={grandBouton(undefined, "w-full px-5")}>
          {bouton}
        </Link>
      </div>
      <div className={cn("mx-auto -mb-5 w-[74.4cqw] max-w-90 lg:absolute lg:top-[12.2cqw] lg:right-[4.9cqw] lg:m-0 lg:w-[29.9cqw] lg:max-w-none", gourde ? "mt-[min(30.8cqw,9.3rem)]" : "mt-10")}>
        <Harona coloris="rouge" mot="alarobia" encre="#ffffff">
          {gourde && (
            <div className="absolute z-2 rotate-7" style={{ left: "36.7%", top: "-30.7%", width: "21.4%" }}>
              {gourde}
            </div>
          )}
        </Harona>
      </div>
    </Section>
  );
}
