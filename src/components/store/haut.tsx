import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const FONDS = { lilas: "bg-lilas", rose: "bg-rose", jaune: "bg-jaune", orange: "bg-orange" };

/**
 * Haut de page en couleur. Il passe sous l'en-tête, transparent sur ces pages (`data-entete`, globals.css). Le cadre
 * intérieur est un conteneur de 1440 px au plus : 1cqw = 14,4 px sur la maquette d'ordinateur, comme `Section`.
 */
export function Haut({ fond, className, children }: { fond: keyof typeof FONDS; className?: string; children: ReactNode }) {
  return (
    <section data-entete={fond} className={cn("relative -mt-16 overflow-hidden lg:-mt-21", FONDS[fond])}>
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className={cn("relative px-4 pt-21 pb-7.5 sm:px-6 lg:px-10 lg:pt-30 lg:pb-14", className)}>{children}</div>
      </div>
    </section>
  );
}
