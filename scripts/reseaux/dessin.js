// Pièces communes aux images des réseaux, dans la page de page.mjs : couleurs, textes ajustés, logo, objets peints par le
// moteur du site, et le harona qu'on remplit. Employé par navigateur.js (posts) et marque.js (profils, couvertures).

import { CADRE_HARONA, COLORIS_HARONA, TRACES_HARONA } from "/creations/harona";
import { dimensionsCreation } from "/creations/images";
import { peindre, peindreSeule } from "/creations/moteur";
import { remplir } from "/creations/mot";
import { TOUS_OBJETS, vueDe } from "/creations/objets";
import { policeCanevas, chargerPolices } from "/creations/polices";
import { COLORS } from "/colors";
import { calquesTexte, cleObjet, geometrie, policeDuMoteur } from "/scripts/reseaux/placement.mjs";
import * as objets from "/creations/objets";

/** Aplats de globals.css. */
export const FONDS = { lilas: "#b9a8f6", jaune: "#ffc933", orange: "#ff5a36", bleu: "#2f5bea", rose: "#ffd0e4", vert: "#0b7f50", ciel: "#8fd3f4", noir: "#111111", blanc: "#ffffff" };
export const NOIR = "#111111";
export const encreDe = (fond) => (["bleu", "vert", "noir"].includes(fond) ? "#ffffff" : NOIR);
/** Panier qui se détache de chaque aplat. */
export const PANIER = { lilas: "rose", jaune: "rouge", orange: "lilas", bleu: "jaune", rose: "bleu", vert: "jaune", ciel: "rouge", noir: "lilas", blanc: "lilas" };

const NS = "http://www.w3.org/2000/svg";
export function el(balise, attributs = {}, parent = document.body) {
  const e = balise.startsWith("svg:") ? document.createElementNS(NS, balise.slice(4)) : document.createElement(balise);
  for (const [k, v] of Object.entries(attributs)) {
    if (k === "style") Object.assign(e.style, v);
    else if (k === "texte") e.innerText = v;
    else e.setAttribute(k, v);
  }
  parent?.append(e);
  return e;
}
export const px = (n) => `${n}px`;

const enAttente = [];
const attendre = (promesse) => enAttente.push(promesse);
/** À attendre avant la photo : tous les objets peints, toutes les images décodées. */
export async function pret() {
  for (let i = 0; i < enAttente.length; i++) await enAttente[i];
  await Promise.all([...document.images].map((i) => i.decode()));
}
/** À attendre avant de mesurer un texte. */
export const policePrete = () => Promise.all([400, 500, 700, 800].map((g) => document.fonts.load(`${g} 20px archivo`)));

/** Titre à la plus grande taille qui tient dans `l` × `h` ; les retours à la ligne sont ceux du post. */
export function titre(texte, { x, y, l, h = Infinity, max = 400, couleur = NOIR, bas = false, parent }) {
  const e = el("div", { class: "titre abs", texte, style: { left: px(x), color: couleur, fontSize: "100px" } }, parent);
  // Les mots sans jambage laissent du vide sous la dernière ligne : l'interligne serré suffit, rien à retirer.
  const corps = Math.min(max, (100 * l) / e.offsetWidth, (100 * h) / e.offsetHeight);
  e.style.fontSize = px(Math.floor(corps));
  e.style.top = px(bas ? y - e.offsetHeight : y);
  return e;
}
export function texte(contenu, { x, y, l, corps = 40, couleur = NOIR, bas = false, fort = false, parent, droite = false }) {
  const e = el("div", { class: `texte abs${fort ? " fort" : ""}`, texte: contenu, style: { left: px(x), width: px(l), fontSize: px(corps), color: couleur, textAlign: droite ? "right" : "" } }, parent);
  e.style.top = px(bas ? y - e.offsetHeight : y);
  return e;
}
export const finDe = (e) => e.offsetTop + e.offsetHeight;

/** Logo horizontal, `h` : hauteur du panier. */
export const logo = ({ x, y, h, clair = false, parent }) => el("img", { src: `/public/logo/alarobia-noir${clair ? "-fond-sombre" : ""}.svg`, class: "abs", style: { left: px(x), top: px(y), height: px(h) } }, parent);
export const LOGO_RATIO = 727 / 208;

const regle = document.createElement("canvas").getContext("2d");
function mesurer(mot, police) {
  regle.font = policeCanevas(police, 100);
  const m = regle.measureText(mot);
  return { largeur: m.width / 100, montee: m.actualBoundingBoxAscent / 100, descente: m.actualBoundingBoxDescent / 100, capitale: regle.measureText("H").actualBoundingBoxAscent / 100 };
}
/** Réglages d'un post de l'ancien outil ({ texte, police, encre, taille, x, y }) : traduits en calques du moteur. */
async function anciensCalques(vue, cle, face) {
  if (!vue.texte) return [];
  await chargerPolices([policeDuMoteur(vue.police)], `H${vue.texte}`);
  return calquesTexte(vue, geometrie({ ...vueDe(cle, face), modele: TOUS_OBJETS[cle].modele, face: vue.face ?? "front" }), mesurer, COLORS);
}

export function rapportObjet(vue) {
  if (typeof vue === "string") return 1;
  const cle = cleObjet(vue.objet ?? "tasse", objets);
  const { width, height } = vue.objet in objets.OBJETS ? dimensionsCreation(cle) : { width: vueDe(cle).dimensions[0], height: vueDe(cle).dimensions[1] };
  return height / width;
}

/**
 * Un objet détouré, peint par le moteur à sa taille finale. `vue` : { objet, idee, nom, couleur, face } ou bien
 * { objet, calques } ; ou les réglages d'un ancien post ; ou l'adresse d'une image du dépôt.
 * `x`, `y` : centre de l'objet. `l` : largeur.
 */
export function objet(vue, { x, y, l, angle = 0, z = 1, parent }) {
  const h = l * rapportObjet(vue);
  const place = { left: px(x - l / 2), top: px(y - h / 2), width: px(l), height: px(h), transform: `rotate(${angle}deg)`, zIndex: z };
  if (typeof vue === "string") return el("img", { src: `/${vue}`, class: "abs", style: { ...place, objectFit: "contain" } }, parent);
  const toile = el("canvas", { class: "abs", style: place }, parent);
  attendre(
    (async () => {
      const cle = cleObjet(vue.objet ?? "tasse", objets);
      const face = ["dos", "back"].includes(vue.face) ? "dos" : "devant";
      const creation = vue.idee ?? { calques: vue.calques ?? (await anciensCalques(vue, cle, face)), broderie: vue.broderie };
      const peint = await peindre(toile, { objet: cle, creation, nom: vue.nom ?? "Miora", couleur: vue.couleur, face }, { largeur: Math.round(l), densite: 2 });
      if (!peint) throw new Error(`Objet non peint : ${JSON.stringify(vue)}`);
    })(),
  );
  return toile;
}

/** Une création seule, sans objet : illustration, écusson. `x`, `y` : centre ; `l` : côté du carré. */
export function dessinSeul(creation, { x, y, l, angle = 0, nom = "Miora", z = 1, parent }) {
  const toile = el("canvas", { class: "abs", style: { left: px(x - l / 2), top: px(y - l / 2), width: px(l), height: px(l), transform: `rotate(${angle}deg)`, zIndex: z } }, parent);
  attendre(peindreSeule(toile, { creation, nom }, { largeur: Math.round(l), densite: 2 }));
  return toile;
}

/** Largeur d'un objet dans le panier, en part de celle d'un T-shirt : les proportions du site, pas celles du réel. */
const ENCOMBREMENT = { tshirt: 1, body: 0.72, tote: 0.72, coussin: 0.86, casquette: 0.8, tasse: 0.66, gourde: 0.28, coque: 0.36, portecles: 0.5, magique: 0.66 };
/** Centres des objets dans le panier, en % de sa largeur et de sa hauteur, du fond vers l'avant ; 4e valeur : échelle. */
const PLACES = {
  1: [[50, 14, -5, 1.1]],
  2: [[33, 12, -9, 1], [68, 16, 8, 1]],
  3: [[50, -4, 3, 0.95], [23, 17, -10, 0.95], [77, 17, 9, 0.95]],
  4: [[33, -2, -6, 0.9], [66, -1, 7, 0.9], [19, 25, -11, 0.85], [80, 25, 10, 0.85]],
  5: [[50, -4, 3, 0.9], [18, 10, -9, 0.9], [82, 8, 9, 0.9], [37, 26, -4, 0.78], [68, 28, 6, 0.78]],
};
let numero = 0;
/** Le harona. `x` : milieu ; `y` : bas du panier ; `l` : largeur ; `vues` : ce qu'on met dedans ; `mot` : sur sa face. */
export function harona({ x, y, l, coloris = "lilas", mot, encre = NOIR, vues = [], z = 1, parent }) {
  const { largeur: L, hauteur: H } = CADRE_HARONA;
  const h = (l * H) / L;
  const boite = el("div", { class: "abs", style: { left: px(x - l / 2), top: px(y - h), width: px(l), height: px(h), zIndex: z, isolation: "isolate" } }, parent);
  const couleurs = COLORIS_HARONA[coloris];
  const coupe = `anse-${numero++}`;
  const couche = (parties, zIndex, devant) => {
    const s = el("svg:svg", { viewBox: `${CADRE_HARONA.x} ${CADRE_HARONA.y} ${L} ${H}`, class: "abs", style: { inset: 0, width: "100%", height: "100%", zIndex, overflow: "visible" } }, boite);
    if (devant) el("svg:rect", { x: 0, y: 93, width: 260, height: 68 }, el("svg:clipPath", { id: coupe }, s));
    for (const p of parties) el("svg:path", { d: TRACES_HARONA[p], fill: couleurs[p], "fill-rule": "evenodd", ...(devant && p === "anse" ? { "clip-path": `url(#${coupe})` } : {}) }, s);
  };
  couche(["anse"], 1, false);
  vues.forEach((vue, i) => {
    const [cx, cy, angle, echelle] = PLACES[Math.min(vues.length, 5)][i % 5];
    objet(vue, { x: (l * cx) / 100, y: (h * cy) / 100, l: l * 0.46 * echelle * (ENCOMBREMENT[vue.objet] ?? 0.8), angle, z: 2 + i, parent: boite });
  });
  couche(["lisiere", "corps", "losanges", "anse"], 20, true);
  if (mot) {
    const [bl, bh] = [l * 0.52, h * 0.21];
    const { largeur, corps } = remplir(mot, bl, bh);
    el("div", { texte: mot, style: { position: "absolute", left: "24%", top: "62%", width: "52%", height: "21%", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 21, fontWeight: 800, fontStretch: `${largeur}%`, fontSize: px(corps), letterSpacing: "-.035em", lineHeight: 1, whiteSpace: "nowrap", color: encre } }, boite);
  }
  return boite;
}
