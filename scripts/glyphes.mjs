// Fabrique les tables de contours des lettres (src/lib/etabli/glyphes/*.json) qui servent à mesurer la surface de fil
// d'une broderie, donc son prix, sans canevas ni police : même nombre dans le navigateur et sur le serveur.
//
//   mkdir -p /tmp/glyphes && npm install --prefix /tmp/glyphes opentype.js harfbuzzjs
//   OUTILS=/tmp/glyphes/node_modules node scripts/glyphes.mjs            → les seize polices
//   OUTILS=… node scripts/glyphes.mjs bd ronde                           → seulement celles-là
//
// À relancer après un changement de polices.ts. opentype.js (contours) et harfbuzzjs (approches) ne servent qu'ici : ils ne
// sont pas des dépendances du projet.
// Demande un accès à fonts.googleapis.com, qui donne des fichiers ttf complets à qui ne se présente pas comme un
// navigateur récent. « Enseigne » est l'Archivo du site à la place que lui donne policeCanevas : graisse 800, largeur 75 %.
//
// Format d'une table, en millièmes du corps, ordonnée vers le bas comme sur un canevas :
//   contours : tracés fermés, déjà découpés en segments. Un tracé est une suite de déplacements (x, y) depuis son premier
//              point, écrits comme dans les « source maps » : base 64, cinq bits par signe, signe du nombre en bit de poids faible.
//   glyphes  : par caractère, [chasse, contour, x, y, contour, x, y, …]. Les contours communs (e, é, è…) sont écrits une fois.
//   finales  : dans les écritures liées, les lettres qui changent de forme seules ou en fin de mot ; même écriture.
//   approches: écart ajouté entre deux lettres (« AV »), ligatures comprises (« fi ») : une ligne par première lettre, un
//              nombre par seconde lettre, de l'espace au tilde. Une lettre accentuée suit sa lettre de base.
// Changer ces fichiers peut changer un prix de broderie : relancer ensuite fil.test.ts.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const { OUTILS } = process.env;
if (!OUTILS) throw new Error("OUTILS : dossier où sont opentype.js et harfbuzzjs (voir l'en-tête)");
const opentype = createRequire(import.meta.url)(join(OUTILS, "opentype.js"));
const hb = await import(pathToFileURL(join(OUTILS, "harfbuzzjs/dist/index.mjs")));

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const SORTIE = join(RACINE, "src/lib/etabli/glyphes");
const source = stripTypeScriptTypes(await readFile(join(RACINE, "src/lib/creations/polices.ts"), "utf8"));
const { POLICES } = await import(`data:text/javascript,${encodeURIComponent(source)}`);

const plage = (de, a) => Array.from({ length: a - de + 1 }, (_, i) => String.fromCodePoint(de + i));
const CARACTERES = [...plage(0x20, 0x7e), ...plage(0xa1, 0xac), ...plage(0xae, 0x17f), ..."–—‘’‚“”„†‡•…‰′″‹›€™−ȘșȚț"];

/** Écarts tolérés entre une courbe et ses segments, en millièmes du corps : le premier qui tient dans le poids voulu, sinon le dernier. */
const TOLERANCES = [1.5, 2, 3, 4, 5];
const POIDS = 25 * 1024;
const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

function nombre(n) {
  let reste = n < 0 ? (-n << 1) | 1 : n << 1;
  let ecrit = "";
  do {
    const cinq = reste & 31;
    reste >>= 5;
    ecrit += BASE64[reste ? cinq | 32 : cinq];
  } while (reste);
  return ecrit;
}

/** Retire les points à moins de `ecart` de la ligne qui les remplace (Ramer, Douglas et Peucker). */
function simplifier(points, ecart) {
  const [[xa, ya], [xb, yb]] = [points[0], points.at(-1)];
  const longueur = Math.hypot(xb - xa, yb - ya);
  let [pire, distance] = [0, ecart];
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const d = longueur ? Math.abs((x - xa) * (yb - ya) - (y - ya) * (xb - xa)) / longueur : Math.hypot(x - xa, y - ya);
    if (d > distance) [pire, distance] = [i, d];
  }
  return pire ? [...simplifier(points.slice(0, pire + 1), ecart), ...simplifier(points.slice(pire), ecart).slice(1)] : [points[0], points.at(-1)];
}

/** Contours d'un glyphe en segments fins, en unités de la police (ordonnée vers le haut). */
function contours(glyphe, pas) {
  const tous = [];
  let points = [];
  const vers = (x, y) => points.push([x, y]);
  const courbe = (ecart, f) => {
    const n = Math.max(1, Math.ceil(Math.sqrt(ecart / pas)));
    for (let i = 1; i <= n; i++) vers(...f(i / n));
  };
  for (const c of glyphe.path.commands) {
    const [x0, y0] = points.at(-1) ?? [0, 0];
    if (c.type === "M") tous.push((points = [[c.x, c.y]]));
    else if (c.type === "L") vers(c.x, c.y);
    // Écart d'une courbe à sa corde découpée en n : dérivée seconde / 8 n².
    else if (c.type === "Q") courbe(Math.hypot(x0 - 2 * c.x1 + c.x, y0 - 2 * c.y1 + c.y) / 4, (t) => [melange([x0, c.x1, c.x], t), melange([y0, c.y1, c.y], t)]);
    else if (c.type === "C") courbe((Math.max(Math.hypot(x0 - 2 * c.x1 + c.x2, y0 - 2 * c.y1 + c.y2), Math.hypot(c.x1 - 2 * c.x2 + c.x, c.y1 - 2 * c.y2 + c.y)) * 3) / 4, (t) => [melange([x0, c.x1, c.x2, c.x], t), melange([y0, c.y1, c.y2, c.y], t)]);
  }
  return tous.filter((p) => p.length > 2);
}

/** Point d'une courbe de Bézier à `t`, sur un axe. */
function melange(points, t) {
  let p = points;
  while (p.length > 1) p = p.slice(1).map((v, i) => p[i] * (1 - t) + v * t);
  return p[0];
}

/** Lettres de fin de mot et approches de toutes les paires de lettres de base, telles que le navigateur les met en page. */
function miseEnPage(octets, police) {
  const fonte = new hb.Font(new hb.Face(new hb.Blob(octets)));
  const ligne = (texte, reglages) => {
    const tampon = new hb.Buffer();
    tampon.addText(texte);
    tampon.guessSegmentProperties();
    hb.shape(fonte, tampon, reglages);
    const chasses = tampon.getGlyphPositions().map((p) => p.xAdvance);
    return { glyphes: tampon.getGlyphInfos().map((g) => g.codepoint), chasse: chasses.reduce((n, c) => n + c, 0) };
  };
  const finales = new Map();
  for (const caractere of CARACTERES) {
    const ordinaire = police.charToGlyphIndex(caractere);
    const { glyphes } = ligne(caractere);
    if (ordinaire && glyphes.length === 1 && glyphes[0] !== ordinaire) finales.set(caractere, glyphes[0]);
  }
  // Un signe isolé qui change de forme n'est pas une écriture liée.
  if (!finales.has("a")) finales.clear();
  // Sans lettres de fin, les formes qui changent selon le contexte (Caveat alterne ses lettres) dépendent de plus d'une
  // voisine : laissées de côté.
  const reglages = finales.size ? [] : [hb.Feature.fromString("-calt")];
  const lettres = plage(0x20, 0x7e);
  const chasse = (i, finale) => police.glyphs.get((finale && finales.get(lettres[i])) || police.charToGlyphIndex(lettres[i])).advanceWidth;
  // Cette version de HarfBuzz ne lit pas la vieille table « kern » des polices sans GPOS (Permanent Marker).
  const paire = police.tables.gpos
    ? (i, j) => ligne(lettres[i] + lettres[j], reglages).chasse - chasse(i, !/[a-z]/i.test(lettres[j])) - chasse(j, true)
    : (i, j) => police.getKerningValue(police.charToGlyph(lettres[i]), police.charToGlyph(lettres[j]));
  return { finales, approches: lettres.map((_, i) => lettres.map((_, j) => nombre(Math.round((paire(i, j) * 1000) / police.unitsPerEm))).join("")) };
}

async function telecharger({ famille, graisse }, cle) {
  const axes = cle === "enseigne" ? `:wdth,wght@75,${graisse}` : graisse === 400 ? "" : `:wght@${graisse}`;
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${famille.replaceAll(" ", "+")}${axes}`, { headers: { "User-Agent": "curl/8" } })).text();
  const adresse = /url\((https:[^)]+\.ttf)\)/.exec(css)?.[1];
  if (!adresse) throw new Error(`${famille} : pas de fichier ttf dans la feuille de Google Fonts`);
  const octets = await (await fetch(adresse)).arrayBuffer();
  const police = opentype.parse(octets);
  return { police, ...miseEnPage(octets, police) };
}

function table({ police, finales, approches }, tolerance) {
  const echelle = 1000 / police.unitsPerEm;
  const connus = new Map();
  const ecrire = (index) => {
    const glyphe = police.glyphs.get(index);
    const lettre = [Math.round(glyphe.advanceWidth * echelle)];
    for (const points of contours(glyphe, 0.2 / echelle)) {
      // Arrondis depuis le premier point, et non depuis l'origine : le même contour décalé donne la même écriture.
      const [[x0, y0]] = points;
      const ronds = simplifier([...points, points[0]], tolerance / echelle).slice(0, -1).map(([x, y]) => [Math.round((x - x0) * echelle), Math.round((y0 - y) * echelle)]);
      let ecrit = "";
      ronds.forEach(([x, y], i) => {
        const [px, py] = ronds[i - 1] ?? [0, 0];
        if (x !== px || y !== py) ecrit += nombre(x - px) + nombre(y - py);
      });
      if (!connus.has(ecrit)) connus.set(ecrit, connus.size);
      lettre.push(connus.get(ecrit), Math.round(x0 * echelle), Math.round(-y0 * echelle));
    }
    return lettre;
  };
  const presents = CARACTERES.filter((c) => police.charToGlyphIndex(c));
  const glyphes = Object.fromEntries(presents.map((c) => [c, ecrire(police.charToGlyphIndex(c))]));
  const deFin = Object.fromEntries([...finales].map(([c, index]) => [c, ecrire(index)]));
  return { contours: [...connus.keys()], glyphes, finales: deFin, approches };
}

const demandees = process.argv.slice(2);
await mkdir(SORTIE, { recursive: true });
for (const [cle, police] of Object.entries(POLICES)) {
  if (demandees.length && !demandees.includes(cle)) continue;
  const fichier = await telecharger(police, cle);
  const essais = TOLERANCES.map((tolerance) => {
    const json = JSON.stringify(table(fichier, tolerance));
    return { tolerance, json, poids: gzipSync(json).length };
  });
  const { tolerance, json, poids } = essais.find((e) => e.poids <= POIDS) ?? essais.at(-1);
  const absents = CARACTERES.filter((c) => !fichier.police.charToGlyphIndex(c));
  await writeFile(join(SORTIE, `${cle}.json`), `${json}\n`);
  console.log(`${cle.padEnd(13)} ${(poids / 1024).toFixed(1).padStart(5)} ko compressé  écart ${tolerance}  ${fichier.finales.size} lettres de fin  absents : ${absents.join("") || "aucun"}`);
}
