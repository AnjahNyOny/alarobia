import type { ShippingZone } from "@prisma/client";
import { formatPrice } from "@/lib/format";
import { zoneName } from "@/lib/shipping";

export type Zone = { id: string; nom: string; delai: string; prix: string };

/** Zones de livraison prêtes à afficher, dans la langue du visiteur. `td` : traducteur de l'espace « delivery ». */
export function zonesAffichees(zones: ShippingZone[], { locale, currency, td }: { locale: string; currency: string; td: (cle: "delaySingle" | "delayRange" | "free", valeurs?: Record<string, number>) => string }): Zone[] {
  return zones.map((z) => ({
    id: z.id,
    nom: zoneName(z, locale),
    delai: z.minDays === z.maxDays ? td("delaySingle", { days: z.maxDays }) : td("delayRange", { min: z.minDays, max: z.maxDays }),
    prix: z.priceCents === 0 ? td("free") : formatPrice(z.priceCents, currency, locale),
  }));
}

/** Liste des zones de livraison (accueil, aide). */
export function Zones({ zones }: { zones: Zone[] }) {
  return (
    <dl>
      {zones.map((z) => (
        <div key={z.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-1 py-3">
          <dt className="text-[1.375rem] font-bold tracking-[-0.02em] lg:text-[1.5625rem]">{z.nom}</dt>
          <dd className="text-[1.375rem] font-bold tracking-[-0.02em] whitespace-nowrap tabular-nums lg:text-[1.5625rem]">{z.prix}</dd>
          <dd className="col-span-full lg:text-[1.1875rem]">{z.delai}</dd>
        </div>
      ))}
    </dl>
  );
}
