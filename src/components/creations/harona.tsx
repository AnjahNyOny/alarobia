import type { CSSProperties, ReactNode } from "react";
import { CADRE_HARONA, COLORIS_HARONA, TRACES_HARONA, type ColorisHarona, type PartieHarona } from "@/lib/creations/harona";
import { APPROCHE, remplir } from "@/lib/creations/mot";
import { cn } from "@/lib/utils";

const VUE = `${CADRE_HARONA.x} ${CADRE_HARONA.y} ${CADRE_HARONA.largeur} ${CADRE_HARONA.hauteur}`;
const PARTIES: PartieHarona[] = ["lisiere", "corps", "losanges"];
const variable = (partie: PartieHarona) => `--harona-${partie}`;
/** Bord arrière du panier, dans le repère de `TRACES_HARONA` : ses pointes ferment les creux du bord avant. */
const DEDANS = "M37.5 122V98L47.4 89 60.3 99 75.2 92 91.9 101 109.6 94 128 102 146.4 94 164.1 101 180.8 92 195.7 99 208.6 89 218.6 98V122Z";
/** Les losanges que l'anse cachait quand elle passait devant le panier. */
const REPRISES: Partial<Record<PartieHarona, string>> = {
  corps: "M70.5 104.8L72.9 107.8L70.5 110.6ZM93.5 95.5L92 93.8L78.2 108L91.9 122.2L93.5 120.6ZM185.5 104.8L183.1 107.8L185.5 110.6ZM162.5 95.5L164 93.8L177.8 108L164.1 122.2L162.5 120.6Z",
  losanges: "M70.5 115.4L74.2 111.6L87.5 126L79.2 134.6L70.5 124ZM185.5 115.4L181.8 111.6L168.5 126L176.8 134.6L185.5 124Z",
};

/**
 * Les tracés du harona, à poser une seule fois par page, avant le premier `<Harona>`. Chaque panier les reprend par
 * `<use>` avec ses propres couleurs. Ne pas le mettre dans un élément en `display: none` si des paniers visibles s'en servent.
 * `id` : préfixe des identifiants. Un morceau qui s'ajoute à n'importe quelle page (le menu) prend le sien.
 */
export function HaronaFormes({ id = "harona" }: { id?: string }) {
  const trace = (partie: PartieHarona) => <path key={partie} d={TRACES_HARONA[partie]} fillRule="evenodd" style={{ fill: `var(${variable(partie)})` }} />;
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <symbol id={`${id}-anse`} viewBox={VUE}>
        {trace("anse")}
      </symbol>
      {/* L'arrière du panier, vu par l'ouverture : l'anse y descend et les objets sont dedans, pas posés sur le vide. */}
      <symbol id={`${id}-dedans`} viewBox={VUE}>
        <path d={DEDANS} style={{ fill: `var(${variable("lisiere")})` }} />
      </symbol>
      <symbol id={`${id}-devant`} viewBox={VUE}>
        {PARTIES.map(trace)}
        {PARTIES.map((partie) => REPRISES[partie] && <path key={`${partie}-reprise`} d={REPRISES[partie]} style={{ fill: `var(${variable(partie)})` }} />)}
      </symbol>
    </svg>
  );
}

/** Place du mot sur la face du panier, en % du panier. */
const FACE = { left: 24, top: 62, width: 52, height: 21 };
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
        <use href={`#${formes}-anse`} />
        <use href={`#${formes}-dedans`} />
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
