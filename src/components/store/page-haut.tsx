import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const FONDS = { orange: "bg-orange", lilas: "bg-lilas", rose: "bg-rose", jaune: "bg-jaune", bleu: "bg-bleu text-white" };

/**
 * Haut de page en couleur : la section remonte sous l'en-tête, qui prend ses couleurs (globals.css, `data-entete`).
 * Titre à gauche ; à droite sur ordinateur, dessous sur téléphone, un texte ou des liens (`children`).
 * `taille` : classes du titre, en `cqw` (1cqw = 14,4 px sur la maquette de 1440 px).
 */
export function PageHaut({ fond, titre, taille, children }: { fond: keyof typeof FONDS; titre: ReactNode; taille?: string; children?: ReactNode }) {
  return (
    <section data-entete={fond} className={cn("relative -mt-16 overflow-hidden lg:-mt-21", FONDS[fond])}>
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 px-4 pt-21 pb-7.5 sm:px-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-end lg:gap-10 lg:px-10 lg:pt-30 lg:pb-14">
          <h1 className={cn("display text-[clamp(2.75rem,15.4cqw,6rem)] break-words lg:text-[9.7cqw]", taille)}>{titre}</h1>
          {children && <div className="text-[1.0625rem] lg:pb-2.5 lg:text-[1.1875rem]">{children}</div>}
        </div>
      </div>
    </section>
  );
}
