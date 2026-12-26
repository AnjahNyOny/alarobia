"use client";

import { useTranslations } from "next-intl";

const ROND = "grid size-11 place-items-center rounded-full border-2 border-foreground bg-white aria-disabled:cursor-default aria-disabled:opacity-35 not-aria-disabled:hover:bg-primary not-aria-disabled:hover:text-primary-foreground";

/** Moins et plus d'une ligne du panier. À la limite, le bouton reste focalisable : le focus ne retombe pas sur la page. */
export function Quantite({ valeur, max, nom, changer }: { valeur: number; max: number; nom: string; changer: (quantite: number) => void }) {
  const t = useTranslations("common");
  const tc = useTranslations("cart");
  const bouton = (pas: 1 | -1, bloque: boolean) => (
    <button type="button" className={ROND} aria-label={t(pas > 0 ? "increase" : "decrease")} aria-disabled={bloque || undefined} onClick={() => !bloque && changer(valeur + pas)}>
      <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 stroke-current stroke-2">
        <path d={pas > 0 ? "M7 1.5v11M1.5 7h11" : "M1.5 7h11"} />
      </svg>
    </button>
  );
  return (
    <div role="group" aria-label={tc("quantityFor", { name: nom })} className="flex shrink-0 items-center gap-1">
      {bouton(-1, valeur <= 1)}
      <b aria-live="polite" className="min-w-8.5 text-center text-[1.1875rem] font-bold tabular-nums">
        {valeur}
      </b>
      {bouton(1, valeur >= max)}
    </div>
  );
}
