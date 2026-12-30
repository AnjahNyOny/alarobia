/**
 * Relief des tissus sombres. Multipliée par la photo, une couleur presque noire écrase plis et coutures : on lui rend un
 * reflet, tiré des parties claires de la photo et ajouté en mode « écran ». Mêmes modes de fusion dans le moteur (canevas)
 * et dans `ObjetTeinte` (CSS), sans filtre, que Safari ne connaît pas sur un canevas. Dosage choisi par le propriétaire le 30/12/2026.
 */
export type Relief = {
  /** Opacité du reflet. */
  force: number;
  /** Gris de la fusion « color-burn » : ce qui est plus sombre que `SEUIL` dans la photo devient noir, donc sans reflet. */
  seuil: string;
  /** Teinte du reflet : la couleur de l'objet, au plus clair ; blanc pour un noir. */
  teinte: string;
};

const FORCE = 0.16;
const SEUIL = 0.78;
/** Luminance à partir de laquelle une couleur garde assez de relief toute seule. */
const CLAIR = 0.12;

const rgb = (canaux: readonly number[]) => `rgb(${canaux.map(Math.round).join(",")})`;

/** `couleur` : « #rrggbb ». Null pour une couleur assez claire. */
export function reliefDe(couleur: string): Relief | null {
  const canaux = [1, 3, 5].map((i) => parseInt(couleur.slice(i, i + 2), 16));
  const [r, v, b] = canaux.map((c) => (c / 255) ** 2.2);
  const force = FORCE * (1 - (0.2126 * r + 0.7152 * v + 0.0722 * b) / CLAIR);
  if (!(force > 0.01)) return null;
  const clair = Math.max(...canaux);
  const gris = 255 * (1 - SEUIL);
  return { force, seuil: rgb([gris, gris, gris]), teinte: rgb(canaux.map((c) => (clair ? (255 * c) / clair : 255))) };
}
