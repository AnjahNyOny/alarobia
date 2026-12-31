/**
 * Couleurs nommées d'origine (clés enregistrées dans les commandes historiques).
 * La palette complète accepte aussi n'importe quelle couleur hexadécimale « #rrggbb ».
 * Fichier à part de `customization.ts` : la fiche d'un produit simple montre des pastilles sans télécharger la personnalisation.
 */
export const COLORS = {
  blanc: "#f7f5f0",
  vanille: "#eadfc4",
  raphia: "#ebc45a",
  laterite: "#b4401f",
  lagon: "#2b8a96",
  foret: "#2f5d46",
  indigo: "#1f2547",
  charbon: "#26262b",
  jaune: "#ffc933",
  orange: "#ff5a36",
  rose: "#ffd0e4",
  vert: "#0e8f5b",
  bleu: "#2f5bea",
  lilas: "#b9a8f6",
  bordeaux: "#6b1d2a",
  noir: "#1b1b1b",
} as const;

/** Nom d'une couleur d'objet donnée en hexadécimal ; `undefined` si elle n'en a pas. Le blanc d'une photo non teintée (#ffffff) est « blanc ». */
export function cleCouleur(hex = ""): keyof typeof COLORS | undefined {
  const voulue = hex.toLowerCase();
  if (voulue === "#ffffff") return "blanc";
  return (Object.keys(COLORS) as (keyof typeof COLORS)[]).find((cle) => COLORS[cle] === voulue);
}
