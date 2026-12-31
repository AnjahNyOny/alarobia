// Fabrique les images des créations montrées sur le site (public/creations/*.webp) avec le moteur du site lui-même.
//
//   node scripts/creations.mjs                    → toutes les images de la liste
//   node scripts/creations.mjs tshirt gourde      → seulement celles dont le nom contient un de ces mots
//   PLANCHE=/tmp/planche.png node scripts/…       → écrit aussi une planche de contrôle de toutes les images
//
// À relancer après un changement de la liste (src/lib/creations/images.ts), d'une création, du moteur ou d'une photo de
// public/objets. La liste dit tout : ajouter une ligne, relancer, et donnees.test.ts vérifie que le fichier est là.
// Les modules TypeScript de src/lib/creations sont servis tels quels à une page de Chromium (Playwright), types
// retirés par Node (22.13 ou plus). Demande un accès à fonts.googleapis.com et fonts.gstatic.com.

import { createServer } from "node:http";
import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const RACINE = fileURLToPath(new URL("..", import.meta.url));
const SORTIE = join(RACINE, "public/creations");
const filtres = process.argv.slice(2);

const PAGE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>
@font-face{font-family:archivo;src:url(/archivo.woff2) format("woff2");font-weight:400 800;font-stretch:68% 100%}
:root{--font-archivo:archivo}
</style></head><body></body></html>`;

const serveur = createServer(async (requete, reponse) => {
  const chemin = normalize(decodeURIComponent(new URL(requete.url, "http://localhost").pathname));
  const envoyer = (type, corps) => reponse.writeHead(200, { "Content-Type": type }).end(corps);
  try {
    if (chemin === "/") return envoyer("text/html", PAGE);
    if (chemin === "/archivo.woff2") return envoyer("font/woff2", await readFile(join(RACINE, "src/app/fonts/archivo-latin.woff2")));
    if (chemin.startsWith("/objets/")) return envoyer("image/webp", await readFile(join(RACINE, "public", chemin)));
    // Les modules s'importent sans extension (« ./objets »), comme partout dans le site.
    if (chemin.startsWith("/creations/")) return envoyer("text/javascript", stripTypeScriptTypes(await readFile(join(RACINE, "src/lib", `${chemin}.ts`), "utf8")));
  } catch (erreur) {
    console.error(chemin, erreur.message);
  }
  reponse.writeHead(404).end();
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));

const navigateur = await chromium.launch({ channel: "chrome" });
try {
  const page = await navigateur.newPage();
  page.on("pageerror", (erreur) => console.error("Page :", erreur.message));
  await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
  const liste = await page.evaluate(async () => {
    const { IMAGES_CREATIONS, imageCreation, dimensionsCreation } = await import("/creations/images");
    return IMAGES_CREATIONS.map((i) => ({ ...i, fichier: imageCreation(i.objet, i.creation, i.nom, i.couleur, i.imprime).split("/").pop(), ...dimensionsCreation(i.objet) }));
  });

  await mkdir(SORTIE, { recursive: true });
  let total = 0;
  for (const image of liste.filter((i) => !filtres.length || filtres.some((f) => i.fichier.includes(f)))) {
    const png = await page.evaluate(async ({ objet, creation: cle, nom, couleur, imprime, width }) => {
      const [{ peindre, peindreSeule }, { CREATIONS }] = await Promise.all([import("/creations/moteur"), import("/creations/creations")]);
      const creation = imprime ? { ...CREATIONS[cle], broderie: false } : cle;
      const canvas = document.createElement("canvas");
      const sortie = { largeur: width };
      await (objet ? peindre(canvas, { objet, creation, nom, couleur }, sortie) : peindreSeule(canvas, { creation, nom }, sortie));
      return canvas.toDataURL("image/png").split(",")[1];
    }, image);
    // smartSubsample : les aplats de couleur vive gardent un bord net malgré la compression.
    const webp = await sharp(Buffer.from(png, "base64")).webp({ quality: 82, alphaQuality: 90, smartSubsample: true, effort: 6 }).toBuffer();
    await writeFile(join(SORTIE, image.fichier), webp);
    total += webp.length;
    console.log(`${image.fichier.padEnd(44)} ${image.width} × ${image.height}  ${Math.round(webp.length / 1024)} ko`);
  }
  console.log(`Total : ${Math.round(total / 1024)} ko`);

  // Images qui ne sont plus dans la liste.
  const attendus = new Set(liste.map((i) => i.fichier));
  for (const nom of await readdir(SORTIE)) {
    if (nom.endsWith(".webp") && !attendus.has(nom)) {
      await rm(join(SORTIE, nom));
      console.log(`Supprimée : ${nom}`);
    }
  }

  if (process.env.PLANCHE) {
    const [colonnes, case_] = [7, 300];
    const vignettes = await Promise.all(
      liste.map(async ({ fichier }, i) => ({
        input: await sharp(join(SORTIE, fichier)).resize(case_ - 20, case_ - 20, { fit: "contain", background: "#0000" }).png().toBuffer(),
        left: (i % colonnes) * case_ + 10,
        top: Math.floor(i / colonnes) * case_ + 10,
      })),
    );
    await sharp({ create: { width: colonnes * case_, height: Math.ceil(liste.length / colonnes) * case_, channels: 3, background: "#d9d9d9" } })
      .composite(vignettes)
      .png()
      .toFile(process.env.PLANCHE);
  }
} finally {
  await navigateur.close();
  serveur.close();
}
