import type { ReactNode } from "react";
import { Section } from "@/components/home/section";

/** Section des pages d'information : titre à gauche, contenu à droite sur ordinateur ; l'un sous l'autre sur téléphone. */
export function DeuxColonnes({ id, fond, titre, children }: { id: string; fond: string; titre: string; children: ReactNode }) {
  return (
    <Section id={id} fond={`${fond} scroll-mt-16 lg:scroll-mt-0`} aria-labelledby={`${id}-titre`} className="grid grid-cols-[minmax(0,1fr)] gap-5.5 py-12 lg:grid-cols-2 lg:gap-20">
      <h2 id={`${id}-titre`} className="display text-[clamp(2.5rem,12.3cqw,5rem)] break-words lg:text-[6.1cqw]">
        {titre}
      </h2>
      <div className="min-w-0">{children}</div>
    </Section>
  );
}
