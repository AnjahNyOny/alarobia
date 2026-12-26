// Images de marque des réseaux : photo de profil, couvertures, stories à la une. Lancé par scripts/marque-reseaux.mjs.
import { dessinSeul, el, encreDe, finDe, FONDS, harona, logo, LOGO_RATIO, objet, PANIER, policePrete, pret, px, texte, titre } from "./dessin.js";

const PHRASE = "Votre prénom, votre photo ou votre phrase,\nsur l’objet que vous choisissez.";
const PANIER_PLEIN = [
  { objet: "gourde", idee: "debout2", couleur: "#FFD0E4" },
  { objet: "tote", idee: "letchi" },
  { objet: "coussin", idee: "tiako" },
  { objet: "tasse", idee: "photo" },
  { objet: "casquette", idee: "royal", couleur: "#FFC933" },
];
const ETAL = [
  { objet: "tshirt", idee: "taxi", part: 1.12, angle: -4 },
  { objet: "gourde", idee: "debout", couleur: "#B9A8F6", nom: "Hery", part: 0.36, angle: 5 },
  { objet: "coussin", idee: "tresse", part: 0.95, angle: -3 },
  { objet: "tasse", idee: "tiako", part: 0.8, angle: 3 },
  { objet: "tshirt", idee: "nosybe", part: 1.12, angle: 4 },
  { objet: "tote", idee: "orchidee", couleur: "#0E8F5B", part: 0.74, angle: -5 },
  { objet: "casquette", idee: "royal", nom: "Dada", couleur: "#FFC933", part: 0.95, angle: 3 },
  { objet: "tshirt", idee: "dada", part: 1.12, angle: -4 },
];

const MODELES = {
  // Le réseau coupe la photo en rond : le panier tient dans le cercle, avec de l'air autour de l'anse.
  profil({ fond, version, W }) {
    document.body.style.background = FONDS[fond];
    const l = W * 0.66;
    el("img", { src: `/public/logo/symbole-${version}.svg`, class: "abs", style: { width: px(l), left: px((W - l) / 2), top: px((W - (l * 208) / 202) / 2 - W * 0.025) } });
  },

  // Une illustration du site par sujet, lisible à la taille d'une pastille.
  une({ fond, sujet, W }) {
    document.body.style.background = FONDS[fond];
    const c = { x: W / 2, y: W / 2 };
    const seul = (dessin, l) => dessinSeul({ calques: [{ type: "dessin", dessin, taille: 100, x: 50, y: 50 }] }, { ...c, l: W * l });
    if (sujet === "livraison") seul("taxi", 0.54);
    if (sujet === "questions") seul("maki", 0.52);
    if (sujet === "nouveautes") seul("letchi", 0.56);
    if (sujet === "paiement") harona({ x: c.x, y: W * 0.76, l: W * 0.54, coloris: PANIER[fond], mot: "Ar", encre: "#111111" });
    if (sujet === "personnaliser") objet({ objet: "tshirt", idee: "equipe", nom: "Vous" }, { x: c.x, y: c.y, l: W * 0.66 });
  },

  /** Le harona rempli à droite, le titre à gauche. */
  harona({ W, H, sur, evite }) {
    const fond = "orange";
    document.body.style.background = FONDS[fond];
    const bandeau = W / H > 4;
    // Un coin caché par la photo de profil, en haut ou en bas à gauche.
    const gauche = evite?.y === 0 ? evite.w : sur.x + sur.w * 0.02;
    const bas = evite && evite.y > 0 ? Math.min(sur.y + sur.h, evite.y) : sur.y + sur.h;
    const h = bandeau ? H * 2.1 : Math.min(sur.h * 1.15, H * 0.9);
    const l = (h * 202) / 208;
    const droite = sur.x + sur.w - l * (bandeau ? 0.62 : 0.56);
    harona({ x: droite, y: bandeau ? H * 1.75 : Math.min(H + h * 0.12, sur.y + sur.h + h * 0.3), l, coloris: PANIER[fond], mot: bandeau ? undefined : "Miora", vues: PANIER_PLEIN });
    const place = droite - l * 0.56 - gauche;
    const t = titre(bandeau ? "Remplissez votre harona." : "Remplissez\nvotre harona.", { x: gauche, y: sur.y + (bandeau ? 26 : 12), l: place, h: (bas - sur.y) * (bandeau ? 0.62 : 0.66) });
    if (!bandeau) texte(PHRASE, { x: gauche, y: finDe(t) + sur.h * 0.055, l: place, corps: Math.max(22, sur.h * 0.054) });
    else texte("Votre prénom, votre photo ou votre phrase, sur l’objet.", { x: gauche, y: finDe(t) + 12, l: place, corps: 22 });
  },

  /** Les objets rangés comme sur un étal, d'un bord à l'autre. */
  etal({ W, H, sur, evite }) {
    const fond = "lilas";
    document.body.style.background = FONDS[fond];
    const bandeau = W / H > 4;
    const unite = bandeau ? H * 1.02 : sur.h * 0.5;
    const milieu = bandeau ? H * 0.56 : sur.y + sur.h * 0.7;
    const depart = evite?.y === 0 ? evite.w : 0;
    const centre = (depart + W) / 2;
    const total = ETAL.reduce((s, o) => s + o.part * unite * 0.94, 0);
    const poser = (x0) => ETAL.reduce((x, o, i) => (objet(o, { x: x + (o.part * unite * 0.94) / 2, y: milieu + (i % 2 ? unite * 0.05 : -unite * 0.03), l: o.part * unite, angle: o.angle, z: 1 + (i % 2) }), x + o.part * unite * 0.94), x0);
    if (bandeau) return poser(depart + 6);
    for (let x = centre - total / 2 - total; x < W; x += total) if (x + total > 0) poser(x);
    const lh = sur.h * 0.2;
    logo({ x: centre - (lh * LOGO_RATIO) / 2, y: sur.y + sur.h * 0.05, h: lh });
  },
};

export default async function dessiner(spec) {
  await policePrete();
  document.body.style.color = encreDe(spec.fond);
  MODELES[spec.modele](spec);
  await pret();
}
