// Fabrique les images que L'établi charge pour les designs « univers » : le dessin sans les textes que le client change.
//   node scripts/univers/couches.mjs [filtre…]        demande Node 22.13 ou plus et un accès à Google Fonts
//   COMPLETS=/chemin node …                           écrit aussi le dessin complet, pour le comparer aux maquettes
// Par design, dans public/univers : <cle>.webp (800 px), <cle>-grand.webp (2400 px, fichier d'impression), les mêmes en
// <cle>-dessus si un élément passe devant les textes, <cle>-vignette.webp (avec son prénom d'exemple). Et usure.webp, le
// grain qui ronge l'encre des textes (moteur-univers.ts). À relancer après un changement de designs-*.js ou des boîtes.
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const RACINE = fileURLToPath(new URL("../..", import.meta.url)), ICI = fileURLToPath(new URL(".", import.meta.url));
const SORTIE = join(RACINE, "public/univers"), COMPLETS = process.env.COMPLETS, filtres = process.argv.slice(2);
const ECRAN = 800, GRAND = 2400, VIGNETTE = 176;
const serveur = createServer(async (q, r) => {
  const chemin = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname));
  try {
    if (chemin === "/") return r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0">');
    return r.writeHead(200, { "Content-Type": "text/javascript" }).end(await readFile(join(ICI, chemin)));
  } catch { r.writeHead(404).end(); }
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
await mkdir(SORTIE, { recursive: true });
if (COMPLETS) await mkdir(COMPLETS, { recursive: true });
const nav = await chromium.launch({ channel: "chrome" });
const ouvrir = async (options) => { const page = await nav.newPage(options); page.on("pageerror", (e) => console.error("Page :", e.message)); await page.goto(`http://127.0.0.1:${serveur.address().port}/`); return page; };

/** Le dessin, ou une de ses couches, en PNG transparent. */
async function peindre({ cle, L, H }, couche, echelle) {
  // La fenêtre prend la taille du dessin avant de peindre : agrandie après coup, Chrome répète les zones filtrées.
  const page = await ouvrir({ deviceScaleFactor: echelle, viewport: { width: L, height: H } });
  try {
    await page.evaluate(async ([cle, couche]) => {
      const { COLLECTION } = await import("/collection.js"), { ajuster } = await import("/outils.js"), d = COLLECTION[cle];
      const lien = document.createElement("link"); lien.rel = "stylesheet";
      lien.href = `https://fonts.googleapis.com/css2?${d.polices.map((p) => `family=${p.replaceAll(" ", "+")}`).join("&")}&display=block`;
      await new Promise((ok, non) => { lien.onload = ok; lien.onerror = () => non(new Error("polices")); document.head.append(lien); });
      document.body.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${d.L}" height="${d.H}" viewBox="0 0 ${d.L} ${d.H}" style="display:block">${d.dessin(couche)}</svg>`;
      await Promise.all([...document.querySelectorAll("text")].map(async (t) => { const c = getComputedStyle(t); const r = await document.fonts.load(`${c.fontStyle} ${c.fontWeight} 40px ${c.fontFamily}`, t.textContent); if (!r.length && t.textContent.trim()) throw new Error(`police absente : ${c.fontFamily} (${cle})`); }));
      await document.fonts.ready; ajuster(document);
    }, [cle, couche]);
    return await page.screenshot({ omitBackground: true });
  } finally { await page.close(); }
}

const ko = (n) => `${Math.round(n / 1024)} ko`;
/**
 * Aplats et bords nets : sans perte, c'est souvent plus léger que la compression des photos. Pour l'impression, toujours :
 * le bruit d'une compression avec perte, invisible à l'œil, quadruplait le PNG du vendeur, qui dépassait alors 4 Mo.
 */
const pourImprimer = (image) => image.webp({ lossless: true, effort: 6 }).toBuffer();
async function pourEcran(image) {
  const [avec, sans] = await Promise.all([image.clone().webp({ quality: 80, alphaQuality: 90, effort: 6, smartSubsample: true }).toBuffer(), image.clone().webp({ lossless: true, effort: 6 }).toBuffer()]);
  return sans.length < avec.length ? sans : avec;
}
async function ecrire(nom, octets) { await writeFile(join(SORTIE, nom), octets); return `${nom} ${ko(octets.length)}`; }

try {
  const page = await ouvrir();
  const liste = (await page.evaluate(async () => {
    const { COLLECTION } = await import("/collection.js"), { TEXTES_UNIVERS } = await import("/textes.js");
    return Object.entries(COLLECTION).map(([cle, { L, H }]) => { const t = TEXTES_UNIVERS[cle]; if (t?.L !== L || t.H !== H) throw new Error(`${cle} : proportions différentes dans textes.js`); return { cle, L, H, tissu: t.tissu, dessus: !!t.dessus }; });
  })).filter(({ cle }) => !filtres.length || filtres.some((x) => cle.includes(x)));
  await page.close();

  if (!filtres.length || filtres.includes("usure")) {
    // Le bruit des filtres des maquettes, en gris, sans couture : 400 unités de dessin, grain de `usure(…, 0.05)`.
    const p = await ouvrir({ viewport: { width: 400, height: 400 }, deviceScaleFactor: 1.5 });
    await p.evaluate(() => { document.body.innerHTML = '<svg width="400" height="400" style="display:block"><filter id="b" x="0" y="0" width="400" height="400" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".11" numOctaves="4" seed="8" stitchTiles="stitch"/><feColorMatrix values="0 0 0 1 0  0 0 0 1 0  0 0 0 1 0  0 0 0 0 1"/></filter><rect width="400" height="400" filter="url(#b)"/></svg>'; });
    console.log(await ecrire("usure.webp", await sharp(await p.screenshot()).grayscale().webp({ quality: 55, effort: 6 }).toBuffer()));
    await p.close();
  }
  for (const d of liste) {
    const faits = [];
    for (const [couche, nom] of [["dessous", d.cle], ...(d.dessus ? [["dessus", `${d.cle}-dessus`]] : [])]) {
      const png = await peindre(d, couche, GRAND / d.L);
      faits.push(await ecrire(`${nom}-grand.webp`, await pourImprimer(sharp(png))), await ecrire(`${nom}.webp`, await pourEcran(sharp(png).resize({ width: ECRAN, kernel: d.cle === "jeu-rpg" ? "nearest" : "lanczos3" }))));
    }
    const complet = await peindre(d, undefined, 2);
    if (COMPLETS) await writeFile(join(COMPLETS, `${d.cle}.png`), complet);
    const dedans = await sharp(complet).resize({ width: VIGNETTE - 16, height: VIGNETTE - 16, fit: "inside" }).toBuffer();
    faits.push(await ecrire(`${d.cle}-vignette.webp`, await sharp({ create: { width: VIGNETTE, height: VIGNETTE, channels: 3, background: d.tissu } }).composite([{ input: dedans }]).webp({ quality: 76, effort: 6 }).toBuffer()));
    console.log(faits.join(", "));
  }
} finally { await nav.close(); serveur.close(); }
