// Page de Chromium où le moteur des créations du site est disponible : les images de marque (scripts/marque-reseaux.mjs)
// et les posts (fabriquer.mjs) y dessinent leurs objets, sans serveur Next ni base de données.
//
// Les modules TypeScript de src/lib/creations sont servis tels quels, types retirés par Node (22.13 ou plus). Les
// écritures viennent de Google Fonts, comme sur le site : il faut Internet.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

export const RACINE = fileURLToPath(new URL("../..", import.meta.url));
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".woff2": "font/woff2" };
/** Dossiers du dépôt que la page peut lire : rien d'autre n'est servi. */
const SERVIS = ["public/", "docs/reseaux/", "docs/marque/", "scripts/reseaux/", "src/app/fonts/"];

const COQUILLE = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>
@font-face{font-family:archivo;src:url(/src/app/fonts/archivo-latin.woff2) format("woff2");font-weight:400 800;font-stretch:68% 100%}
:root{--font-archivo:archivo}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:100%;height:100%;overflow:hidden}
body{position:relative;font-family:archivo;color:#111;-webkit-font-smoothing:antialiased}
.abs{position:absolute}
.titre{font-weight:800;font-stretch:80%;letter-spacing:-.035em;line-height:.9;white-space:nowrap}
.texte{font-weight:500;line-height:1.28;letter-spacing:-.005em;text-wrap:pretty}
.fort{font-weight:700}
svg,img,canvas{display:block}
</style></head><body></body></html>`;

async function repondre(url) {
  const chemin = normalize(decodeURIComponent(new URL(url, "http://localhost").pathname));
  if (chemin === "/") return ["text/html", COQUILLE];
  // Les modules du site s'importent sans extension (« ./objets »).
  if (/^\/(creations\/[\w-]+|colors)$/.test(chemin)) return ["text/javascript", stripTypeScriptTypes(await readFile(join(RACINE, "src/lib", `${chemin}.ts`), "utf8"))];
  const fichier = chemin.startsWith("/objets/") ? `public${chemin}` : chemin.slice(1);
  if (!SERVIS.some((d) => fichier.startsWith(d)) || !TYPES[extname(fichier)]) throw new Error("chemin refusé");
  return [TYPES[extname(fichier)], await readFile(join(RACINE, fichier))];
}

/**
 * Ouvre l'atelier. `dessiner(module, spec, { W, H })` appelle la fonction par défaut de `scripts/reseaux/<module>` dans une
 * page neuve et rend le PNG. Un dessin qui échoue rejette : jamais d'image à moitié peinte.
 */
export async function ouvrir() {
  const serveur = createServer(async (requete, reponse) => {
    try {
      const [type, corps] = await repondre(requete.url);
      reponse.writeHead(200, { "Content-Type": type, "Cache-Control": "max-age=600" }).end(corps);
    } catch {
      reponse.writeHead(404).end();
    }
  });
  await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
  const navigateur = await chromium.launch({ channel: "chrome" });
  const contexte = await navigateur.newContext({ deviceScaleFactor: 1 });
  return {
    async dessiner(module, spec, { W, H }) {
      const page = await contexte.newPage();
      try {
        await page.setViewportSize({ width: W, height: H });
        await page.goto(`http://127.0.0.1:${serveur.address().port}/`);
        await page.evaluate(async ([m, s]) => (await import(`/scripts/reseaux/${m}`)).default(s), [module, { ...spec, W, H }]);
        return await page.screenshot({ type: "png" });
      } finally {
        await page.close();
      }
    },
    async fermer() {
      await navigateur.close();
      serveur.close();
    },
  };
}

/** Exécute des travaux par petits groupes : trois pages à la fois, la machine en fait tourner d'autres. */
export async function parGroupes(travaux, faire, n = 3) {
  const file = [...travaux.entries()];
  const sorties = [];
  await Promise.all(
    Array.from({ length: n }, async () => {
      for (let suivant = file.shift(); suivant; suivant = file.shift()) sorties[suivant[0]] = await faire(suivant[1], suivant[0]);
    }),
  );
  return sorties;
}
