import { CADRE_HARONA, type PartieHarona } from "@/lib/creations/harona";
import { PANIER, REFLET } from "@/lib/creations/panier";

// À part de `harona.tsx`, que des composants client importent : les tracés restent sur le serveur (poids de l'accueil).
const VUE = `${CADRE_HARONA.x} ${CADRE_HARONA.y} ${CADRE_HARONA.largeur} ${CADRE_HARONA.hauteur}`;
const couleur = (partie: PartieHarona) => `var(--harona-${partie})`;

/**
 * Les tracés du harona, à poser une seule fois par page, avant le premier `<Harona>`. Chaque panier les reprend par
 * `<use>` avec ses propres couleurs. Ne pas le mettre dans un élément en `display: none` si des paniers visibles s'en servent.
 * `id` : préfixe des identifiants. Un morceau qui s'ajoute à n'importe quelle page (le menu) prend le sien.
 */
export function HaronaFormes({ id = "harona" }: { id?: string }) {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      {/* La silhouette n'est écrite qu'une fois : découpe, fond et contour la reprennent. */}
      <clipPath id={`${id}-coupe`}>
        <path id={`${id}-corps`} d={PANIER.corps} />
      </clipPath>
      <symbol id={`${id}-anse`} viewBox={VUE}>
        <path d={PANIER.anse} fill="none" strokeWidth="11" style={{ stroke: couleur("anse") }} />
      </symbol>
      {/* L'intérieur, vu par l'ouverture : les objets y descendent. */}
      <symbol id={`${id}-dedans`} viewBox={VUE}>
        <path d={PANIER.dedans} style={{ fill: `color-mix(in srgb, ${couleur("lisiere")} 70%, #000)` }} />
      </symbol>
      <symbol id={`${id}-devant`} viewBox={VUE}>
        <use href={`#${id}-corps`} style={{ fill: couleur("lisiere") }} />
        <g clipPath={`url(#${id}-coupe)`}>
          <path d={PANIER.face} style={{ fill: couleur("corps") }} />
          <g id={`${id}-moitie`}>
            <path d={PANIER.losanges} style={{ fill: couleur("corps") }} />
            <path d={PANIER.losangesVifs} style={{ fill: couleur("losanges") }} />
            <path d={PANIER.fibres} fill="none" strokeWidth=".8" strokeOpacity=".22" style={{ stroke: couleur("lisiere") }} />
          </g>
          <use href={`#${id}-moitie`} transform={REFLET} />
          <use href={`#${id}-corps`} fill="none" strokeWidth="4" style={{ stroke: couleur("lisiere") }} />
        </g>
      </symbol>
    </svg>
  );
}
