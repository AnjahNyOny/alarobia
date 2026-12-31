import { expect, test, type Page } from "@playwright/test";
import { ajouterCreation } from "./etabli";
import { CART_ADD_TIMEOUT } from "./helpers";

/**
 * Budgets de poids par page (tâche 6.2), mesurés sur un téléphone : 390 px de large, densité 2, cache vide.
 * Ce sont les octets réellement transférés (compressés), sans les préchargements de liens que Next lance une fois
 * la page chargée. Les octets ne dépendent pas de la charge de la machine ; les temps, eux, si : ils se mesurent
 * avec `node scripts/mesure-telephone.mjs` (3G lente, processeur ralenti), pas ici.
 *
 * Un dépassement veut dire qu'une page a grossi : regarder ce qui a changé (`node scripts/poids-pages.mjs`) avant de
 * relever un budget. Marge d'environ 10 % au-dessus de l'état mesuré à la fin de la tâche 6.2 (PROGRESS.md).
 *
 * Accueil relevé de 371 à 463 ko à la tâche 8.8b (441 mesurés, 5 % de marge) : la page validée montre sept objets dès
 * le premier écran et neuf sections, au lieu d'une démonstration. Le JavaScript garde son budget.
 *
 * Catalogue relevé de 476 à 500 ko à la tâche 8.8c (476,1 mesurés, 5 % de marge) : la vitrine validée montre les objets
 * personnalisés, puis les autres. Le JavaScript garde son budget (225 ko sur 235).
 * Fiches relevées à la tâche 8.8c, 5 % au-dessus des mesures : la fiche simple de 383 à 416 ko (396 mesurés), pour la
 * tasse proposée sous le produit (18 ko), et la fiche personnalisable de 379 à 402 ko (383 mesurés), pour la feuille de
 * style du catalogue validé, écrite dans le HTML. Son JavaScript passe de 249 à 252 ko (249,2 mesurés) une fois réunies
 * les parties B et C, qui tenaient chacune dans le budget.
 *
 * Fiche personnalisable relevée de 402 à 559 ko à la tâche 8.8d, 5 % au-dessus des mesures (532 ko, dont 278 de JavaScript
 * et 153 de polices) : L'établi remplace l'ancien outil. Les vignettes des idées demandent trois écritures dès l'ouverture
 * (95 ko, d'où un budget de polices à part) et l'outil, son moteur compris, pèse environ 50 ko de JavaScript.
 *
 * Panier relevé de 365 à 438 ko et commande de 355 à 374 ko à la tâche 8.8e, 5 % au-dessus des mesures (417 et 356). Le
 * panier validé finit par une bande de quatre objets à ajouter (55 ko d'images), et les deux pages portent dans leur HTML
 * la feuille de style commune du nouveau site. Leur JavaScript garde son budget (223 ko).
 *
 * Relevés le 30/12/2026 avec l'accord du propriétaire, 5 % au-dessus des mesures : accueil de 463 à 494 ko (470) et
 * catalogue de 500 à 528 ko (502), surtout pour les exemples redessinés le 26/12 ; JavaScript de la fiche personnalisable
 * de 292 à 313 ko (298) pour les designs « univers », dont le total baisse (473 ko au lieu de 479 : leurs vignettes sont
 * des images, les écritures des autres idées ne se chargent qu'en défilant).
 *
 * Catalogue relevé de 528 à 556 ko le même jour, 3 % au-dessus de la mesure (539) : chaque objet montre une création au
 * lieu d'une petite photo sur fond gris.
 */
const KO = 1024;
const BUDGETS: { name: string; path: string; cart?: boolean; total: number; js: number; polices?: number }[] = [
  { name: "accueil", path: "/fr", total: 494 * KO, js: 238 * KO },
  { name: "accueil en malgache", path: "/mg", total: 494 * KO, js: 238 * KO },
  { name: "catalogue", path: "/fr/products", total: 556 * KO, js: 235 * KO },
  { name: "catalogue, liste", path: "/fr/products?sort=newest", total: 528 * KO, js: 235 * KO },
  { name: "fiche produit", path: "/fr/products/casque-studio-one", total: 416 * KO, js: 238 * KO },
  { name: "fiche personnalisable", path: "/fr/products/tasse-en-gres-vato", total: 559 * KO, js: 313 * KO, polices: 160 * KO },
  { name: "panier", path: "/fr/cart", cart: true, total: 438 * KO, js: 235 * KO },
  { name: "commande", path: "/fr/checkout", cart: true, total: 374 * KO, js: 237 * KO },
];
/** La police du site, réduite aux graisses et largeurs utilisées (`scripts/police-archivo.py`). */
const FONT_BUDGET = 64 * KO;

const KINDS: Record<string, string> = { Script: "js", Stylesheet: "css", Image: "images", Font: "polices", Document: "html" };

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

/** `defiler` : fait défiler la page jusqu'en bas, pour compter aussi les images chargées à l'approche de l'écran. */
async function weigh(page: Page, path: string, { defiler = false } = {}) {
  // Quitte la page d'avant : ses téléchargements encore en cours (les écritures de L'établi) seraient comptés avec celle-ci.
  await page.goto("about:blank");
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  const types = new Map<string, string>();
  const bytes: Record<string, number> = { js: 0, css: 0, images: 0, polices: 0, html: 0, autres: 0 };
  const enCours = new Set<string>();
  cdp.on("Network.requestWillBeSent", (e) => e.type === "Image" && enCours.add(e.requestId));
  cdp.on("Network.loadingFailed", (e) => enCours.delete(e.requestId));
  cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
  cdp.on("Network.loadingFinished", (e) => {
    enCours.delete(e.requestId);
    const type = types.get(e.requestId);
    // Préchargements des liens visibles (requêtes RSC) : lancés après le chargement, à un moment qui varie.
    if (type === "Fetch") return;
    bytes[KINDS[type ?? ""] ?? "autres"] += e.encodedDataLength;
  });
  await page.goto(path, { waitUntil: "networkidle" });
  if (defiler) {
    const hauteur = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < hauteur; y += 400) {
      await page.evaluate((haut) => window.scrollTo(0, haut), y);
      await page.waitForTimeout(100);
    }
    await expect.poll(() => enCours.size, { message: "images encore en cours", timeout: 20_000 }).toBe(0);
  }
  await cdp.detach();
  return { ...bytes, total: Object.values(bytes).reduce((a, b) => a + b, 0) } as Record<"js" | "polices" | "total", number> & Record<string, number>;
}

/** Panier de démonstration : un article simple et une tasse personnalisée. */
async function fillCart(page: Page) {
  await page.goto("/fr/products/casque-studio-one");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await ajouterCreation(page, "tasse-en-gres-vato");
}

test.describe("budgets de poids sur téléphone", () => {
  for (const budget of BUDGETS) {
    test(`${budget.name} : ${budget.total / KO} ko au plus, dont ${budget.js / KO} ko de JavaScript`, async ({ page }) => {
      if (budget.cart) await fillCart(page);
      const bytes = await weigh(page, budget.path);
      const detail = Object.entries(bytes).map(([k, v]) => `${k} ${(v / KO).toFixed(1)} ko`).join(", ");
      expect.soft(bytes.js, `JavaScript (${detail})`).toBeLessThanOrEqual(budget.js);
      expect.soft(bytes.total, `total (${detail})`).toBeLessThanOrEqual(budget.total);
      expect(bytes.polices, `police (${detail})`).toBeLessThanOrEqual(budget.polices ?? FONT_BUDGET);
    });
  }
});

/**
 * Les budgets ci-dessus ne voient que les images du premier écran. Celui-ci compte toutes celles que l'accueil montre à
 * qui le parcourt : en 3G lente, Chrome les demande presque toutes dès l'arrivée. Posé le 30/12/2026, 5 % au-dessus de la
 * mesure (341,6 ko) après leur allègement. Un dépassement vient souvent d'un `sizes` : une largeur sans palier proche
 * (`imageSizes`, next.config.ts), ou la même image demandée en deux largeurs.
 */
const IMAGES_ACCUEIL = 358 * KO;
test("accueil parcouru jusqu'en bas : le poids de ses images", async ({ page }) => {
  const { images } = await weigh(page, "/fr", { defiler: true });
  expect(images, `images : ${(images / KO).toFixed(1)} ko`).toBeLessThanOrEqual(IMAGES_ACCUEIL);
});

/**
 * Avec `inlineCss` (next.config.ts), la feuille de la page est écrite dans le HTML : rien à télécharger avant le
 * premier affichage. Une feuille rattachée à un morceau chargé par `next/dynamic` (des polices `next/font` déclarées
 * dans un composant client, par exemple) n'y est pas intégrée et revient en `<link rel="stylesheet">` : un aller-retour
 * de plus avant l'affichage, 2 s en 3G lente. Ses règles doivent arriver par un module que la page importe directement.
 */
test.describe("aucune feuille de style bloquante", () => {
  for (const budget of BUDGETS) {
    test(`${budget.name} : la feuille est dans le HTML`, async ({ page }) => {
      if (budget.cart) await fillCart(page);
      const response = await page.request.get(budget.path);
      expect(response.ok()).toBe(true);
      const html = await response.text();
      expect(html).toContain("<style");
      expect(html.match(/<link[^>]*rel="stylesheet"[^>]*>/g) ?? []).toEqual([]);
    });
  }
});
