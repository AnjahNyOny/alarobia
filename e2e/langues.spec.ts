import { expect, test } from "@playwright/test";
import { ajouterCreation } from "./etabli";
import { fillOrder, watchErrors } from "./helpers";

test("la racine redirige vers la langue du navigateur", async ({ browser }) => {
  for (const [locale, expected] of [["fr-FR", "/fr"], ["en-GB", "/en"], ["mg-MG", "/mg"], ["de-DE", "/fr"]] as const) {
    const context = await browser.newContext({ locale });
    const page = await context.newPage();
    await page.goto("/");
    await expect(page, `navigateur en ${locale}`).toHaveURL(new RegExp(`${expected}$`));
    await expect(page.locator("html")).toHaveAttribute("lang", expected.slice(1));
    await context.close();
  }
});

test("le titre et la description du site suivent la langue", async ({ page }) => {
  for (const [locale, title, description] of [
    ["fr", "Alarobia — Objets personnalisés, livrés à Madagascar", /livré partout à Madagascar/],
    ["en", "Alarobia — Personalised things, delivered across Madagascar", /delivered anywhere in Madagascar/],
    ["mg", "Alarobia — Entana namboarina manokana, aterina manerana an'i Madagasikara", /manerana an'i Madagasikara/],
  ] as const) {
    await page.goto(`/${locale}`);
    await expect(page).toHaveTitle(title);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", description);
  }
});

test("une zone protégée renvoie vers la connexion dans la même langue", async ({ page }) => {
  await page.goto("/mg/admin/orders");
  await expect(page).toHaveURL(/\/mg\/login\?next=%2Fadmin%2Forders$/);
  await page.goto("/en/account");
  await expect(page).toHaveURL(/\/en\/login\?next=%2Faccount$/);
});

test("une adresse inconnue affiche la page 404 de la boutique", async ({ page }) => {
  const response = await page.goto("/fr/cette-page-n-existe-pas");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("banner")).toBeVisible();
});

test("changer de langue pendant la commande conserve le panier, le code promo et la saisie", async ({ page }) => {
  await ajouterCreation(page, "gourde-isotherme-foret");
  await page.goto("/fr/cart");
  await page.getByText("J'ai un code promo").click();
  await page.getByLabel("Code promo").fill("BIENVENUE10");
  await page.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByText("BIENVENUE10").first()).toBeVisible();

  await page.goto("/fr/checkout");
  await fillOrder(page, { name: "Rakoto Jean", phone: "034 11 222 33", district: "Antsirabe", landmark: "Sonner deux fois" });
  // Les cases sont gardées à part de la saisie (`useCaseGardee`), avec les champs qu'elles montrent.
  await page.getByRole("checkbox", { name: /C'est un cadeau/ }).check();
  await page.getByLabel("Votre prénom").fill("Noro");

  await page.getByRole("contentinfo").getByRole("link", { name: "Malagasy" }).click();
  await expect(page).toHaveURL(/\/mg\/checkout$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "mg");
  // Les libellés de l'adresse passent en malgache, la saisie reste.
  await expect(page.getByLabel("Anarana sy fanampiny")).toHaveValue("Rakoto Jean");
  await expect(page.getByLabel("Fokontany na tanàna")).toHaveValue("Antsirabe");
  await expect(page.getByLabel("Ny anaranao")).toHaveValue("Noro");
  await expect(page.locator('input[name="gift"]')).toBeChecked();
  await expect(page.getByRole("radio", { name: /Antananarivo renivohitra/ })).toBeVisible();
  await expect(page.getByLabel(/^Famantarana ho an'ny mpanatitra/)).toHaveValue("Sonner deux fois");
  // Le récapitulatif passe lui aussi en malgache, nom du produit compris.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Halefa aiza?");
  await expect(page.getByText("Tavoahangy mitahiry hafanana Forêt")).toBeVisible();
  await expect(page.getByText(/BIENVENUE10/)).toBeVisible();
  // Le détail de la création se lit dans le panier.
  await page.goto("/mg/cart");
  await expect(page.getByText("Namboarina manokana: anoloana vita fanontana, « Fara »")).toBeVisible();
});

test("les messages d'erreur suivent la langue de l'adresse", async ({ page }) => {
  for (const [locale, email, password, submit, message] of [
    ["en", "Email address", "Password", "Sign in", "Wrong email or password."],
    ["mg", "Adiresy mailaka", "Teny miafina", "Hiditra", "Diso ny mailaka na ny teny miafina."],
    ["fr", "Adresse e-mail", "Mot de passe", "Me connecter", "E-mail ou mot de passe incorrect."],
  ]) {
    await page.goto(`/${locale}/login`);
    await page.getByLabel(email).fill("personne@example.com");
    await page.getByLabel(password).fill("mauvais-mot-de-passe");
    await page.getByRole("button", { name: submit }).click();
    await expect(page.getByRole("alert").filter({ hasText: message })).toBeVisible();
  }
});

test("catalogue : rayons et recherche dans la langue du visiteur", async ({ page }) => {
  await page.goto("/en/products?q=basket");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Results for “basket”");
  await expect(page.getByRole("link", { name: "Soa woven basket bag" })).toBeVisible();
  await page.getByRole("navigation", { name: "Choose an aisle" }).getByRole("link", { name: "Kitchen" }).click();
  await expect(page).toHaveURL(/\/en\/products\?category=cuisine$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kitchen");
  await expect(page).toHaveTitle("Kitchen — Alarobia");
  // Le filtre reste dans la langue en cours.
  await page.getByLabel("In stock").check();
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/\/en\/products\?category=cuisine&.*stock=1$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kitchen");
});

// Point de vigilance 8 : PostgreSQL compare `contains` à la lettre près. La recherche de l'en-tête ignore les majuscules,
// accentuées comprises, dans le français de référence comme dans les traductions.
// On compare les produits trouvés et pas seulement leur nombre : sans le correctif, « Café » trouve le café par son nom
// et « café » la tasse par sa description, un article chacun.
test("la recherche ignore les majuscules, en français et dans les traductions", async ({ page }) => {
  const check = watchErrors(page);
  const found = async (locale: string, q: string) => {
    await page.goto(`/${locale}`);
    await page.getByRole("banner").getByRole("button", { name: locale === "fr" ? "Rechercher" : "Search", exact: true }).click();
    const box = page.getByRole("banner").getByRole("searchbox");
    await box.fill(q);
    await box.press("Enter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(q);
    const count = (await page.getByRole("main").getByRole("status").textContent())?.trim();
    const products = await page.getByRole("main").locator('a[href*="/products/"]').evaluateAll((links) => [...new Set(links.map((a) => new URL((a as HTMLAnchorElement).href).pathname))].sort());
    return { count, products };
  };
  const french = [await found("fr", "CAFÉ"), await found("fr", "Café"), await found("fr", "café")];
  expect(french[2].count).toMatch(/^[1-9]\d* articles?$/);
  expect(french).toEqual([french[2], french[2], french[2]]);
  const english = [await found("en", "COFFEE"), await found("en", "coffee")];
  expect(english[1].count).toMatch(/^[1-9]\d* items?$/);
  expect(english[0]).toEqual(english[1]);
  check();
});

// Point de vigilance 5 : une traduction manquante retombe sur le français, sans trou à l'écran.
test("fiche produit en malgache : texte traduit, caractéristiques en français faute de traduction, livraison par zone", async ({ page }) => {
  await page.goto("/mg/products/tasse-en-gres-vato");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Kaopy tanimanga Vato");
  await expect(page.getByRole("button", { name: "Asio sary aloha" })).toBeVisible();
  // Bande sous la scène : la description, les caractéristiques, puis la date et le prix de la première zone.
  const bande = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Kaopy tanimanga Vato" }) });
  await expect(bande.getByRole("listitem").first()).toHaveText("Grès émaillé, 30 cl");
  await expect(bande).toContainText(/Antananarivo renivohitra.*3\s000\sAr/);
});
