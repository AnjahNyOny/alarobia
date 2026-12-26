import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Bloc de couleur sur toute la largeur de l'écran, contenu sur 1440 px au plus. Le cadre intérieur est un conteneur :
 * les tailles en `cqw` suivent sa largeur, 1cqw = 14,4 px sur la maquette de 1440 px, et s'arrêtent de grandir avec lui.
 */
export function Section({ fond, className, children, ...props }: { fond: string; className?: string; children: ReactNode; id?: string; "aria-labelledby"?: string }) {
  return (
    <section className={cn("relative overflow-hidden", fond)} {...props}>
      <div className="@container mx-auto w-full max-w-[1440px]">
        <div className={cn("relative px-4 py-14 sm:px-6 lg:px-10 lg:py-21", className)}>{children}</div>
      </div>
    </section>
  );
}

/** Titre de section : 54 px sur un téléphone de 390 px, 118 px sur la maquette d'ordinateur. */
export const TITRE = "display text-[clamp(2.5rem,13.85cqw,5.5rem)] lg:text-[8.2cqw]";

/** Grand bouton : le libellé passe à la ligne s'il est long (malgache, petit écran). */
export const grandBouton = (variant?: "clair" | "jaune", className?: string) => buttonVariants({ size: "2xl", variant, className: cn("h-auto min-h-13.5 py-2 text-center whitespace-normal max-lg:w-full", className) });

/** Valeur `sizes` d'une image : largeur sur la maquette d'ordinateur, puis sur téléphone. */
export const tailles = (ordinateur: number, telephone: string) => `(min-width: 1440px) ${Math.round(ordinateur)}px, (min-width: 1024px) ${(ordinateur / 14.4).toFixed(1)}vw, ${telephone}`;

/** Pixels de la maquette d'ordinateur, en unité du cadre. */
export const cqw = (pixels: number) => `${(pixels / 14.4).toFixed(2)}cqw`;
