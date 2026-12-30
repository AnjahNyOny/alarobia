// Photos de L'établi et des fiches pour les objets de la collection « univers », à partir de docs/redesign/univers/detourees :
//   public/objets/<nom>.webp     fond transparent, 720 px de grand côté, 50 ko au plus (dimensions à reporter dans objets.ts)
//   public/products/<nom>.jpg    960 × 960, l'objet sur le fond clair des autres fiches, avec une ombre douce
//
//   node scripts/univers/objets.mjs [filtre…]
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const RACINE = fileURLToPath(new URL("../..", import.meta.url)), filtres = process.argv.slice(2);
const COTE = 720, FICHE = 960, FOND = "#f0efea", MAX = 50_000;

/** `source` : fichier de `detourees` ; `taille` : la photo ramenée à ces dimensions avant tout ; `objet` : cadre de l'objet sur la fiche, en pixels (absent : pas de fiche, une autre face la donne). */
const OBJETS = {
  "tshirt-ample": { source: "tshirt", objet: 700 },
  // Même largeur que le devant dans la source : la même réduction garde la même échelle.
  "tshirt-ample-dos": { source: "tshirt-dos" },
  "sweat-col-rond": { source: "col-rond", objet: 680 },
  bob: { source: "bob", objet: 620 },
  bonnet: { source: "bonnet", objet: 560 },
  gobelet: { source: "gobelet", objet: 700 },
  trousse: { source: "trousse", objet: 620 },
  // Même largeur que le devant, comme les dos des T-shirts.
  "sweat-col-rond-dos": { source: "col-rond-dos" },
  // Le T-shirt Kely a déjà sa fiche.
  "tshirt-enfant": { source: "enfant" },
  "tshirt-enfant-dos": { source: "enfant-dos" },
  // Photo envoyée par le propriétaire pour Kintana, détourée à part (fond clair, tissu crème) ; sa fiche est la photo d'origine.
  "polo-long": { source: "polo-long" },
  // Aplatie de 5 % : la feuille prend les proportions de l'affiche « pays-lucha », qui la remplit sans bande blanche.
  affiche: { source: "affiche", taille: [606, 814], objet: 700 },
  plaid: { source: "plaid", objet: 700 },
  "sous-verre": { source: "sous-verre", objet: 520 },
  badge: { source: "badge", objet: 480 },
  "tapis-bureau": { source: "tapis-bureau", objet: 780 },
};

/** La meilleure qualité qui tient dans `MAX` octets. */
async function sousLePlafond(encoder) {
  for (let qualite = 90; qualite >= 40; qualite -= 4) {
    const octets = await encoder(qualite);
    if (octets.length <= MAX) return { octets, qualite };
  }
  throw new Error(`plus de ${MAX} octets, même en qualité basse`);
}

async function ecrire(chemin, encoder) {
  const { octets, qualite } = await sousLePlafond(encoder), { width, height } = await sharp(octets).metadata();
  await writeFile(RACINE + chemin, octets);
  console.log(`${chemin.padEnd(40)} ${width} × ${height}  ${(octets.length / 1000).toFixed(1)} ko  qualité ${qualite}`);
}

/** L'objet au milieu de la fiche, un peu éclairci, sur son ombre : sa propre silhouette, floutée et descendue. */
async function fiche(source, cadre) {
  const objet = await sharp(source).resize(cadre, cadre, { fit: "inside" }).linear([1.06, 1.06, 1.06, 1], [0, 0, 0, 0]).png().toBuffer();
  const { width, height } = await sharp(objet).metadata();
  const left = Math.round((FICHE - width) / 2), top = Math.round((FICHE - height) / 2), raw = { width: FICHE, height: FICHE, channels: 1 };
  const vide = (channels, background) => sharp({ create: { width: FICHE, height: FICHE, channels, background } });
  const ombre = async (flou, force, descente) => {
    const posee = await vide(4, "#0000").composite([{ input: objet, left, top: top + descente }]).png().toBuffer();
    // Un traitement par étape : sharp range les siens dans son ordre à lui, et sauterait la couche d'opacité.
    const silhouette = await sharp(posee).extractChannel(3).raw().toBuffer();
    const floue = await sharp(silhouette, { raw }).blur(flou).extractChannel(0).raw().toBuffer();
    return { input: await vide(3, "#4a4438").joinChannel(floue.map((v) => Math.round(v * force)), { raw }).png().toBuffer() };
  };
  return vide(3, FOND).composite([await ombre(16, 0.2, 14), await ombre(3, 0.22, 3), { input: objet, left, top }]).png().toBuffer();
}

for (const [nom, { source, taille, objet }] of Object.entries(OBJETS)) {
  if (filtres.length && !filtres.some((f) => nom.includes(f))) continue;
  const photo = `${RACINE}docs/redesign/univers/detourees/${source}.webp`;
  const entree = taille ? await sharp(photo).resize(...taille, { fit: "fill" }).png().toBuffer() : photo;
  const reduite = await sharp(entree).resize(COTE, COTE, { fit: "inside" }).png().toBuffer();
  await ecrire(`public/objets/${nom}.webp`, (quality) => sharp(reduite).webp({ quality, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer());
  if (!objet) continue;
  const image = await fiche(entree, objet);
  await ecrire(`public/products/${nom}.jpg`, (quality) => sharp(image).jpeg({ quality, mozjpeg: true }).toBuffer());
}
