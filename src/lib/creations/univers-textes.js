// @ts-check
/**
 * Textes des designs « univers », seule source pour L'établi (`univers.ts`, `moteur-univers.ts`) et pour les dessins
 * (`scripts/univers/designs-*.js`, qui lit ce fichier par le lien `scripts/univers/textes.js`). En JavaScript : la page
 * de fabrication le charge tel quel, sans retirer de types. Unités : celles du dessin, 1 000 de large.
 *
 * Une clé, un nombre de textes ou leur ordre ne changent plus une fois un design en vente : les commandes les citent.
 */

/** @import { DescriptionUnivers, Ancre, Colonne } from "./univers" */

/**
 * Texte ajusté à une boîte par son encre : il la remplit, sans dépasser l'étirement permis.
 * @param {number} l Largeur de l'encre.
 * @param {number} h Hauteur de l'encre.
 * @param {readonly [number, number, number, number]} boite
 * @param {number} etire Rapport le plus grand entre les deux échelles.
 * @param {Ancre} ancre
 * @returns Échelles, et place du coin haut gauche de l'encre.
 */
export function ajusterBoite(l, h, [x, y, w, H], etire, ancre) {
  let [sx, sy] = [w / l, H / h];
  sx = Math.min(sx, sy * etire);
  sy = Math.min(sy, sx * etire);
  const [ax, ay] = ancre;
  const px = ax === "g" ? 0 : ax === "d" ? 1 : 0.5;
  const py = ay === "h" ? 0 : ay === "b" ? 1 : 0.5;
  return { sx, sy, x: x + (w - l * sx) * px, y: y + (H - h * sy) * py };
}

/** Du milieu d'un signe à sa ligne de base, en part du corps. */
export const MILIEU = 0.36;

/**
 * Texte vertical, un signe sous l'autre : corps et lignes de base de `n` signes dans la colonne.
 * @param {number} n
 * @param {Colonne} colonne
 */
export function placerVertical(n, { y, taille, pas, place, centre = false }) {
  const k = Math.min(1, place / (n * taille * pas));
  const [corps, ecart] = [taille * k, taille * pas * k];
  const haut = y - MILIEU * taille - (taille * pas) / 2 + (centre ? (place - n * ecart) / 2 : 0);
  return { taille: corps, lignes: Array.from({ length: n }, (_, i) => haut + (i + 0.5) * ecart + MILIEU * corps) };
}

/** À part de `POLICES` : le client ne les choisit pas, et aucune ne se brode. */
export const POLICES_UNIVERS = /** @type {const} */ ({
  anton: { famille: "Anton", graisse: 400 },
  spaceMono: { famille: "Space Mono", graisse: 700 },
  delaGothic: { famille: "Dela Gothic One", graisse: 400 },
  chango: { famille: "Chango", graisse: 400 },
  mochiy: { famille: "Mochiy Pop One", graisse: 400 },
  rye: { famille: "Rye", graisse: 400 },
  pressStart: { famille: "Press Start 2P", graisse: 400 },
  bungee: { famille: "Bungee", graisse: 400 },
  bowlby: { famille: "Bowlby One", graisse: 400 },
  yellowtail: { famille: "Yellowtail", graisse: 400 },
  alfaSlab: { famille: "Alfa Slab One", graisse: 400 },
  oswald: { famille: "Oswald", graisse: 600 },
  oswaldGras: { famille: "Oswald", graisse: 700 },
  creepster: { famille: "Creepster", graisse: 400 },
  righteous: { famille: "Righteous", graisse: 400 },
  cinzel: { famille: "Cinzel Decorative", graisse: 700 },
  metalMania: { famille: "Metal Mania", graisse: 400 },
  archivoBlack: { famille: "Archivo Black", graisse: 400 },
  climateCrisis: { famille: "Climate Crisis", graisse: 400 },
  unbounded: { famille: "Unbounded", graisse: 800 },
});

const CHROME = /** @type {const} */ ([[0, "#ffffff"], [0.16, "#dfe8f4"], [0.34, "#8497b4"], [0.47, "#1c2438"], [0.5, "#0b0f1c"], [0.515, "#ffffff"], [0.66, "#eef4fb"], [0.84, "#93a6c4"], [1, "#f4f8ff"]]);

/** @satisfies {Record<string, DescriptionUnivers>} */
export const TEXTES_UNIVERS = {
  "anime-heroine": {
    L: 1000, H: 1340, tissu: "#dccdb0", encres: ["#1a181c", "#e2322d"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "SARINDRA", majuscules: true, police: "anton", boite: [0, 1040, 1000, 226], etire: 2.1, passes: [{ encre: "#e2322d" }], usure: [0.12, 0.06] },
      { role: "sousTitre", max: 26, exemple: "LA LAME DU TONNERRE", majuscules: true, police: "spaceMono", boite: [0, 1292, 620, 34], ancre: "gm", passes: [{ encre: "#1a181c" }] },
    ],
  },
  "serie-survie": {
    L: 1000, H: 1236, tissu: "#1b1b1e", encres: ["#f0ead8", "#ff8c1a"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "FANOMEZANA", majuscules: true, police: "anton", boite: [0, 990, 1000, 170], etire: 2, passes: [{ encre: "#ff8c1a" }], usure: [0.25, 0.06] },
      { role: "titre", max: 20, exemple: "DERNIÈRE ZONE", majuscules: true, police: "anton", boite: [0, 0, 1000, 206], etire: 1.6, passes: [{ encre: "#f0ead8" }], usure: [0.25, 0.06] },
    ],
  },
  "manga-regards": {
    L: 1000, H: 1370, tissu: "#1b1b1e", encres: ["#f0e9da", "#e3262c"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "MIORA", majuscules: true, police: "anton", boite: [0, 1040, 1000, 236], etire: 2.1, passes: [{ encre: "#f0e9da" }], usure: [0.55, 0.05] },
      { role: "sousTitre", max: 26, exemple: "ÉPISODE 03 : LE DUEL", majuscules: true, police: "spaceMono", boite: [330, 1330, 380, 26], ancre: "gm", passes: [{ encre: "#f0e9da" }] },
    ],
    derives: [{ de: 0, exemple: "ミオラ", police: "delaGothic", colonne: { x: 886, y: 196, taille: 214, pas: 0.98, place: 630 }, passes: [{ encre: "#e3262c" }], usure: [0.3, 0.03] }],
  },
  "anime-mecha": {
    L: 1000, H: 1256, tissu: "#23252d", encres: ["#f2ead9", "#ff5a1f"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "TAHINA", majuscules: true, police: "anton", boite: [28, 1090, 640, 142], etire: 2.4, passes: [{ encre: "#16171c" }], usure: [0.22, 0.035] },
      { role: "sousTitre", max: 20, exemple: "PILOTE Nº 04", majuscules: true, police: "spaceMono", boite: [730, 1092, 244, 30], ancre: "gm", passes: [{ encre: "#16171c" }] },
    ],
    derives: [{ de: 0, suffixe: "専用機", exemple: "タヒナ専用機", police: "delaGothic", boite: [730, 1138, 244, 40], ancre: "gm", passes: [{ encre: "#c93a0c" }] }],
  },
  "anime-magique": {
    L: 1000, H: 1380, tissu: "#ffffff", encres: ["#5b2a86"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "Soa", police: "chango", boite: [110, 1000, 780, 260], etire: 1.4, passes: [{ encre: "#5b2a86", contour: "#5b2a86", epaisseur: 22, rond: true, dy: 10 }, { encre: "#fff8fc", contour: "#5b2a86", epaisseur: 7 }] },
      { role: "sousTitre", max: 26, exemple: "PILOTE DE COMÈTES", majuscules: true, police: "mochiy", boite: [170, 1318, 660, 48], passes: [{ encre: "#5b2a86" }] },
    ],
  },
  "film-kaiju": {
    L: 1000, H: 1530, tissu: "#efe4cb", encres: ["#17161b", "#e5301f"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "MIRAY", majuscules: true, police: "delaGothic", boite: [20, 1216, 960, 210], etire: 1.9, passes: [{ encre: "#e5301f" }], usure: [0.32, 0.03] },
      { role: "sousTitre", max: 28, exemple: "CONTRE LE CHAT GÉANT", majuscules: true, police: "anton", boite: [20, 1444, 690, 72], etire: 1.6, ancre: "gm", passes: [{ encre: "#17161b" }], usure: [0.32, 0.03] },
    ],
  },
  "roman-kraken": {
    L: 1000, H: 1352, tissu: "#f1e7d0", encres: ["#16324a", "#e2563a"],
    textes: [{ role: "prenom", modele: "CAPITAINE @", max: 28, exemple: "CAPITAINE RIVO", majuscules: true, police: "rye", boite: [60, 1276, 880, 56], passes: [{ encre: "#f4ecd9" }], usure: [0.25, 0.03] }],
  },
  "jeu-rpg": {
    L: 1000, H: 950, tissu: "#ffffff", encres: [],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "RIVO", majuscules: true, police: "pressStart", ligne: { x: 96, y: 846, taille: 54, largeur: 800 }, passes: [{ encre: "#ffd94a" }] },
      { role: "phrase", max: 30, exemple: "a trouvé le café sacré !", police: "pressStart", ligne: { x: 96, y: 894, taille: 32, largeur: 780 }, passes: [{ encre: "#ffffff" }] },
      { role: "niveau", max: 10, exemple: "NIV. 32", majuscules: true, police: "pressStart", boite: [34, 30, 190, 30], etire: 1, ancre: "gm", passes: [{ encre: "#ffffff" }] },
    ],
  },
  "jeu-versus": {
    L: 1000, H: 835, tissu: "#ffffff", encres: [],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "HERY", majuscules: true, police: "bungee", boite: [40, 690, 330, 92], etire: 1.3, ancre: "gm", passes: [{ encre: "#fbf3e2", contour: "#16121f", epaisseur: 16, rond: true }] },
      { role: "adversaire", max: 16, exemple: "LUNDI", majuscules: true, police: "bungee", boite: [640, 690, 320, 92], etire: 1.3, ancre: "dm", passes: [{ encre: "#fbf3e2", contour: "#16121f", epaisseur: 16, rond: true }] },
    ],
  },
  "ville-tokyo": {
    L: 1000, H: 2026, tissu: "#1b0c3a", encres: [],
    textes: [{ role: "prenom", modele: "@", max: 16, exemple: "RIVO", majuscules: true, police: "bowlby", colonne: { x: 831, y: 70 + 178 * 0.86, taille: 178 * 0.72, pas: 1.27, place: 652, centre: true, couche: 8 }, passes: [{ encre: "#180a33" }] }],
  },
  "ville-brooklyn": {
    L: 1000, H: 1370, tissu: "#1f4a3d", encres: ["#f3e8cf", "#ef6a3a"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "Lova", police: "yellowtail", boite: [90, 980, 640, 290], etire: 1.25, ancre: "gm", passes: [{ encre: "#ef6a3a", contour: "#1f4a3d", epaisseur: 12 }], usure: [0.3, 0.05] },
      { role: "numero", max: 4, exemple: "98", majuscules: true, police: "alfaSlab", boite: [760, 1060, 200, 170], etire: 1.4, passes: [{ encre: "#f3e8cf" }], usure: [0.3, 0.05] },
      { role: "sousTitre", max: 30, exemple: "NEW YORK CITY — EST. 1998", majuscules: true, police: "oswald", boite: [90, 1312, 870, 50], passes: [{ encre: "#f3e8cf" }], usure: [0.3, 0.05] },
    ],
  },
  "pays-lucha": {
    L: 1000, H: 1366, tissu: "#ffffff", encres: [],
    textes: [
      { role: "prenom", modele: "EL @", max: 20, exemple: "EL HERY", majuscules: true, police: "bowlby", boite: [40, 940, 920, 178], etire: 2, passes: [{ encre: "#fff6e0" }], usure: [0.3, 0.06] },
      { role: "adversaire", max: 24, exemple: "LA MONTAÑA ROJA", majuscules: true, police: "bowlby", boite: [300, 1156, 660, 66], etire: 1.7, ancre: "dm", passes: [{ encre: "#e4202c" }], usure: [0.3, 0.06] },
    ],
  },
  "pays-rio": {
    L: 1000, H: 2600, tissu: "#ffffff", encres: [],
    textes: [{ role: "prenom", modele: "@", max: 16, exemple: "ANDO", majuscules: true, police: "bowlby", boite: [110, 1900, 780, 380], etire: 1.6, passes: [{ encre: "#fffaf0", contour: "#fffaf0", epaisseur: 54, rond: true }, { encre: "#ffc91f", contour: "#1c1a22", epaisseur: 26, rond: true }] }],
  },
  "film-reveil": {
    L: 1000, H: 1000, tissu: "#1b1b1e", encres: ["#fbeecb", "#ff7a1c"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "HERY", majuscules: true, police: "creepster", boite: [150, 838, 700, 150], etire: 2.2, passes: [{ encre: "#f0322b", contour: "#1d1d1f", epaisseur: 12 }], usure: [0.25, 0.05] },
      { role: "titre", max: 20, exemple: "LE RÉVEIL DE", majuscules: true, police: "creepster", boite: [150, 70, 700, 130], passes: [{ encre: "#fbeecb" }], usure: [0.25, 0.05] },
    ],
  },
  "serie-saison": {
    L: 1000, H: 959, tissu: "#ffffff", encres: [], dessus: true,
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "MIORA", majuscules: true, police: "bowlby", boite: [204, 430, 382, 98], etire: 1.6, passes: [{ encre: "#fff3d9" }] },
      { role: "sousTitre", max: 26, exemple: "SAISON 30, ÉPISODE 1", majuscules: true, police: "bungee", boite: [204, 550, 382, 34], etire: 1.3, passes: [{ encre: "#ffc83d" }] },
    ],
  },
  "saga-lunes": {
    L: 1000, H: 1330, tissu: "#1d2450", encres: ["#fbeed2", "#ffc145"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "KOLOINA", majuscules: true, police: "righteous", boite: [0, 0, 1000, 200], etire: 2, passes: [{ encre: "#fbeed2" }], usure: [0.26, 0.05] },
      { role: "sousTitre", max: 26, exemple: "ET LES NEUF LUNES", majuscules: true, police: "righteous", boite: [0, 1130, 1000, 96], etire: 1.6, passes: [{ encre: "#ffc145" }], usure: [0.26, 0.05] },
    ],
  },
  "roman-dracula": {
    L: 1000, H: 1800, tissu: "#6d1022", encres: ["#e9c987"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "FITIA", majuscules: true, police: "cinzel", boite: [230, 1590, 540, 104], etire: 1.4, passes: [{ encre: "#e9c987" }], usure: [0.16, 0.05] },
      { role: "phrase", max: 24, exemple: "Exemplaire de", police: "cinzel", boite: [330, 1536, 340, 34], passes: [{ encre: "#e9c987" }], usure: [0.16, 0.05] },
    ],
  },
  "musique-tournee": {
    L: 1000, H: 1270, tissu: "#1b1b1e", encres: ["#f1e9d8", "#e02a22"],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "MIORA", majuscules: true, police: "metalMania", boite: [0, 14, 1000, 262], etire: 1.7, passes: [{ encre: "#f1e9d8" }], usure: [0.5, 0.06] },
      { role: "titre", max: 24, exemple: "WORLD TOUR 2027", majuscules: true, police: "anton", boite: [40, 922, 920, 60], etire: 1.8, passes: [{ encre: "#f1e9d8" }], usure: [0.5, 0.06] },
    ],
  },
  "marque-ramen": {
    L: 1000, H: 1140, tissu: "#1e2a46", encres: ["#f7ead0", "#e63b2e"],
    textes: [
      { role: "prenom", modele: "CHEZ @", max: 22, exemple: "CHEZ NARY", majuscules: true, police: "bowlby", boite: [40, 850, 920, 170], etire: 1.7, passes: [{ encre: "#f7ead0" }] },
      { role: "ligne1", max: 24, exemple: "BOUILLON MAISON", majuscules: true, police: "oswaldGras", boite: [480, 1050, 480, 34], ancre: "dm", passes: [{ encre: "#f7ead0" }] },
      { role: "ligne2", max: 24, exemple: "NOUILLES FRAÎCHES", majuscules: true, police: "oswaldGras", boite: [480, 1092, 480, 32], ancre: "dm", passes: [{ encre: "#f7ead0" }] },
    ],
  },
  "marque-garage": {
    L: 1000, H: 860, tissu: "#f3e6c8", encres: [],
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "RIVO", majuscules: true, police: "alfaSlab", boite: [150, 386, 700, 96], etire: 2.2, passes: [{ encre: "#1b2b44" }] },
      { role: "titre", max: 14, exemple: "GARAGE", majuscules: true, police: "alfaSlab", arc: { x: 500, y: 430, rayon: 292, sens: 1, taille: 118, longueur: 700 }, passes: [{ encre: "#f6ead2" }] },
      { role: "sousTitre", max: 20, exemple: "DEPUIS 1994", majuscules: true, police: "alfaSlab", arc: { x: 500, y: 430, rayon: 368, sens: -1, taille: 86, longueur: 560 }, passes: [{ encre: "#f3b230" }] },
    ],
  },
  "societe-polo": {
    L: 1000, H: 300, tissu: "#1e3a4c", encres: ["#f4efe4", "#ff7a3d"], coeur: true,
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "LOVA", majuscules: true, police: "archivoBlack", boite: [370, 34, 620, 156], etire: 1.2, ancre: "gm", passes: [{ encre: "#f4efe4" }] },
      { role: "sousTitre", max: 24, exemple: "ARCHITECTES", majuscules: true, police: "archivoBlack", boite: [374, 226, 616, 66], etire: 1.2, ancre: "gm", passes: [{ encre: "#ff7a3d" }] },
    ],
  },
  "style-chrome": {
    L: 1000, H: 960, tissu: "#f6a9cf", encres: ["#2a1140"], dessus: true,
    textes: [
      { role: "prenom", modele: "@", max: 16, exemple: "ANDO", majuscules: true, police: "climateCrisis", boite: [60, 330, 880, 236], etire: 1.6, approche: 8, passes: [{ encre: "#2a1140", contour: "#2a1140", epaisseur: 22, rond: true }, { encre: { arrets: CHROME, haut: 107, bas: 26 } }] },
      { role: "sousTitre", max: 32, exemple: "SUPERSTAR INTERGALACTIQUE", majuscules: true, police: "unbounded", boite: [190, 924, 620, 34], passes: [{ encre: "#2a1140" }] },
    ],
  },
};
