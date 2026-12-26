// Images de la marque pour les réseaux sociaux : photos de profil, couvertures, couvertures de « stories à la une ».
// Le harona, les aplats et les objets sont ceux du site : le moteur des créations les dessine (scripts/reseaux/page.mjs).
//
//   node scripts/marque-reseaux.mjs                  → docs/marque/reseaux/*.png (tailles réelles)
//   node scripts/marque-reseaux.mjs profil facebook  → seulement les images dont le nom contient un de ces mots
//   PLANCHE=/tmp/planche.jpg node scripts/…          → écrit aussi une planche de contrôle

import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { ouvrir, parGroupes, RACINE } from "./reseaux/page.mjs";

const SORTIE = join(RACINE, "docs/marque/reseaux");
const filtres = process.argv.slice(2);

// `sur` : la zone vue sur tous les appareils. `evite` : le coin que recouvre la photo de profil.
const COUVERTURES = {
  facebook: { W: 1640, H: 856, sur: { x: 59, y: 116, w: 1522, h: 624 }, evite: { x: 0, y: 600, w: 440, h: 256 } },
  x: { W: 1500, H: 500, sur: { x: 40, y: 50, w: 1420, h: 400 }, evite: { x: 0, y: 330, w: 400, h: 170 } },
  youtube: { W: 2560, H: 1440, sur: { x: 507, y: 508, w: 1546, h: 423 } },
  linkedin: { W: 1128, H: 191, sur: { x: 24, y: 14, w: 1080, h: 163 }, evite: { x: 0, y: 0, w: 250, h: 191 } },
};
const carre = { W: 1080, H: 1080 };
const images = [
  ...[["orange", "couleur"], ["lilas", "noir"], ["jaune", "noir"], ["blanc", "couleur"]].map(([fond, version]) => ({ nom: `profil-${fond}`, modele: "profil", fond, version, ...carre })),
  ...["harona", "etal"].flatMap((modele) => Object.entries(COUVERTURES).map(([reseau, format]) => ({ nom: `couverture-${modele}-${reseau}`, modele, ...format }))),
  ...[["personnaliser", "bleu"], ["nouveautes", "rose"], ["livraison", "ciel"], ["paiement", "jaune"], ["questions", "vert"]].map(([sujet, fond]) => ({ nom: `une-${sujet}`, modele: "une", sujet, fond, ...carre })),
].filter((i) => !filtres.length || filtres.some((f) => i.nom.includes(f)));

await mkdir(SORTIE, { recursive: true });
const atelier = await ouvrir();
try {
  const faites = await parGroupes(images, async ({ nom, W, H, ...spec }) => {
    const png = await atelier.dessiner("marque.js", spec, { W, H });
    await writeFile(join(SORTIE, `${nom}.png`), png);
    console.log(nom, `${W} × ${H}`);
    return png;
  });
  if (process.env.PLANCHE) {
    const [l, h, colonnes] = [480, 260, 3];
    const vignettes = await Promise.all(faites.map(async (png, i) => ({ input: await sharp(png).resize(l - 12, h - 12, { fit: "contain", background: "#666" }).toBuffer(), left: (i % colonnes) * l + 6, top: Math.floor(i / colonnes) * h + 6 })));
    await sharp({ create: { width: l * colonnes, height: h * Math.ceil(faites.length / colonnes), channels: 3, background: "#666" } }).composite(vignettes).jpeg({ quality: 88 }).toFile(process.env.PLANCHE);
  }
} finally {
  await atelier.fermer();
}
