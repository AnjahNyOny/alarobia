import { CARACTERES, CHASSES } from "./chasses";

/**
 * Un mot qui remplit sa boîte : la lettre se resserre d'abord (axe de largeur d'Archivo), puis change de corps.
 * Calcul pur, sans mesure dans le navigateur : la taille est juste dès le HTML du serveur et rien ne se décale.
 * Le mot s'écrit en Archivo 800, `letter-spacing: ${APPROCHE}em`, interligne 1.
 */
export const LARGEURS = [100, 88, 80, 74, 68] as const;
export type LargeurPolice = (typeof LARGEURS)[number];

export const APPROCHE = -0.035;

/** Les capitales d'Archivo font 0,69 du corps : un mot peut dépasser un peu la hauteur de sa boîte sans la remplir. */
const CORPS_PAR_HAUTEUR = 1.18;
/** On ne resserre la lettre d'un cran que si le corps y gagne plus de 12 %. */
const GAIN = 1.12;
/** Caractère absent de la police (émoji, autre alphabet) : dessiné par le système, au plus large. */
const CHASSE_INCONNUE = 1.3;

/** Largeur d'un mot, en corps (em), approche comprise. */
export function chasse(mot: string, largeur: LargeurPolice): number {
  const lettres = [...mot.normalize("NFD").replace(/\p{M}/gu, "")];
  return lettres.reduce((total, lettre) => {
    const millieme = CHASSES[largeur][CARACTERES.indexOf(lettre)];
    return total + (millieme === undefined ? CHASSE_INCONNUE : millieme / 1000) + APPROCHE;
  }, 0);
}

/** Largeur de police et corps qui remplissent une boîte. Le corps est dans l'unité de la boîte (px, %, cqw…). */
export function remplir(mot: string, largeurBoite: number, hauteurBoite: number): { largeur: LargeurPolice; corps: number } {
  const corpsMax = hauteurBoite * CORPS_PAR_HAUTEUR;
  let choix: { largeur: LargeurPolice; corps: number } = { largeur: LARGEURS[0], corps: 0 };
  for (const largeur of LARGEURS) {
    const em = chasse(mot, largeur);
    const corps = em > 0 ? Math.min(corpsMax, largeurBoite / em) : corpsMax;
    if (corps > choix.corps * GAIN) choix = { largeur, corps };
  }
  // Arrondi vers le bas : le mot ne dépasse jamais sa boîte.
  return { largeur: choix.largeur, corps: Math.floor(choix.corps * 100 + 1e-6) / 100 };
}
