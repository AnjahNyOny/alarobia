// Traduit les réglages d'une capture de post ({ texte, police, encre, taille, x, y }) en calques du moteur du site
// (src/lib/creations). Fonctions pures, employées par Node et par le navigateur ; testées dans placement.test.mjs.
//
// Les posts et scénarios ont été réglés dans l'ancien outil : `taille` va de 0 à 100, `x` et `y` placent le texte d'un
// bord à l'autre de la zone d'alors. Les photos sont restées les mêmes (détourées depuis) : on calcule donc la place
// sur l'ancienne zone, puis on la retient dans la zone imprimable d'aujourd'hui, pour ne rien couper.

const SHORT = [0.057, 0.153, 0.873, 0.745];
/**
 * L'ancien outil a eu deux jeux de réglages : celui du 28/11/2026, sur lequel les posts et les films de démonstration
 * sont réglés, et celui du 30/11, celui des scénarios de morphing. `corps` et `image` : tailles aux réglages 0 et 100, en
 * part de la zone. `zones` : gauche, haut, largeur, hauteur, en part de la photo détourée.
 */
const OUTILS = {
  post: {
    marge: 0.05,
    corps: [0.08, 0.34],
    image: [0.2, 1],
    zones: {
      mug: { front: [0.0233, 0.1915, 0.6524, 0.5957], back: [0.3223, 0.1915, 0.6524, 0.5957] },
      tshirt: { front: [0.2455, 0.2301, 0.5091, 0.6224], back: [0.2455, 0.1653, 0.5091, 0.6224] },
      short: { front: [0.6013, 0.4569, 0.2658, 0.3395], back: [0.1329, 0.4569, 0.2658, 0.3395] },
    },
  },
  morphing: {
    marge: 0.015,
    corps: [0.05, 0.36],
    image: [0.12, 1],
    zones: {
      mug: { front: [0.006, 0.07, 0.687, 0.813], back: [0.307, 0.07, 0.687, 0.813] },
      tshirt: { front: [0.2, 0.109, 0.6, 0.856], back: [0.2, 0.068, 0.6, 0.856] },
      short: { front: SHORT, back: SHORT },
    },
  },
};

/** Place de l'objet dans une scène carrée, en % : celle des anciennes photos, pour que les cadrages des vidéos restent justes. */
const CADRES = {
  mug: { front: { x: 31.5, y: 30.5, width: 51.5, height: 47 }, back: { x: 17, y: 30.5, width: 51.5, height: 47 } },
  tshirt: { x: 17, y: 18.8, width: 66, height: 61.7 },
  short: { x: 11, y: 14.7, width: 79, height: 71.1 },
};
/** `dimensions` : celles de la photo, pour centrer un objet que l'ancien outil n'avait pas. */
export function cadreScene(modele, face = "front", dimensions = [1, 1]) {
  const connu = CADRES[modele]?.[face] ?? CADRES[modele];
  if (connu) return connu;
  const [l, h] = dimensions;
  const width = Math.min(66, (72 * l) / h);
  const height = (width * h) / l;
  return { x: (100 - width) / 2, y: (100 - height) / 2, width, height };
}

/** Noms de police des posts qui n'existent plus dans le moteur. */
const POLICES = { classique: "affiche", kaushan: "pinceau" };
export const policeDuMoteur = (police = "enseigne") => POLICES[police] ?? police;

/** Clé d'objet du moteur pour un nom de post ou de scénario : clé (« tasse ») ou gabarit du catalogue (« mug »). */
export function cleObjet(nom, { TOUS_OBJETS, objetDuModele }) {
  const cle = nom in TOUS_OBJETS ? nom : objetDuModele(nom === "shorts" ? "short" : nom);
  if (!cle) throw new Error(`Objet inconnu : ${nom}`);
  return cle;
}

const INTERLIGNE = 1.15;
const borner = (v, min, max) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, v)));

/** Zone donnée en part de l'objet, ramenée en part d'une image où l'objet occupe `cadre` (en %, comme dans decors.json). */
export const zoneDansCadre = ([x, y, l, h], cadre) => [
  (cadre.x + x * cadre.width) / 100,
  (cadre.y + y * cadre.height) / 100,
  (l * cadre.width) / 100,
  (h * cadre.height) / 100,
];

/**
 * Zone d'aujourd'hui et partie utile de l'ancienne, en pixels de l'image, avec les tailles de l'outil d'alors.
 * `dimensions` et `zone` : celles du moteur. `repere` : ancienne zone d'une image de décor (decors.json).
 * `outil` : « post » ou « morphing ».
 */
export function geometrie({ modele, face = "front", dimensions: [L, H], zone, repere, outil = "post" }) {
  const { marge, corps, image, zones } = OUTILS[outil];
  const enPixels = ([x, y, l, h]) => ({ x: x * L, y: y * H, l: l * L, h: h * H });
  // Objet que l'ancien outil ne connaissait pas : ses réglages se lisent dans la zone d'aujourd'hui.
  const ancienne = enPixels(repere ?? zones[modele]?.[face] ?? zone);
  const bord = Math.min(ancienne.l, ancienne.h) * marge;
  const utile = { x: ancienne.x + bord, y: ancienne.y + bord, l: ancienne.l - 2 * bord, h: ancienne.h - 2 * bord };
  return { zone: enPixels(zone), utile, corps, image };
}

const entre = ([min, max], reglage) => min + ((max - min) * reglage) / 100;

/** Centre d'un bloc `l` × `h` réglé à x %, y % dans `u`, retenu dans la zone d'aujourd'hui, en % de celle-ci. */
function centre(u, zone, l, h, x, y) {
  const cx = borner(u.x + l / 2 + ((u.l - l) * x) / 100, zone.x + l / 2, zone.x + zone.l - l / 2);
  const cy = borner(u.y + h / 2 + ((u.h - h) * y) / 100, zone.y + h / 2, zone.y + zone.h - h / 2);
  return { x: ((cx - zone.x) / zone.l) * 100, y: ((cy - zone.y) / zone.h) * 100 };
}

/**
 * Calques d'un texte, un par ligne. `mesurer(texte, police)` rend, pour un corps de 1 : `largeur`, `montee`, `descente`
 * (dessin des lettres) et `capitale` (hauteur d'une majuscule).
 */
export function calquesTexte({ texte, police, encre = "indigo", taille = 85, x = 50, y = 50, rotation = 0 }, { zone, utile: u, corps: tailles }, mesurer, couleurs = {}) {
  const mots = String(texte ?? "").normalize("NFC").trim().split(/\s+/).filter(Boolean);
  if (!mots.length) return [];
  const cle = policeDuMoteur(police);
  const place = { l: Math.min(u.l, zone.l * 0.97), h: Math.min(u.h, zone.h * 0.97) };
  const large = (ligne) => mesurer(ligne, cle).largeur;

  const couper = (corps) =>
    mots.reduce((lignes, mot) => {
      const suite = lignes.length ? `${lignes.at(-1)} ${mot}` : mot;
      return lignes.length && large(suite) * corps <= place.l ? [...lignes.slice(0, -1), suite] : [...lignes, mot];
    }, []);
  let corps = entre(tailles, taille) * Math.min(u.l, u.h);
  let lignes = couper(corps);
  for (let essai = 0; essai < 12; essai++) {
    const facteur = Math.min(place.l / (Math.max(...lignes.map(large)) * corps), place.h / (lignes.length * corps * INTERLIGNE));
    if (facteur >= 1) break;
    corps *= facteur * 0.995;
    lignes = couper(corps);
  }

  const l = Math.max(...lignes.map(large)) * corps;
  const interligne = corps * INTERLIGNE;
  const bloc = centre(u, zone, l, lignes.length * interligne, x, y);
  return lignes.map((ligne, i) => {
    // Le moteur centre le dessin des lettres : sans cette reprise, le mot sauterait à l'arrivée d'un « j » ou d'un « y ».
    const { montee, descente, capitale } = mesurer(ligne, cle);
    const reprise = ((capitale - (montee - descente)) / 2) * corps;
    const decalage = (i - (lignes.length - 1) / 2) * interligne + reprise;
    return {
      type: "texte",
      texte: ligne,
      police: cle,
      couleur: couleurs[encre] ?? encre,
      taille: (corps / zone.h) * 100,
      x: bloc.x,
      y: bloc.y + (decalage / zone.h) * 100,
      rotation,
    };
  });
}

/** Calque d'une image ({ source, size, x, y, rotation }). `rapport` : largeur sur hauteur de l'image. */
export function calqueImage({ source, size = 50, x = 50, y = 50, rotation = 0 }, { zone, utile: u, image }, rapport) {
  const demandee = Math.min(u.l, u.h * rapport) * entre(image, size);
  const l = Math.min(demandee, zone.l, zone.h * rapport);
  return { type: "photo", source, decoupe: "libre", taille: (l / zone.l) * 100, rotation, ...centre(u, zone, l, l / rapport, x, y) };
}
