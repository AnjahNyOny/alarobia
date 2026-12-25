import { AisleStrip } from "@/components/store/aisle-strip";
import { Link } from "@/i18n/navigation";
import { pilule } from "./pilule";

export type Rayon = { cle: string; nom: string; href: string; actif?: boolean };

/** Les rayons du marché, en puces : une rangée qui défile sur petit écran, celui où l'on se trouve en noir. */
export function Rayons({ label, rayons, className }: { label: string; rayons: Rayon[]; className?: string }) {
  return (
    <AisleStrip label={label} className={className}>
      <ul className="flex w-max gap-2 lg:w-auto lg:flex-wrap">
        {rayons.map((r) => (
          <li key={r.cle}>
            <Link href={r.href} aria-current={r.actif ? "page" : undefined} className={pilule(r.actif)}>
              {r.nom}
            </Link>
          </li>
        ))}
      </ul>
    </AisleStrip>
  );
}
