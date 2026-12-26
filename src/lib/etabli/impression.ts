/** Pixels du fichier que le vendeur imprime. Fonction pure. */
const POINTS_PAR_POUCE = 150;
const [COTE_MIN, COTE_MAX, COTE_SANS_MESURE] = [1600, 4096, 2400];

/** `rapport` : hauteur sur largeur de la zone, employé quand le vendeur n'a pas mesuré sa surface. */
export function tailleImpression(surface: { widthMm: number; heightMm: number } | null, rapport: number): { largeur: number; hauteur: number } {
  const forme = surface ? surface.heightMm / surface.widthMm : rapport;
  const voulu = surface ? Math.ceil((Math.max(surface.widthMm, surface.heightMm) / 25.4) * POINTS_PAR_POUCE) : COTE_SANS_MESURE;
  const cote = Math.min(COTE_MAX, Math.max(COTE_MIN, voulu));
  return forme > 1 ? { largeur: Math.round(cote / forme), hauteur: cote } : { largeur: cote, hauteur: Math.round(cote * forme) };
}
