import Image from "next/image";
import { Harona } from "@/components/creations/harona";
import type { ColorisHarona } from "@/lib/creations/harona";
import { PRENOM_MAX } from "@/lib/creations/prenom";
import { cn } from "@/lib/utils";

/**
 * `detoure` : l'aperçu est l'objet seul, sur fond transparent (L'établi). Sinon c'est une photo, montrée comme une carte
 * glissée dans le panier.
 */
export type ObjetDuHarona = { cle: string; image: string; detoure: boolean };

/** Places dans le harona, en % de sa largeur (maquette : 520 px) ; le haut est en % de sa hauteur. Une liste par nombre d'objets. */
const PLACES = [
  [{ left: 24, top: -39, width: 52, rotate: -5, z: 2 }],
  [
    { left: 6, top: -38, width: 49, rotate: -7, z: 1 },
    { left: 49, top: -14, width: 42, rotate: 8, z: 2 },
  ],
  [
    { left: 5.8, top: -40, width: 54, rotate: -6, z: 1 },
    { left: 37.7, top: 3.7, width: 29, rotate: -5, z: 3 },
    { left: 57.7, top: -7.5, width: 40, rotate: 10, z: 2 },
  ],
];

/** Le dessin d'une ligne : l'objet seul quand son aperçu est détouré. `format` : celui de la personnalisation. */
export const objetDuHarona = (cle: string, image: string | null, format: number | null | undefined): ObjetDuHarona[] => (image ? [{ cle, image, detoure: format === 2 }] : []);

/** Mot à écrire sur le harona : le prénom du client s'il tient, sinon rien. */
export const motDuHarona = (prenom: string | null | undefined) => (prenom && prenom.length <= PRENOM_MAX ? prenom : undefined);

/** Le harona du client avec ce qu'il a commandé dedans, trois objets au plus. Décoratif : la liste est à côté. Demande `<HaronaFormes />` dans la page. */
export function HaronaRempli({ objets, mot, coloris = "lilas", encre, sizes, loading = "eager", className }: { objets: ObjetDuHarona[]; mot?: string; coloris?: ColorisHarona; encre?: string; sizes: string; loading?: "eager" | "lazy"; className?: string }) {
  const montres = objets.slice(0, PLACES.length);
  const places = PLACES[montres.length - 1] ?? [];
  return (
    <div aria-hidden className={className}>
      <Harona coloris={coloris} mot={mot} encre={encre}>
        {montres.map((o, i) => {
          const { left, top, width, rotate, z } = places[i];
          return (
            <div key={o.cle} className="absolute" style={{ left: `${left}%`, top: `${top}%`, width: `${width}%`, rotate: `${rotate}deg`, zIndex: z }}>
              <div className={cn("relative aspect-square", !o.detoure && "overflow-hidden rounded-[12%] border-4 border-white bg-stone")}>
                <Image src={o.image} alt="" fill sizes={sizes} loading={loading} className={o.detoure ? "object-contain object-bottom" : "object-cover"} />
              </div>
            </div>
          );
        })}
      </Harona>
    </div>
  );
}
