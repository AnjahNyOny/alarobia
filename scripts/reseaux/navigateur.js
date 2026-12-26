// Dessine une image de post dans la page de page.mjs. Lancé par fabriquer.mjs.
// Entrée : { format, W, H, modele, d (données de l'image), vues (objets et images par nom), pontAvant, sousTitre }.
// Un modèle = une fonction de M. Les deux formats (carrousel 1080 × 1350, video 1080 × 1920) partagent les modèles.
//
// Les règles de composition, tirées de l'identité « le harona qu'on remplit » :
// un aplat franc par image, un titre énorme, l'objet détouré en très grand, et rien d'autre. Pas de carte, pas d'ombre.

import { encreDe, el, finDe, FONDS, harona, logo, NOIR, objet, PANIER, policePrete, pret, px, rapportObjet, texte, titre } from "./dessin.js";

let S, W, H, V, L;

const vue = (nom) => {
  const v = S.vues[nom];
  if (!v) throw new Error(`« ${nom} » n'est ni dans « captures » ni dans « images »`);
  return v;
};
/** Fonds des posts d'avant le harona, dans la palette d'aujourd'hui. */
const ANCIENS_FONDS = { indigo: "bleu", laterite: "orange", raphia: "jaune", photo: "rose" };
/** Aplat et encre d'une image. `defaut` : celui du modèle. */
function fond(defaut) {
  const f = ANCIENS_FONDS[S.d.fond] ?? S.d.fond ?? defaut;
  if (!(f in FONDS)) throw new Error(`Fond inconnu : ${f} (${Object.keys(FONDS).join(", ")})`);
  document.body.style.background = FONDS[f];
  return { f, encre: encreDe(f) };
}
/** Petit logo, en haut à gauche ; pas en vidéo, où l'appli couvre cet endroit. */
function signature(encre) {
  if (!V) logo({ x: L.x, y: 62, h: 62, clair: encre !== NOIR });
}
const enTete = (t, encre, plus = {}) => titre(t, { x: L.x - 4, y: L.haut, l: L.l, h: L.hTitre, max: L.max, couleur: encre, ...plus });
/** Plus grande largeur d'un objet, penché de `angle` degrés, dans une place donnée. */
function tenir(v, l, h, angle = 0) {
  const [r, a] = [rapportObjet(v), (Math.abs(angle) * Math.PI) / 180];
  return Math.min(l, h / (r * Math.cos(a) + Math.sin(a)));
}

const M = {
  // Titre énorme, puis le harona qui sort du bas de l'image, rempli ou signé ; ou un seul objet.
  titre(d) {
    const { f, encre } = fond("orange");
    signature(encre);
    const t = enTete(d.titre, encre, { h: V ? 620 : 520 });
    let bas = finDe(t);
    if (d.texte) bas = finDe(texte(d.texte, { x: L.x, y: bas + 34, l: L.l * 0.86, corps: L.corps, couleur: encre }));
    const place = (V ? 1560 : H) - bas;
    if (d.objets || (!d.image && place > 340)) {
      // Les objets montent d'un cinquième de la hauteur au-dessus de l'anse ; le bas du panier sort un peu de l'image.
      const h = Math.min((W * 0.94 * 208) / 202, place / (V ? 1.24 : 1.13));
      harona({ x: W / 2, y: V ? 1560 : H + h * 0.1, l: (h * 202) / 208, coloris: d.panier ?? PANIER[f], mot: d.mot ?? (d.objets ? undefined : "alarobia"), vues: (d.objets ?? []).map(vue) });
    } else if (d.image) {
      const v = vue(d.image);
      const l = tenir(v, W * 0.98, place * 1.04);
      objet(v, { x: W / 2, y: bas + 24 + (l * rapportObjet(v)) / 2, l, angle: d.angle ?? -4 });
    }
  },

  // Un seul objet, très grand ; le nom et le prix en pied.
  produit(d) {
    const { encre } = fond("lilas");
    signature(encre);
    const t = d.titre ? enTete(d.titre, encre) : null;
    const pied = V ? 1470 : H - 76;
    // Les anciens posts mettaient le prix sur une étiquette.
    const prix = d.prix ?? (/\d/.test(d.etiquette?.texte ?? "") ? d.etiquette.texte : undefined);
    let hautPied = pied;
    if (d.texte) hautPied = texte(d.texte, { x: L.x, y: pied, l: prix ? L.l * 0.56 : L.l, corps: L.corps * 0.92, couleur: encre, bas: true }).offsetTop;
    if (prix) {
      const p = titre(prix, { x: 0, y: pied + 6, l: L.l * 0.42, max: 104, couleur: encre, bas: true });
      p.style.left = px(L.x + L.l - p.offsetWidth);
      hautPied = Math.min(hautPied, p.offsetTop);
    }
    const haut = t ? finDe(t) : L.haut;
    const v = vue(d.image);
    const angle = d.angle ?? -5;
    const l = tenir(v, W * 1.02, hautPied - haut - 24, angle);
    objet(v, { x: W / 2, y: (haut + hautPied) / 2 + 4, l, angle });
  },

  // Quatre objets (ou deux, ou trois) semés sur l'aplat, chacun avec sa légende facultative ; puis un texte ou des étapes.
  grille(d) {
    const { encre } = fond("blanc");
    signature(encre);
    const t = enTete(d.titre, encre, { h: V ? 360 : 270 });
    const suite = d.etapes ? d.etapes.map((e, i) => `${i + 1}. ${e}`).join("\n") : d.texte;
    const bas = suite ? texte(suite, { x: L.x, y: V ? 1470 : H - 70, l: L.l, corps: L.corps * 0.92, couleur: encre, bas: true }).offsetTop - 26 : V ? 1480 : H - 56;
    const [haut, rangs] = [finDe(t) + 26, Math.ceil(d.images.length / 2)];
    const [cl, ch] = [(W - 72) / 2, (bas - haut) / rangs];
    d.images.forEach((nom, i) => {
      const v = vue(nom);
      const legende = d.legendes?.[i];
      const [col, rang] = [i % 2, Math.floor(i / 2)];
      const h = ch - (legende ? 62 : 14);
      const l = tenir(v, cl * 0.96, h);
      const cx = 36 + cl * (col + 0.5);
      const y0 = haut + ch * rang;
      objet(v, { x: cx, y: y0 + h / 2, l, angle: [-4, 3, 3, -4][i % 4] });
      if (legende) {
        const e = texte(legende, { x: cx - cl / 2, y: y0 + h + 10, l: cl, corps: 34, couleur: encre, fort: true });
        e.style.textAlign = "center";
      }
    });
  },

  // Le même dessin, un nom chacun : deux rangées en quinconce qui débordent de chaque côté, tous les noms lisibles.
  rangee(d) {
    const { encre } = fond("bleu");
    signature(encre);
    const t = enTete(d.titre, encre);
    const bas = d.texte ? texte(d.texte, { x: L.x, y: V ? 1470 : H - 70, l: L.l, corps: L.corps, couleur: encre, bas: true }).offsetTop : V ? 1480 : H - 40;
    const haut = finDe(t);
    const dessus = Math.ceil(d.images.length / 2);
    const r = rapportObjet(vue(d.images[0]));
    const l = Math.min(W / ((dessus - 1) * 0.84 + 0.72), (bas - haut - 30) / (r * 1.78));
    d.images.forEach((nom, i) => {
      const [rang, k, n] = i < dessus ? [0, i, dessus] : [1, i - dessus, d.images.length - dessus];
      objet(vue(nom), { x: W / 2 + (k - (n - 1) / 2) * l * 0.84, y: haut + 20 + l * r * (0.5 + rang * 0.78), l, angle: (i % 2 ? 1 : -1) * 3, z: 1 + rang });
    });
  },

  // Lignes [libellé, détail, valeur] : tarifs, horaires, contenances.
  tableau(d) {
    const { encre } = fond("jaune");
    signature(encre);
    const t = enTete(d.titre, encre);
    const pied = d.pied ? texte(d.pied, { x: L.x, y: V ? 1470 : H - 70, l: L.l, corps: L.corps * 0.9, couleur: encre, bas: true }).offsetTop : V ? 1480 : H - 60;
    const haut = finDe(t) + 40;
    const h = Math.min(190, (pied - 34 - haut) / d.lignes.length);
    d.lignes.forEach(([a, b, c], i) => {
      const y = haut + i * h;
      el("div", { class: "abs", style: { left: px(L.x), top: px(y), width: px(L.l), height: "4px", background: encre } });
      const droite = titre(c, { x: 0, y: 0, l: L.l * 0.36, max: h * 0.5, couleur: encre });
      droite.style.left = px(L.x + L.l - droite.offsetWidth);
      droite.style.top = px(y + 4 + (h - droite.offsetHeight) / 2);
      const g = texte(a, { x: L.x, y: 0, l: L.l * 0.62, corps: 44, couleur: encre, fort: true });
      const s = b ? texte(b, { x: L.x, y: 0, l: L.l * 0.62, corps: 34, couleur: encre }) : null;
      const total = g.offsetHeight + (s?.offsetHeight ?? 0);
      g.style.top = px(y + 4 + (h - total) / 2);
      if (s) s.style.top = px(y + 4 + (h - total) / 2 + g.offsetHeight);
    });
  },

  // Fin : la phrase, le panier signé, l'adresse.
  fin(d) {
    const { f, encre } = fond("lilas");
    const t = enTete(d.titre, encre, V ? {} : { y: 84, h: 420 });
    let bas = finDe(t);
    if (d.texte) bas = finDe(texte(d.texte, { x: L.x, y: bas + 30, l: L.l * 0.9, corps: L.corps, couleur: encre }));
    const pied = V ? (S.sousTitre ? 1380 : 1470) : H - 70;
    const u = titre(d.site ?? "alarobia-shop.netlify.app", { x: L.x, y: pied, l: L.l, max: 74, couleur: encre, bas: true });
    const place = u.offsetTop - bas - 60;
    // Rempli, le panier a besoin d'air au-dessus de son anse.
    const vues = (d.objets ?? []).map(vue);
    const h = vues.length ? place / 1.24 : place;
    harona({ x: W / 2 - (V ? 40 : 0), y: u.offsetTop - 34, l: Math.min(W * 0.84, (h * 202) / 208), coloris: d.panier ?? PANIER[f], mot: d.mot ?? "alarobia", vues });
  },

  // Vidéo : l'objet au centre, une consigne au-dessus, et le champ du site où l'on tape le prénom.
  objet(d) {
    const { encre } = fond("rose");
    signature(encre);
    let bas = d.legende ? finDe(enTete(d.legende, encre, { h: 240 })) : L.haut;
    if (d.champ !== undefined) {
      const c = el("div", { class: "abs", style: { left: px(L.x), top: px(bas + 40), width: px(L.l), height: "124px", borderRadius: "62px", background: "#fff", border: `5px solid ${NOIR}`, display: "flex", alignItems: "center", padding: "0 48px" } });
      el("span", { class: "fort", texte: d.champ || d.vide || "Un prénom", style: { fontSize: "58px", color: d.champ ? NOIR : "#767676", whiteSpace: "pre" } }, c);
      el("span", { style: { width: "5px", height: "66px", background: NOIR, marginLeft: "6px" } }, c);
      bas = finDe(c);
    }
    const v = vue(d.image);
    const fin = V ? 1400 : H - 60;
    const l = tenir(v, W * 0.96, fin - bas - 50);
    objet(v, { x: W / 2 - (V ? 20 : 0), y: (bas + 40 + fin) / 2, l, angle: d.angle ?? 0 });
  },
};

/** Un objet à cheval sur deux images d'un carrousel : on glisse pour voir la suite. `cote` : bord de cette image-ci. */
function pont({ image, y = 60, largeur = 34, angle = -8 }, cote) {
  objet(vue(image), { x: cote === "droite" ? W : 0, y: (H * y) / 100, l: (W * largeur) / 100, angle, z: 5 });
}

/** Sous-titre incrusté, au-dessus de la légende de l'appli. */
function sousTitre(t) {
  // La voix lit la consigne déjà écrite en grand : inutile de l'écrire deux fois.
  const simple = (x) => String(x ?? "").replace(/\s+/g, " ").trim();
  if (!t || [S.d.legende, S.d.titre].some((x) => simple(x) === simple(t))) return;
  const e = el("div", { class: "abs", style: { left: "60px", right: "160px", bottom: "424px", zIndex: 9, display: "flex", justifyContent: "center" } });
  el("div", { class: "texte fort", texte: t, style: { fontSize: "44px", color: "#fff", background: NOIR, padding: "16px 30px", borderRadius: "28px", textAlign: "center", textWrap: "balance" } }, e);
}

export default async function dessiner(spec) {
  S = spec;
  ({ W, H } = spec);
  V = spec.format === "video";
  // Vidéo : zones sûres des Reels et de TikTok (220 px en haut, 420 en bas, 140 à droite).
  L = V ? { x: 70, l: W - 70 - 150, haut: 250, hTitre: 420, max: 250, corps: 50 } : { x: 64, l: W - 128, haut: 164, hTitre: 360, max: 260, corps: 40 };
  await policePrete();
  const modele = M[spec.modele];
  if (!modele) throw new Error(`Modèle inconnu : ${spec.modele} (${Object.keys(M).join(", ")})`);
  modele(spec.d);
  if (spec.d.pont) pont(spec.d.pont, "droite");
  if (spec.pontAvant) pont(spec.pontAvant, "gauche");
  sousTitre(spec.sousTitre);
  await pret();
}
