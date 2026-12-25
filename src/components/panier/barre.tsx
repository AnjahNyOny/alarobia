import type { ReactNode } from "react";

/** Sur téléphone, barre collée au bas de l'écran : le montant, une précision, le bouton. Se pose à la fin du bloc qu'elle accompagne. */
export function Barre({ montant, precision, children }: { montant: ReactNode; precision: ReactNode; children?: ReactNode }) {
  return (
    <div className="sticky bottom-0 z-20 border-t-2 border-foreground bg-white lg:hidden">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3.5 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:px-6">
        <p className="min-w-0 text-[0.9375rem] leading-[1.2]">
          <b className="block text-[1.5625rem] font-extrabold tracking-[-0.035em] whitespace-nowrap tabular-nums max-[359px]:text-xl">{montant}</b>
          {precision}
        </p>
        {children}
      </div>
    </div>
  );
}

/** Le bouton de la barre : il laisse la place au montant sur un petit écran. */
export const BOUTON_BARRE = "min-w-42 max-w-[55%] shrink-0 max-[389px]:min-w-0 max-lg:w-auto";
