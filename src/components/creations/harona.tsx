import type { CSSProperties, ReactNode } from "react";
import { CADRE_HARONA, COLORIS_HARONA, type ColorisHarona, type PartieHarona } from "@/lib/creations/harona";
import { APPROCHE, remplir } from "@/lib/creations/mot";
import { cn } from "@/lib/utils";

const variable = (partie: PartieHarona) => `--harona-${partie}`;

/** Place du mot sur la face du panier, en % du panier. */
const FACE = { left: 25, top: 58.5, width: 50, height: 21 };
const RATIO_FACE = (FACE.height * CADRE_HARONA.hauteur) / (FACE.width * CADRE_HARONA.largeur);

type HaronaProps = {
  /** Préfixe donné à `<HaronaFormes id>`. */
  formes?: string;
  coloris?: ColorisHarona;
  /** Mot écrit sur la face ; il se resserre et change de corps pour la remplir. */
  mot?: string;
  /** Couleur du mot. */
  encre?: string;
  /** Donne la largeur du panier ; la hauteur suit. */
  className?: string;
  /** Objets glissés entre l'anse et le panier : en `absolute`, placés en % du panier, `z-index` de 6 au plus. */
  children?: ReactNode;
};

/** Le panier tressé de la marque, à plat, avec ce qu'on met dedans. Demande `<HaronaFormes />` dans la page. */
export function Harona({ formes = "harona", coloris = "lilas", mot, encre = "#111111", className, children }: HaronaProps) {
  const couleurs = Object.fromEntries(Object.entries(COLORIS_HARONA[coloris]).map(([partie, couleur]) => [variable(partie as PartieHarona), couleur]));
  const couche = "pointer-events-none absolute inset-0 h-full w-full";
  // 100 : la largeur de la face, donc un corps en cqw (elle est son propre conteneur).
  const { largeur, corps } = remplir(mot ?? "", 100, 100 * RATIO_FACE);
  return (
    <div className={cn("relative isolate", className)} style={{ ...couleurs, aspectRatio: `${CADRE_HARONA.largeur} / ${CADRE_HARONA.hauteur}` } as CSSProperties}>
      <svg aria-hidden="true" className={couche}>
        <use href={`#${formes}-dedans`} />
        <use href={`#${formes}-anse`} />
      </svg>
      {children}
      <svg aria-hidden="true" className={cn(couche, "z-7")}>
        <use href={`#${formes}-devant`} />
      </svg>
      {mot && (
        <span
          className="absolute z-8 flex items-center justify-center"
          style={{ left: `${FACE.left}%`, top: `${FACE.top}%`, width: `${FACE.width}%`, height: `${FACE.height}%`, containerType: "inline-size" }}
        >
          <span className="block whitespace-pre leading-none font-extrabold" style={{ color: encre, fontSize: `${corps}cqw`, fontStretch: `${largeur}%`, letterSpacing: `${APPROCHE}em` }}>
            {mot}
          </span>
        </span>
      )}
    </div>
  );
}
