import * as M from "./designs-manga.js";
import * as F from "./designs-films.js";
import * as J from "./designs-jeux.js";
import * as H from "./designs-heros.js";
import * as V from "./designs-villes.js";
import * as D from "./designs-divers.js";
const NOIR = "#1b1b1e";
const LARGE = [1600, 1500];
const photo = (nom) => `/detourees/${nom}.webp`;
const dos = (couleur, fond, plus = {}) => ({ photo: photo("tshirt-dos"), couleur, zone: [0.32, 0.13, 0.36], fond, taille: 0.98, format: LARGE, ...plus });
const face = (couleur, fond, plus = {}) => ({ photo: photo("tshirt"), couleur, zone: [0.32, 0.23, 0.36], fond, taille: 0.98, format: LARGE, ...plus });
export const COLLECTION = {
  "anime-heroine": { L: 1000, H: 1340, polices: ["Anton", "Dela Gothic One", "Space Mono:wght@700"], dessin: H.heroine, objet: dos("#dccdb0", ["#4d5a86", "#262e52"]) },
  "serie-survie": { L: 1000, H: 1236, polices: ["Anton", "Oswald:wght@600"], dessin: H.survie, objet: dos(NOIR, ["#a9c4b4", "#5f8372"]) },
  "manga-regards": { L: 1000, H: 1370, polices: ["Anton", "Dela Gothic One", "Space Mono:wght@700"], dessin: M.regards, objet: dos(NOIR, ["#f2503f", "#c42a24"]) },
  "anime-mecha": { L: 1000, H: 1256, polices: ["Anton", "Dela Gothic One", "Space Mono:wght@700"], dessin: M.mecha, objet: { photo: "/objets/sweat-dos.webp", couleur: "#23252d", zone: [0.29, 0.3, 0.42], fond: ["#6ff0e2", "#28b3aa"], taille: 1.0 } },
  "anime-magique": { L: 1000, H: 1380, polices: ["Chango", "Mochiy Pop One"], dessin: M.magique, objet: { photo: photo("tote"), couleur: "#fbfaf7", zone: [0.21, 0.465, 0.58], fond: ["#d9c8ff", "#a88df0"], taille: 0.92 } },
  "film-kaiju": { L: 1000, H: 1530, polices: ["Anton", "Dela Gothic One"], dessin: F.kaiju, objet: face("#efe4cb", ["#23a3ab", "#0d6a72"], { zone: [0.335, 0.23, 0.33] }) },
  "roman-kraken": { L: 1000, H: 1352, polices: ["Rye"], dessin: F.kraken, objet: { photo: photo("tote"), couleur: "#f1e7d0", zone: [0.2, 0.47, 0.6], fond: ["#f58a66", "#d9512f"], taille: 0.92 } },
  "jeu-rpg": { L: 1000, H: 950, polices: ["Press Start 2P"], dessin: J.rpg, objet: { photo: "/objets/tasse.webp", zone: [0.004, 0.15, 0.694], rond: true, courbe: 0.045, fond: ["#8fdc62", "#3f9a4e"], taille: 0.86 } },
  "jeu-versus": { L: 1000, H: 835, polices: ["Bungee"], dessin: J.versus, objet: { photo: "/objets/tapis.webp", fixe: true, zone: [0, 0, 1], fond: ["#4a3f63", "#241c36"], taille: 0.9, format: [1600, 1500] } },
  "ville-tokyo": { L: 1000, H: 2026, polices: ["Dela Gothic One", "Bowlby One"], dessin: V.tokyo, objet: { photo: "/objets/coque.webp", fixe: true, couleur: "#1b0c3a", zone: [0, 0, 1], fond: ["#ff8fbe", "#ff4f93"], taille: 0.86 } },
  "ville-brooklyn": { L: 1000, H: 1370, polices: ["Alfa Slab One", "Yellowtail", "Oswald:wght@600"], dessin: V.brooklyn, objet: { photo: "/objets/sweat-dos.webp", couleur: "#1f4a3d", zone: [0.31, 0.29, 0.38], fond: ["#ffb48e", "#f0824f"], taille: 1.0 } },
  "pays-lucha": { L: 1000, H: 1366, polices: ["Bowlby One", "Yellowtail", "Oswald:wght@700"], dessin: V.lucha, objet: { photo: "/objets/plaque.webp", fixe: true, zone: [0.036, 0.028, 0.928], fond: ["#21b8ab", "#07766e"], taille: 0.86 } },
  "pays-rio": { L: 1000, H: 2600, polices: ["Bowlby One"], dessin: V.rio, objet: { photo: "/objets/gourde.webp", corps: [[0, 0.115], [1, 0.115], [1, 1], [0, 1]], zone: [0, 0.2, 1], rond: true, courbe: 0.012, fond: ["#ffd95a", "#f7b500"], taille: 0.9 } },
  "film-reveil": { L: 1000, H: 1000, polices: ["Creepster"], dessin: D.reveil, objet: { photo: "/objets/magique.webp", fixe: true, zone: [0.03, 0.15, 0.62], rond: true, courbe: 0.04, fond: ["#b6ec6d", "#6cb02f"], taille: 0.86 } },
  "serie-saison": { L: 1000, H: 959, polices: ["Bowlby One", "Bungee"], dessin: D.saison, objet: { photo: "/objets/coussin.webp", zone: [0, 0, 1], fond: ["#fbe6bf", "#ecc684"], taille: 0.92, format: [1600, 1600] } },
  "saga-lunes": { L: 1000, H: 1330, polices: ["Righteous"], dessin: D.lunes, objet: face("#1d2450", ["#ff9a5e", "#ee5a3a"]) },
  "roman-dracula": { L: 1000, H: 1800, polices: ["Cinzel Decorative:wght@700", "UnifrakturCook:wght@700"], dessin: D.dracula, objet: { photo: "/objets/carnet.webp", couleur: "#6d1022", zone: [0.055, 0.05, 0.72], fond: ["#e8d2a4", "#c9a566"], taille: 0.88 } },
  "musique-tournee": { L: 1000, H: 1270, polices: ["Metal Mania", "Anton", "Oswald:wght@600"], dessin: D.tournee, objet: dos(NOIR, ["#ffc548", "#f59a14"]) },
  "marque-ramen": { L: 1000, H: 1140, polices: ["Bowlby One", "Dela Gothic One", "Oswald:wght@700"], dessin: D.ramen, objet: { photo: "/objets/tablier.webp", symetrie: 0.45, couleur: "#1e2a46", zone: [0.295, 0.215, 0.41], fond: ["#ff7566", "#dd3b2c"], taille: 0.94 } },
  "marque-garage": { L: 1000, H: 860, polices: ["Alfa Slab One"], dessin: D.garage, objet: { photo: "/objets/casquette.webp", couleur: "#f3e6c8", zone: [0.31, 0.2, 0.4], broderie: 5, fond: ["#4b78c9", "#244a94"], taille: 0.9, format: [1600, 1600] } },
  "societe-polo": { L: 1000, H: 300, polices: ["Archivo Black"], dessin: D.societe, objet: { photo: photo("polo"), couleur: "#1e3a4c", zone: [0.57, 0.31, 0.17], broderie: 3.4, fond: ["#ffb184", "#ff8147"], taille: 0.98 } },
  "style-chrome": { L: 1000, H: 960, polices: ["Climate Crisis", "Unbounded:wght@800"], dessin: D.chrome, objet: face("#f6a9cf", ["#cfe0ff", "#8fb2f7"], { zone: [0.32, 0.27, 0.36] }) },
};
