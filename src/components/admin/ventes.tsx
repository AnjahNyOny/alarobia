"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/** Un jour, déjà écrit dans la langue de l'interface. `cents` ne sert qu'à la hauteur de la barre. */
export type JourVendu = { cle: string; cents: number; texte: string; commandes: string };

/**
 * Ventes jour par jour : une barre par jour, lue au survol, au doigt ou au clavier. Le curseur, invisible, est un vrai
 * `<input type="range">` : flèches, Début, Fin, et la valeur du jour pour un lecteur d'écran.
 */
export function Histogramme({ jours, nom, meilleur, debut, fin }: { jours: JourVendu[]; nom: string; meilleur: string; debut: string; fin: string }) {
  const [choisi, setChoisi] = useState<number | null>(null);
  const [recus, setRecus] = useState(jours);
  // Une autre période : le rang choisi ne désigne plus le même jour.
  if (recus !== jours) {
    setRecus(jours);
    setChoisi(null);
  }
  const max = Math.max(...jours.map((j) => j.cents), 1);
  const jour = choisi === null ? undefined : jours[choisi];
  const dernier = jours.length - 1;

  const viser = (ev: React.PointerEvent<HTMLDivElement>) => {
    const { left, width } = ev.currentTarget.getBoundingClientRect();
    setChoisi(Math.min(dernier, Math.max(0, Math.floor(((ev.clientX - left) / width) * jours.length))));
  };

  return (
    <div className="mt-5 text-[0.9375rem] text-muted-foreground md:mt-6.5">
      <div aria-hidden className="flex min-h-7 justify-between gap-4 border-b border-border pb-1">
        <span className={cn(jour && "max-sm:hidden")}>{meilleur}</span>
        {jour && (
          <span className="text-foreground tabular-nums">
            {jour.texte}, {jour.commandes}
          </span>
        )}
      </div>
      <div
        onPointerDown={viser}
        onPointerMove={viser}
        onPointerLeave={(ev) => ev.pointerType === "mouse" && setChoisi(null)}
        className="relative touch-pan-y rounded-t-md has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-ring"
      >
        <input
          type="range"
          min={0}
          max={dernier}
          value={choisi ?? dernier}
          aria-label={nom}
          aria-valuetext={`${jours[choisi ?? dernier].texte}, ${jours[choisi ?? dernier].commandes}`}
          onChange={(ev) => setChoisi(Number(ev.target.value))}
          onFocus={() => setChoisi((c) => c ?? dernier)}
          onBlur={() => setChoisi(null)}
          className="pointer-events-none absolute inset-0 h-full w-full opacity-0"
        />
        <div aria-hidden className={cn("flex h-37.5 items-end border-b-2 border-foreground md:h-47.5", jours.length > 31 ? "gap-px sm:gap-0.5" : "gap-0.5")}>
          {jours.map((j, i) => (
            <span key={j.cle} className="flex h-full min-w-0 flex-1 items-end justify-center">
              {j.cents > 0 && <span className={cn("w-full max-w-6 rounded-t-sm", i === choisi ? "bg-orange" : "bg-foreground")} style={{ height: `max(3px, ${(100 * j.cents) / max}%)` }} />}
            </span>
          ))}
        </div>
      </div>
      <div aria-hidden className="flex justify-between pt-1.5">
        <span>{debut}</span>
        <span>{fin}</span>
      </div>
    </div>
  );
}
