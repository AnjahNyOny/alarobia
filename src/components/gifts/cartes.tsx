import { Creation } from "@/components/creations/creation";
import type { HaronaCadeau } from "@/components/home/offrir";
import { tailles } from "@/components/home/section";
import { CADRE_HARONA } from "@/lib/creations/harona";
import { enListe, type Modele } from "@/lib/home";
import type { cadeauxEnVente } from "./cadeaux";

const HAUTEUR_HARONA = CADRE_HARONA.hauteur / CADRE_HARONA.largeur;
/** Place d'un objet dans un harona de `largeur` pixels, en % pour suivre toutes les tailles d'écran. */
export const place = (o: { x: number; y: number; largeur: number; rotation: number }, largeur: number) => ({
  left: `${((o.x / largeur) * 100).toFixed(2)}%`,
  top: `${((o.y / (largeur * HAUTEUR_HARONA)) * 100).toFixed(2)}%`,
  width: `${((o.largeur / largeur) * 100).toFixed(2)}%`,
  rotate: `${o.rotation}deg`,
});

type Cadeau = ReturnType<typeof cadeauxEnVente>[number];

/** Ce que les objets d'un harona dépassent au-dessus de lui, en pixels de la maquette. */
export const depassement = (cadeau: Cadeau) => Math.max(0, ...cadeau.objets.map((o) => -o.y));

/** Les haronas à offrir, prêts pour `RangeeHaronas` (accueil et page Offrir). `t` : traducteur de l'espace « home ». */
export function cartesCadeaux<C extends Cadeau>(
  cadeaux: readonly C[],
  { t, prix, href, premierVisible = false, largeurTel }: { t: (cle: string, valeurs?: Record<string, string>) => string; prix: (cents: number) => string; href: (cadeau: C) => string; premierVisible?: boolean; /** Largeur d'image imposée sur téléphone (image déjà montrée ailleurs dans la page). */ largeurTel?: (o: Modele) => number | undefined },
): HaronaCadeau[] {
  return cadeaux.map((c, rang) => ({
    nom: c.nom,
    coloris: c.coloris,
    encre: c.encre,
    largeur: c.largeur,
    depasse: depassement(c),
    href: href(c),
    pour: t("offrir.pour", { nom: c.nom }),
    liste: enListe(c.objets.map((o) => t(`objets.${o.objet}.un`)), t("et")),
    total: t("offrir.total", { prix: prix(c.totalCents) }),
    objets: c.objets.map((o) => ({
      cle: o.objet,
      style: place(o, c.largeur),
      // Image muette : la liste écrite dessous dit ce qu'il y a dans le harona.
      image: (
        <Creation
          objet={o.objet}
          creation={o.creation}
          couleur={o.couleur}
          imprime={o.imprime}
          nom={c.nom}
          alt=""
          priority={premierVisible && rang === 0}
          sizes={tailles(o.largeur, `${largeurTel?.(o) ?? Math.round((o.largeur * Math.min(c.largeur, 310)) / c.largeur)}px`)}
        />
      ),
    })),
  }));
}
