import { expect, test, type Page } from "@playwright/test";
import { adressePropre, ajouterCreation, etabli, onglet, ouvrirEtabli, relire } from "./etabli";
import { ADMIN, expectAccessible, login } from "./helpers";

// Même analyse axe qu'en `accessibilite.spec.ts`, sur téléphone (Pixel 7), plus la taille des cibles tactiles :
// la règle `target-size` d'axe (WCAG 2.2, critère 2.5.8 : 24 × 24 px CSS, ou assez d'espace autour) n'est pas
// dans les critères 2.0 et 2.1, on la demande à part sur chaque écran.
// Produit mis au panier : le sac à dos Transit, qu'aucun autre parcours ne vérifie.

async function check(page: Page, where: string) {
  await expectAccessible(page, where);
  await expectAccessible(page, `${where}, cibles tactiles`, { rules: ["target-size"] });
}

test("boutique sur téléphone : écrans principaux et menu ouvert", async ({ page }) => {
  await page.goto("/fr");
  await check(page, "accueil");

  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.getByRole("dialog").getByRole("navigation", { name: "Menu" })).toBeVisible();
  await check(page, "menu de la boutique ouvert");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/fr/products");
  await check(page, "catalogue, vitrine");

  await page.goto("/fr/products?sort=newest");
  await page.getByText("Filtrer", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Appliquer" })).toBeVisible();
  await check(page, "catalogue, filtres dépliés");

  await page.goto("/fr/products/tasse-en-gres-vato");
  await check(page, "fiche personnalisable");

  await ajouterCreation(page, "sac-a-dos-transit");
  await page.goto("/fr/cart");
  await check(page, "panier rempli");
  await page.goto("/fr/checkout");
  await check(page, "commande");
});

test("L'établi sur téléphone : chaque onglet, le dos vide et la relecture", async ({ page }) => {
  await adressePropre(page);
  await ouvrirEtabli(page, "/fr/products/tote-bag-en-coton-lamba?perso=Anjah&idee=orchidee");
  for (const nom of ["Idées", "Texte", "Photo", "Dessin", "Forme", "Objet", "Combien"]) {
    await onglet(page, nom);
    await check(page, `L'établi, onglet ${nom}`);
  }
  await etabli(page).getByRole("group", { name: "Côté" }).getByRole("button", { name: "Dos" }).click();
  await check(page, "L'établi, dos vide");
  await relire(page);
  await check(page, "L'établi, relecture");
});

test("back-office sur téléphone : tableau de bord et menu ouvert", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await check(page, "tableau de bord");
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await expect(page.getByRole("dialog").getByRole("navigation", { name: "Administration" })).toBeVisible();
  await check(page, "menu du back-office ouvert");
});

test("back-office sur téléphone : changer de page ne glisse pas le titre sous l'en-tête", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 640 });
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  const titreVisible = async () => {
    const titre = page.getByRole("heading", { level: 1 });
    await expect(titre).toBeVisible();
    // Next fait défiler après l'affichage, en douceur : mesuré trop tôt, le défaut ne se voit pas.
    await page.waitForTimeout(1000);
    const bas = await page.locator("[data-entete-admin]").evaluate((e) => e.getBoundingClientRect().bottom);
    expect(await titre.evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(bas);
  };
  await titreVisible();
  // Depuis le bas de la page : c'est là que Next doit remonter.
  await page.evaluate(() => scrollTo({ top: 500, behavior: "instant" }));
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Produits" }).click();
  await page.waitForURL("**/admin/products");
  await titreVisible();
});
