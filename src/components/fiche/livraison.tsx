"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

type Zone = { id: string; nom: string; arrivee: string; livraison: string };

/** Le jour où le colis arrive et ce que coûte la livraison, pour la zone choisie. Les textes viennent du serveur, prêts à lire. */
export function Livraison({ zones, ou }: { zones: Zone[]; ou: string }) {
  const [id, setId] = useState(zones[0].id);
  const zone = zones.find((z) => z.id === id) ?? zones[0];
  return (
    <div className="text-lg leading-[1.4]">
      <p aria-live="polite">
        <b className="block text-[1.3125rem] font-[750] tracking-[-0.02em]">{zone.arrivee}</b>
        {zone.livraison}
      </p>
      <label className="mt-2.5 flex items-center gap-3 text-base font-[650]">
        {ou}
        <span className="relative min-w-0 flex-1 sm:max-w-80">
          <select
            value={zone.id}
            onChange={(e) => setId(e.target.value)}
            className="h-12 w-full cursor-pointer appearance-none rounded-full border-2 border-foreground bg-white pr-12 pl-5 text-[1.0625rem] font-semibold text-ellipsis"
          >
            {zones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.nom}
              </option>
            ))}
          </select>
          <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-4 size-5.5 -translate-y-1/2" strokeWidth={2.4} />
        </span>
      </label>
    </div>
  );
}
