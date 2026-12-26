// node --test scripts/reseaux/placement.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { calqueImage, calquesTexte, cleObjet, geometrie, zoneDansCadre } from "./placement.mjs";

// Police fictive : chaque lettre fait la moitié du corps ; un « y » descend sous la ligne.
const mesurer = (texte) => ({ largeur: texte.length * 0.5, montee: 0.7, descente: texte.includes("y") ? 0.2 : 0, capitale: 0.7 });
const COULEURS = { laterite: "#b4401f", indigo: "#1f2547" };
const TASSE = geometrie({ modele: "mug", dimensions: [500, 450], zone: [0.07, 0.2, 0.58, 0.64] });
const texte = (capture, g = TASSE) => calquesTexte(capture, g, mesurer, COULEURS);
const proche = (a, b, ecart = 0.5) => assert.ok(Math.abs(a - b) <= ecart, `${a} loin de ${b}`);

/** Bords du bloc écrit, en % de la zone. */
function bords(calque, g) {
  const corps = (calque.taille / 100) * g.zone.h;
  const demi = ((mesurer(calque.texte).largeur * corps) / g.zone.l) * 50;
  return { gauche: calque.x - demi, droite: calque.x + demi, haut: calque.y - calque.taille / 2, bas: calque.y + calque.taille / 2 };
}

test("un texte centré tombe au milieu de l'ancienne zone de la tasse", () => {
  const [calque] = texte({ texte: "Neny", taille: 85 });
  // Tasse à 31,5 et large de 51,5 dans l'ancienne photo ; zone à 32,7, large de 33,6.
  proche(((calque.x / 100) * TASSE.zone.l + TASSE.zone.x) / 500, (32.7 + 16.8 - 31.5) / 51.5, 0.001);
});

test("le corps d'un post suit les réglages du 28/11, celui d'un morphing ceux du 30/11", () => {
  const corps = (g) => (texte({ texte: "Neny", taille: 85 }, g)[0].taille / 100) * g.zone.h;
  // Petit côté utile de la zone d'alors (marges de 5 %, puis de 1,5 %), tasse large de 500 pixels.
  proche(corps(TASSE), (0.08 + 0.26 * 0.85) * 0.9 * (28 / 47) * 450, 0.5);
  const morphing = geometrie({ modele: "mug", dimensions: [500, 450], zone: [0.07, 0.2, 0.58, 0.64], outil: "morphing" });
  proche(corps(morphing), (0.05 + 0.31 * 0.85) * 0.97 * (35.4 / 51.5) * 500, 0.5);
});

test("les noms de police et d'encre des posts sont traduits", () => {
  const [calque] = texte({ texte: "Hery", police: "classique", encre: "indigo" });
  assert.equal(calque.police, "affiche");
  assert.equal(calque.couleur, "#1f2547");
  assert.equal(texte({ texte: "Hery", encre: "#123456" })[0].couleur, "#123456");
});

test("un mot trop large est réduit pour tenir dans la zone d'aujourd'hui", () => {
  const [calque] = texte({ texte: "Andrianampoinimerina", taille: 100 });
  const { gauche, droite } = bords(calque, TASSE);
  assert.ok(gauche >= 0 && droite <= 100, `${gauche} à ${droite}`);
});

test("plusieurs mots passent à la ligne au lieu de rétrécir", () => {
  const calques = texte({ texte: "Joyeux anniversaire Neny", taille: 60 });
  assert.ok(calques.length > 1);
  assert.equal(calques.map((c) => c.texte).join(" "), "Joyeux anniversaire Neny");
  assert.ok(calques[1].y > calques[0].y);
});

test("aux quatre coins, rien ne sort de la zone", () => {
  for (const [x, y] of [[0, 0], [100, 0], [0, 100], [100, 100]]) {
    const b = bords(texte({ texte: "Miora", taille: 45, x, y })[0], TASSE);
    assert.ok(b.gauche >= -0.01 && b.droite <= 100.01 && b.haut >= -3 && b.bas <= 103, JSON.stringify(b));
  }
});

test("la ligne d'écriture ne saute pas quand une lettre à jambage arrive", () => {
  // Le moteur centre le dessin des lettres : la ligne d'écriture est à y + (montée - descente) / 2.
  const ligne = (mot) => {
    const [c] = texte({ texte: mot });
    const m = mesurer(mot);
    return c.y + ((m.montee - m.descente) / 2) * c.taille;
  };
  proche(ligne("Her"), ligne("Hery"), 0.001);
});

test("un texte vide ne donne aucun calque", () => {
  assert.deepEqual(texte({ texte: "  " }), []);
  assert.deepEqual(texte({}), []);
});

test("une image garde ses proportions et reste dans la zone", () => {
  const g = geometrie({ modele: "tshirt", dimensions: [631, 591], zone: [0.29, 0.2, 0.42, 0.62] });
  const calque = calqueImage({ source: "x.png", size: 9, x: 90, y: 10 }, g, 1);
  assert.equal(calque.decoupe, "libre");
  assert.ok(calque.x + calque.taille / 2 <= 100);
  assert.ok(calque.x > 60 && calque.y < 30);
});

test("un décor garde sa propre zone de réglage", () => {
  const cadre = { x: 32.8, y: 35.8, width: 48.7, height: 44.7 };
  const zone = zoneDansCadre([0.07, 0.2, 0.58, 0.64], cadre);
  [0.362, 0.447, 0.2825, 0.286].forEach((attendu, i) => proche(zone[i], attendu, 0.001));
  const g = geometrie({ modele: "mug", dimensions: [960, 960], zone, repere: [0.336, 0.44, 0.324, 0.27] });
  const [calque] = texte({ texte: "Neny" }, g);
  proche((calque.x / 100) * g.zone.l + g.zone.x, 0.498 * 960, 0.5);
});

test("les noms d'objet des posts et des scénarios sont reconnus", () => {
  const moteur = { TOUS_OBJETS: { tasse: {}, short: {} }, objetDuModele: (m) => ({ mug: "tasse", short: "short" })[m] ?? null };
  assert.equal(cleObjet("tasse", moteur), "tasse");
  assert.equal(cleObjet("mug", moteur), "tasse");
  assert.equal(cleObjet("shorts", moteur), "short");
  assert.throws(() => cleObjet("voiture", moteur), /Objet inconnu : voiture/);
});
