// Fabrique les images de la collection « univers » : dessin (designs*.js) → PNG transparent → photo d'objet.
//   node scripts/univers/fabriquer.mjs [filtre…]      demande Node 22.13 ou plus et un accès à Google Fonts
// Les photos d'objets viennent de detourer.mjs, à lancer avant.
//   SORTIE=/chemin node …                             autre dossier que docs/redesign/univers
import { createServer } from "node:http";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import sharp from "sharp";

const RACINE = fileURLToPath(new URL("../..", import.meta.url)), ICI = fileURLToPath(new URL(".", import.meta.url));
const SORTIE = process.env.SORTIE ?? join(RACINE, "docs/redesign/univers"), filtres = process.argv.slice(2);
const TYPES = { js: "text/javascript", webp: "image/webp", png: "image/png" };
const dessins = new Map();
const serveur = createServer(async (q, r) => {
  const chemin = normalize(decodeURIComponent(new URL(q.url, "http://x").pathname));
  try {
    if (chemin === "/") return r.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end('<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><body style="margin:0">');
    if (dessins.has(chemin)) return r.writeHead(200, { "Content-Type": "image/png" }).end(dessins.get(chemin));
    const fichier = chemin.startsWith("/objets/") ? join(RACINE, "public", chemin) : chemin.startsWith("/detourees/") ? join(RACINE, "docs/redesign/univers", chemin) : join(ICI, chemin);
    return r.writeHead(200, { "Content-Type": TYPES[chemin.split(".").pop()] }).end(await readFile(fichier));
  } catch { r.writeHead(404).end(); }
});
await new Promise((ok) => serveur.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${serveur.address().port}/`;
await mkdir(join(SORTIE, "dessins"), { recursive: true });
const nav = await chromium.launch({ channel: "chrome" });
try {
  const ouvrir = async (options) => { const page = await nav.newPage(options); page.on("pageerror", (e) => console.error("Page :", e.message)); await page.goto(base); return page; };
  const premiere = await ouvrir();
  const liste = (await premiere.evaluate(async () => { const { COLLECTION } = await import("/collection.js"); return Object.entries(COLLECTION).map(([cle, { L, H }]) => ({ cle, L, H })); })).filter(({ cle }) => !filtres.length || filtres.some((x) => cle.includes(x)));
  await premiere.close();
  const traiter = async ({ cle, L, H }) => {
    // La fenêtre prend la taille du dessin avant de peindre : agrandie après coup, Chrome répète les zones filtrées.
    const page = await ouvrir({ deviceScaleFactor: 2, viewport: { width: L, height: H } });
    await page.evaluate(async (cle) => {
      const { COLLECTION } = await import("/collection.js"), { ajuster } = await import("/outils.js"), d = COLLECTION[cle];
      const lien = document.createElement("link"); lien.rel = "stylesheet";
      lien.href = `https://fonts.googleapis.com/css2?${d.polices.map((p) => `family=${p.replaceAll(" ", "+")}`).join("&")}&display=block`;
      await new Promise((ok, non) => { lien.onload = ok; lien.onerror = () => non(new Error("polices")); document.head.append(lien); });
      document.body.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${d.L}" height="${d.H}" viewBox="0 0 ${d.L} ${d.H}" style="display:block">${d.dessin()}</svg>`;
      await Promise.all([...document.querySelectorAll("text")].map(async (t) => { const c = getComputedStyle(t); const r = await document.fonts.load(`${c.fontStyle} ${c.fontWeight} 40px ${c.fontFamily}`, t.textContent); if (!r.length && t.textContent.trim()) throw new Error(`police absente : ${c.fontFamily} (${cle})`); }));
      await document.fonts.ready; ajuster(document);
    }, cle);
    const png = await page.screenshot({ omitBackground: true });
    dessins.set(`/dessin-${cle}.png`, png);
    await writeFile(join(SORTIE, "dessins", `${cle}.png`), png);
    const url = await page.evaluate(async (cle) => { const { COLLECTION } = await import("/collection.js"), { maquette } = await import("/maquette.js"); return maquette({ ...COLLECTION[cle].objet, dessin: `/dessin-${cle}.png` }); }, cle);
    await sharp(Buffer.from(url.split(",")[1], "base64")).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toFile(join(SORTIE, `${cle}.jpg`));
    await page.close();
    console.log(cle);
  };
  // Trois à la fois : au-delà, la mémoire de la machine sature.
  await Promise.all([0, 1, 2].map(async () => { for (let d; (d = liste.shift()); ) await traiter(d).catch((e) => { console.error(d.cle, e.message); process.exitCode = 1; }); }));
} finally { await nav.close(); serveur.close(); }
