import { expect, type Locator, type Page } from "@playwright/test";
import { CART_ADD_TIMEOUT, estSafari } from "./helpers";

// Gestes communs sur L'établi, l'écran où le client compose son objet (src/components/etabli/), en français.

/** Toute la scène, ses onglets, son panneau et son prix. */
export const etabli = (page: Page) => page.locator("#etabli");
export const panneau = (page: Page) => page.locator("#etabli-panneau");
/** Prix affiché, quantité comprise. `aria-busy` : le fil d'un texte brodé se mesure encore. */
export const prix = (page: Page) => etabli(page).locator('p[aria-live="polite"][aria-busy="false"]');

/**
 * Attend que l'objet soit peint : le canevas remplace alors la photo écrite par le serveur. La page répond donc aux
 * gestes, et le moteur, chargé à part, est arrivé.
 */
export async function attendrePeint(page: Page) {
  await expect(etabli(page).locator("canvas[role=img] + [data-zone]").first()).toBeAttached();
  await expect(etabli(page).locator("span:has(+ canvas[role=img])").first()).toBeHidden({ timeout: 15_000 });
}

export async function ouvrirEtabli(page: Page, adresse: string) {
  await page.goto(adresse);
  await attendrePeint(page);
}

export async function onglet(page: Page, nom: string) {
  const o = etabli(page).getByRole("tab", { name: nom, exact: true });
  await o.click();
  await expect(o).toHaveAttribute("aria-selected", "true");
}

/** Champ du texte choisi. Son libellé porte aussi le nombre de signes restants, quand il en reste peu. */
export const champTexte = (page: Page): Locator => panneau(page).getByLabel(/^Votre texte/);

/** Ajoute un texte à la face montrée et l'écrit. */
export async function ajouterTexte(page: Page, texte: string) {
  await onglet(page, "Texte");
  await panneau(page).getByRole("button", { name: "Ajouter un texte" }).click();
  await champTexte(page).fill(texte);
}

export async function choisirTaille(page: Page, taille: string) {
  await onglet(page, "Taille");
  const bouton = panneau(page).getByRole("group", { name: "Taille", exact: true }).getByRole("button", { name: taille, exact: true });
  await bouton.click();
  await expect(bouton).toHaveAttribute("aria-pressed", "true");
}

export const boutonRelire = (page: Page) => etabli(page).getByRole("button", { name: "Relire ma création" });
/** « Dans mon harona » sur un écran étroit. */
export const boutonMettre = (page: Page) => etabli(page).getByRole("button", { name: /^(Mettre dans|Dans) mon harona$/ });

export async function relire(page: Page) {
  await boutonRelire(page).click();
  await expect(panneau(page).getByRole("heading", { name: "Relisez bien" })).toBeVisible();
}

/** De la relecture au panier ; rend le tiroir ouvert. */
export async function mettreAuPanier(page: Page) {
  await boutonMettre(page).click();
  const tiroir = page.getByRole("dialog", { name: "Votre harona" });
  await expect(tiroir).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  return tiroir;
}

/** Met au panier l'objet de cette fiche avec un prénom, sans rien vérifier du dessin : pour les tests qui commencent au panier. */
export async function ajouterCreation(page: Page, slug: string, { prenom = "Fara", taille }: { prenom?: string; taille?: string } = {}) {
  await adressePropre(page);
  await ouvrirEtabli(page, `/fr/products/${slug}?perso=${encodeURIComponent(prenom)}`);
  if (taille) await choisirTaille(page, taille);
  await relire(page);
  const tiroir = await mettreAuPanier(page);
  await page.unrouteAll();
  return tiroir;
}

/**
 * Donne au test sa propre adresse : les envois d'images (60) et les ajouts au panier (30) sont comptés par adresse, en
 * dix minutes, et toute la suite partage la même. Seulement sur les requêtes comptées : posé partout, l'en-tête part
 * aussi vers fonts.gstatic.com, qui refuse alors les polices de L'établi (contrôle préalable CORS).
 * Rien à faire dans WebKit : le relais (e2e/relais-https.mjs) s'en charge, et y intercepter une requête, même sans la
 * modifier, vide par moments le corps des envois de fichiers (défaut de Playwright, mesuré le 26/12/2026).
 */
export async function adressePropre(page: Page) {
  if (estSafari(page)) return;
  const adresse = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250) + 1).join(".")}`;
  await page.route(/^http:\/\/localhost:\d+\/(api\/customizer\/upload|\w\w\/products\/)/, (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": adresse } }));
}
