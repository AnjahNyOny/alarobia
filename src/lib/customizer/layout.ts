import type { Template } from "../customization";

/**
 * Commandes de l'ancien outil (format 1) : taille de leurs fichiers d'impression, lue par la page d'une commande du
 * back-office. L'établi emploie les surfaces saisies par le vendeur (src/lib/print-areas.ts).
 */

/** Zone imprimable maximale de chaque gabarit, en millimètres.  */
export const PRINT_ZONES: Record<Template, { width: number; height: number }> = {
  mug: { width: 100, height: 108 },
  tshirt: { width: 360, height: 480 },
  short: { width: 380, height: 290 },
  bottle: { width: 80, height: 160 },
  totebag: { width: 260, height: 280 },
  hoodie: { width: 300, height: 340 },
  polo: { width: 320, height: 400 },
  cap: { width: 120, height: 65 },
  cushion: { width: 320, height: 320 },
  apron: { width: 260, height: 320 },
  mousepad: { width: 220, height: 180 },
  drawstring: { width: 240, height: 300 },
  backpack: { width: 200, height: 240 },
  phonecase: { width: 68, height: 136 },
  babybody: { width: 160, height: 180 },
  notebook: { width: 135, height: 195 },
  keychain: { width: 45, height: 28 },
  candle: { width: 75, height: 65 },
  frame: { width: 140, height: 190 },
  wallet: { width: 95, height: 75 },
  usb: { width: 48, height: 18 },
  // Nés avec L'établi : aucune commande de l'ancien outil ne les emploie. Proportions de leur photo.
  loosetshirt: { width: 360, height: 464 },
  crewneck: { width: 330, height: 420 },
  buckethat: { width: 155, height: 90 },
  beanie: { width: 148, height: 50 },
  tumbler: { width: 75, height: 162 },
  pouch: { width: 170, height: 110 },
  poster: { width: 280, height: 383 },
  blanket: { width: 900, height: 1204 },
  coaster: { width: 65, height: 65 },
  badge: { width: 37, height: 37 },
  deskmat: { width: 760, height: 318 },
  kidstshirt: { width: 240, height: 288 },
  longpolo: { width: 330, height: 371 },
};

const PRINT_LONG_SIDE = 1600;

/** Dimensions en pixels du fichier d'impression : la zone imprimable seule, 1600 px de grand côté. */
export function printPixels(template: Template) {
  const { width, height } = PRINT_ZONES[template];
  const scale = PRINT_LONG_SIDE / Math.max(width, height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}
