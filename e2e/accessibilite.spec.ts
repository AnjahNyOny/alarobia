import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import enMessages from "../messages/en.json";
import mgMessages from "../messages/mg.json";
import { E2E_DATABASE_URL } from "./database";
import { adressePropre, ajouterCreation, champTexte, choisirTaille, etabli, onglet, ouvrirEtabli, panneau, relire } from "./etabli";
import { ADMIN, CLIENT, expectAccessible, login } from "./helpers";

// Analyse axe (WCAG 2.0 et 2.1, A et AA) de chaque page, au repos et dans les états où se cachent les défauts :
// tiroir ouvert, chaque onglet de L'établi, formulaire refusé, onglet de langue. Les adresses portent toujours leur langue
// (une visite en /en ou /mg change la langue des adresses sans préfixe).
// Produit acheté : le sac à dos Transit (40 en stock), qu'aucun autre parcours ne vérifie.

const SAC = "/fr/products/sac-a-dos-transit";
const TASSE = "/fr/products/tasse-en-gres-vato";
const TSHIRT = "/fr/products/t-shirt-essentiel-blanc";

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

/** Remplit l'adresse de livraison (par sélecteurs : ce fichier vérifie le rendu, pas la saisie au clavier). */
async function fillAddress(page: Page, email: string) {
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Nom complet").fill("Voahangy Rasoa");
  await page.getByLabel("Téléphone", { exact: true }).fill("034 22 333 44");
  await page.getByLabel("Adresse ou lot").fill("Lot IVG 8");
  await page.getByLabel("Quartier").fill("Isotry");
  await page.getByLabel("Ville", { exact: true }).fill("Antananarivo");
  await page.getByLabel("Province", { exact: true }).selectOption("Antananarivo");
}

test("boutique sans session : chaque page au repos", async ({ page }) => {
  const pages: [string, string][] = [
    ["accueil", "/fr"],
    ["catalogue, vitrine", "/fr/products"],
    ["catalogue, liste", "/fr/products?sort=newest"],
    ["recherche avec résultats", "/fr/products?q=tasse"],
    ["recherche sans résultat", "/fr/products?q=zzzzintrouvable"],
    ["rayon", "/fr/products?category=cuisine"],
    ["fiche produit", SAC],
    ["fiche personnalisable", TASSE],
    ["panier vide", "/fr/cart"],
    ["connexion", "/fr/login"],
    ["inscription", "/fr/register"],
    ["aide", "/fr/help"],
    ["à propos", "/fr/about"],
    ["mentions légales", "/fr/legal"],
  ];
  for (const [name, path] of pages) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("lang", "fr");
    await expectAccessible(page, name);
  }
  const missing = await page.goto("/fr/cette-page-n-existe-pas");
  expect(missing?.status()).toBe(404);
  await expectAccessible(page, "page 404");
});

test("accueil : autre technique ouverte, recherche ouverte, harona vidé, prénom effacé", async ({ page }) => {
  await page.goto("/fr");
  await page.getByRole("button", { name: "De la broderie" }).click();
  await page.getByRole("button", { name: "Rechercher", exact: true }).click();
  await expect(page.getByRole("banner").getByRole("searchbox")).toBeVisible();
  await expectAccessible(page, "accueil, technique et recherche ouvertes");

  await page.getByLabel("Votre prénom, ou celui de quelqu'un").fill("");
  const chips = page.getByRole("list", { name: "Objets à mettre dans le harona" }).getByRole("button", { pressed: true });
  while ((await chips.count()) > 0) await chips.first().click();
  await expect(page.getByRole("button", { name: "Choisissez un objet" })).toBeVisible();
  await expectAccessible(page, "accueil, harona vide");
});

test("connexion refusée : le message d'erreur est accessible", async ({ page }) => {
  await login(page, CLIENT.email, "mauvais");
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  await expectAccessible(page, "connexion refusée");
});

test("panier, commande refusée puis acceptée, confirmation Mobile Money", async ({ page }) => {
  await ajouterCreation(page, "sac-a-dos-transit");
  await expectAccessible(page, "tiroir du panier ouvert");
  await page.keyboard.press("Escape");

  await page.goto("/fr/cart");
  await expectAccessible(page, "panier rempli");

  await page.goto("/fr/checkout");
  await expectAccessible(page, "commande");

  // Le navigateur bloquerait l'envoi (champs requis) : on le laisse passer pour voir les erreurs du serveur sur chaque champ.
  await page.locator("form", { has: page.getByRole("button", { name: "Valider la commande" }) }).evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await page.getByRole("button", { name: "Valider la commande" }).click();
  await expect(page.getByLabel("Nom complet")).toHaveAttribute("aria-invalid", "true");
  // Chaque erreur est reliée à son champ.
  for (const label of ["Adresse e-mail", "Nom complet", "Adresse ou lot", "Quartier"]) {
    const field = page.getByLabel(label, { exact: true });
    await expect(field, label).toHaveAttribute("aria-invalid", "true");
    await expect(field, label).toHaveAccessibleDescription(/.+/);
  }
  await expectAccessible(page, "commande refusée");

  await fillAddress(page, "voahangy.a11y@example.com");
  await page.getByRole("radio", { name: /MVola/ }).check();
  await page.getByRole("button", { name: "Valider la commande" }).click();
  await page.waitForURL(/\/fr\/order\/c/);
  await expect(page.getByRole("region", { name: "Paiement MVola" })).toBeVisible();
  await expectAccessible(page, "confirmation de commande");
});

test("L'établi : chaque onglet, le dos vide, une alerte, la face perdue, puis la relecture", async ({ page }) => {
  await adressePropre(page);
  // Le tressage s'ouvre dans le back-office : on l'active le temps du test, pour voir aussi son onglet.
  const where = { slug: "t-shirt-essentiel-blanc" };
  await db.product.update({ where, data: { customWeaving: true } });
  try {
    await ouvrirEtabli(page, `${TSHIRT}?perso=Anjah`);
    await expect(etabli(page).locator("canvas[role=img]")).toHaveAccessibleName("T-shirt Essentiel blanc, le devant, comme il sera");
    for (const nom of ["Idées", "Texte", "Photo", "Dessin", "Forme", "Tressage", "Objet", "Taille"]) {
      await onglet(page, nom);
      await expectAccessible(page, `L'établi, onglet ${nom}`);
    }
    await onglet(page, "Dessin");
    await panneau(page).getByRole("button", { name: "Taxi-be", exact: true }).click();
    await expectAccessible(page, "L'établi, réglages d'un dessin");
    await etabli(page).getByRole("group", { name: "Côté" }).getByRole("button", { name: "Dos" }).click();
    await expect(panneau(page).getByRole("heading", { name: "Le dos est libre" })).toBeVisible();
    await expectAccessible(page, "L'établi, dos vide");

    // Lettres blanches sur un T-shirt blanc : l'encadré jaune et son remède.
    await onglet(page, "Texte");
    await panneau(page).getByRole("button", { name: "Ajouter un texte" }).first().click();
    await champTexte(page).fill("Dos");
    await panneau(page).getByRole("group", { name: "Couleur", exact: true }).getByRole("button", { name: "Blanc", exact: true }).click();
    await expect(panneau(page).getByText("On le lira mal").filter({ visible: true })).toBeVisible();
    await expectAccessible(page, "L'établi, alerte sur un texte");
    await panneau(page).getByRole("button", { name: "Mettre en noir" }).filter({ visible: true }).click();

    await onglet(page, "Objet");
    await panneau(page).getByRole("button", { name: "Tasse en grès Vato", exact: true }).click();
    await page.waitForURL("**/fr/products/tasse-en-gres-vato");
    await expect(etabli(page).getByText("La tasse n’a qu’une face")).toBeVisible();
    await expectAccessible(page, "L'établi, face à garder");
    await panneau(page).getByRole("button", { name: "Revenir au T-shirt" }).click();
    await page.waitForURL("**/fr/products/t-shirt-essentiel-blanc");

    await choisirTaille(page, "M");
    await relire(page);
    await expectAccessible(page, "L'établi, relecture des deux faces");
  } finally {
    await db.product.update({ where, data: { customWeaving: false } });
  }
});

test("espace client", async ({ page }) => {
  await login(page, CLIENT.email, CLIENT.password);
  await page.waitForURL("**/account");
  await expectAccessible(page, "compte");
  const order = await page.locator('a[href*="/account/orders/"]').first().getAttribute("href");
  expect(order).toBeTruthy();
  await page.goto(order!);
  await expectAccessible(page, "commande du client");
  await page.goto("/fr/account/profile");
  await expectAccessible(page, "profil");
  await page.goto("/fr/account/wishlist");
  await expectAccessible(page, "favoris");
});

// Back-office : un test par groupe de pages, pour que le nom du test en échec dise où chercher
// (et qu'aucun ne frôle le délai de 60 s quand la machine est chargée).
test.describe("back-office", () => {
  test.beforeEach(async ({ page }) => {
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
  });

  async function checkPages(page: Page, pages: [string, string][]) {
    for (const [name, path] of pages) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectAccessible(page, `admin ${name}`);
    }
  }

  test("activité : tableau de bord, commandes et détail, clients et fiche, lettre d'information", async ({ page }) => {
    await checkPages(page, [
      ["tableau de bord", "/fr/admin"],
      ["commandes", "/fr/admin/orders"],
      ["clients", "/fr/admin/customers"],
      ["lettre d'information", "/fr/admin/newsletter"],
    ]);
    await page.goto("/fr/admin/orders");
    await page.goto((await page.locator('a[href*="/admin/orders/c"]').first().getAttribute("href"))!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectAccessible(page, "admin détail d'une commande");

    await page.goto("/fr/admin/customers");
    await page.goto((await page.locator('a[href*="/admin/customers/c"]').first().getAttribute("href"))!);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectAccessible(page, "admin fiche client");
  });

  test("catalogue : produits, nouveau produit, catégories, avis", async ({ page }) => {
    await checkPages(page, [
      ["produits", "/fr/admin/products"],
      ["nouveau produit", "/fr/admin/products/new"],
      ["catégories", "/fr/admin/categories"],
      ["avis", "/fr/admin/reviews"],
    ]);
  });

  test("fiche produit, puis son onglet malgache", async ({ page }) => {
    await page.goto("/fr/admin/products?q=Tasse en grès Vato");
    await page.getByRole("link", { name: "Tasse en grès Vato", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Tasse en grès Vato" })).toBeVisible();
    await expectAccessible(page, "admin fiche produit");
    await page.getByRole("tab", { name: /Malagasy/ }).click();
    await expect(page.getByRole("tab", { name: /Malagasy/ })).toHaveAttribute("aria-selected", "true");
    await expectAccessible(page, "admin fiche produit, onglet malgache");
  });

  test("boutique : livraison, codes promo, réglages", async ({ page }) => {
    await checkPages(page, [
      ["livraison", "/fr/admin/shipping"],
      ["codes promo", "/fr/admin/promotions"],
      ["réglages", "/fr/admin/settings"],
    ]);
  });
});

test("anglais et malgache : accueil, L'établi onglet par onglet, commande", async ({ page }) => {
  // Un article dans le panier, sans quoi la commande renvoie au panier.
  await ajouterCreation(page, "sac-a-dos-transit");
  try {
    for (const locale of ["en", "mg"] as const) {
      for (const path of ["", "/products/tasse-en-gres-vato", "/checkout"]) {
        await page.goto(`/${locale}${path}`);
        await expect(page.locator("html")).toHaveAttribute("lang", locale);
        await expectAccessible(page, `${locale}${path || " accueil"}`);
      }
      const { onglets, suite, relire: mots } = { en: enMessages, mg: mgMessages }[locale].etabli;
      await ouvrirEtabli(page, `/${locale}/products/tasse-en-gres-vato?perso=Anjah`);
      for (const nom of [onglets.idees, onglets.texte, onglets.photo, onglets.dessin, onglets.forme, onglets.objet, onglets.combien]) {
        await onglet(page, nom);
        await expectAccessible(page, `${locale}, L'établi, onglet ${nom}`);
      }
      await etabli(page).getByRole("button", { name: suite.relire }).click();
      await expect(panneau(page).getByRole("heading", { name: mots.titre })).toBeVisible();
      await expectAccessible(page, `${locale}, L'établi, relecture`);
    }
  } finally {
    await page.goto("/fr");
  }
});
