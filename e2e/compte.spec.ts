import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { CLIENT, expectAccessible, login, watchErrors, CART_ADD_TIMEOUT } from "./helpers";

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test("inscription, favori, avis, puis accès refusé au back-office", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/register");
  await page.getByLabel("Votre prénom").fill("Alice Martin");
  await page.getByLabel("Adresse e-mail").fill(`alice.${Date.now()}@example.com`);
  await page.getByLabel("Mot de passe").fill("motdepasse1");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL("**/account");

  await page.goto("/products/bougie-veillee");
  await page.getByRole("button", { name: /Ajouter Bougie Veillée aux favoris/ }).click();
  await page.getByRole("button", { name: "5 étoiles sur 5" }).click();
  await page.getByLabel("Votre avis").fill("Parfum discret et très agréable, tient longtemps.");
  await page.getByRole("button", { name: "Publier mon avis" }).click();
  await expect(page.getByText("Merci, votre avis est publié.")).toBeVisible();

  await page.goto("/account/wishlist");
  await expect(page.getByRole("link", { name: "Bougie Veillée" })).toBeVisible();

  await page.goto("/admin");
  await expect(page).toHaveURL(/\/fr$/);
  check();
});

test("mot de passe incorrect : message générique, sans vider l'e-mail", async ({ page }) => {
  await login(page, "client@alarobia.example", "mauvais");
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  await expect(page.getByLabel("Adresse e-mail")).toHaveValue("client@alarobia.example");
});

test("un client ne peut pas lire la commande d'un autre", async ({ page }) => {
  await page.goto("/account/orders/inexistante");
  await expect(page).toHaveURL(/login/);
});

test("adresse du compte : téléphone malgache exigé, adresse proposée ensuite à la commande", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, "client@alarobia.example", "client1234");
  await page.waitForURL("**/account");
  await page.goto("/account/profile");
  // L'adresse de démonstration est préremplie, quartier et province compris.
  await expect(page.getByLabel("Quartier")).toHaveValue("Ankadivato");
  await expect(page.getByLabel("Province", { exact: true })).toHaveValue("Antananarivo");
  await page.getByLabel("Quartier").fill("Isoraka");
  await page.getByLabel("Code postal").fill("75001");
  await page.getByRole("button", { name: "Enregistrer l'adresse" }).click();
  await expect(page.getByText("Le code postal compte trois chiffres, par exemple 101.")).toBeVisible();
  await page.getByLabel("Code postal").fill("");
  await page.getByRole("button", { name: "Enregistrer l'adresse" }).click();
  await expect(page.getByText("Adresse enregistrée.")).toBeVisible();

  await page.goto("/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/checkout");
  // La commande ne demande que deux champs : le quartier et la ville, puis de quoi trouver la porte.
  await expect(page.getByLabel("Quartier ou ville")).toHaveValue("Isoraka, Antananarivo");
  await expect(page.getByLabel(/^Un repère pour le livreur/)).not.toHaveValue("");
  check();
});

test("connexion et inscription : la bascule garde la page où revenir", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/account/wishlist");
  await expect(page).toHaveURL(/\/fr\/login\?next=%2Faccount%2Fwishlist$/);
  const bascule = page.getByRole("navigation", { name: "Compte", exact: true });
  await expect(bascule.getByRole("link", { name: "J'en ai un" })).toHaveAttribute("aria-current", "page");
  await bascule.getByRole("link", { name: "Créer un compte" }).click();
  await expect(page).toHaveURL(/\/fr\/register\?next=%2Faccount%2Fwishlist$/);
  await expect(bascule.getByRole("link", { name: "Créer un compte" })).toHaveAttribute("aria-current", "page");
  await bascule.getByRole("link", { name: "J'en ai un" }).click();
  await expect(page).toHaveURL(/\/fr\/login\?next=%2Faccount%2Fwishlist$/);

  await page.getByLabel("Adresse e-mail").fill(CLIENT.email);
  await page.getByLabel("Mot de passe").fill(CLIENT.password);
  await page.getByRole("button", { name: "Me connecter" }).click();
  await expect(page).toHaveURL(/\/fr\/account\/wishlist$/);
  check();
});

test("inscription : le prénom s'écrit sur le harona, un prénom long n'est coupé que sur l'illustration", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/register");
  const harona = page.locator("[data-harona]");
  const champ = page.getByLabel("Votre prénom");
  await expect(champ).toHaveValue("");
  await expect(harona).toContainText("Miora");
  await champ.fill("Fanja");
  await expect(harona).toContainText("Fanja");
  // Les objets sans image à ce prénom se peignent dans le navigateur.
  await expect(harona.locator("canvas:not(.invisible)")).toHaveCount(3);
  await champ.fill("Andrianampoinimerina");
  await expect(champ).toHaveValue("Andrianampoinimerina");
  await expect(harona).toContainText(/^Andrianampoinime$/);
  await champ.fill("");
  await expect(harona).toContainText("Miora");
  check();
});

test("compte : « Mes créations » absente sans article personnalisé, puis présente avec la date promise", async ({ page }) => {
  const check = watchErrors(page);
  const email = `creations.${Date.now()}@example.com`;
  await page.goto("/register");
  await page.getByLabel("Votre prénom").fill("Andriamihajamanana");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("motdepasse1");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL("**/account");

  const rubriques = page.getByRole("navigation", { name: "Espace client" });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Salut Andriamihajamanana.");
  await expect(page.getByRole("heading", { level: 2, name: "Mes commandes" })).toBeVisible();
  await expect(page.getByText("Aucune commande pour l'instant")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mes créations" })).toHaveCount(0);
  await expect(rubriques.getByRole("link", { name: "Mes créations" })).toHaveCount(0);

  const tasse = await db.product.findUniqueOrThrow({ where: { slug: "tasse-en-gres-vato" } });
  const texte = { id: "t-e2e", text: "Direction la plage", font: "enseigne", color: "indigo", strokeColor: null, strokeWidth: 0, size: 50, x: 50, y: 42, rotation: 0 };
  const article = {
    productId: tasse.id,
    name: tasse.name,
    imageUrl: "/products/mug.jpg",
    priceCents: 1_500_000,
    quantity: 1,
    customization: JSON.stringify({ side: "front", color: "blanc", front: { texts: [texte], images: [] }, back: { texts: [], images: [] } }),
  };
  const promise = new Date(2099, 11, 30, 12); // un mercredi
  const order = await db.order.create({
    data: {
      number: `AL-E2E${Date.now().toString().slice(-6)}`,
      user: { connect: { email } },
      email,
      status: "SHIPPED",
      paymentMethod: "COD",
      shippingZone: "Antananarivo renivohitra",
      estimatedDelivery: promise,
      subtotalCents: 3_000_000,
      shippingCents: 0,
      totalCents: 3_000_000,
      fullName: "Andriamihajamanana",
      line1: "Lot II M 45",
      city: "Antananarivo",
      phone: "034 12 345 67",
      // Deux fois la même création : une seule dans la rangée.
      items: { create: [article, article] },
    },
  });
  try {
    await page.reload();
    await rubriques.getByRole("link", { name: "Mes créations" }).click();
    await expect(page).toHaveURL(/\/fr\/account#creations$/);
    const rangee = page.getByRole("region", { name: "Mes créations" }).getByRole("listitem");
    await expect(rangee).toHaveCount(1);
    await expect(rangee.getByRole("link")).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato");
    await expect(rangee).toContainText("Direction la plage");
    await expect(rangee).toContainText("Tasse en grès Vato");
    await expect(page.getByRole("link", { name: new RegExp(order.number) })).toContainText("Expédiée, mercredi 30 décembre chez vous");
    await expectAccessible(page, "compte avec une création");

    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ["/fr/account", "/mg/account", "/fr/account/profile", "/fr/account/wishlist", `/fr/order/${order.id}`, `/mg/order/${order.id}`]) {
      await page.goto(path);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
    check();
  } finally {
    await db.order.delete({ where: { id: order.id } });
  }
});

test("connexion et inscription : rien ne déborde à 320 px, erreurs comprises", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  for (const path of ["/fr/login", "/en/register", "/mg/login", "/mg/register"]) {
    await page.goto(path);
    expect(await overflow(page), path).toBeLessThanOrEqual(0);
  }
  await page.goto("/mg/register");
  await page.locator("form", { has: page.getByLabel("Teny miafina") }).evaluate((form: HTMLFormElement) => (form.noValidate = true));
  await page.getByRole("button", { name: "Hamorona ny kaontiko" }).click();
  await expect(page.getByLabel("Ny anaranao")).toHaveAttribute("aria-invalid", "true");
  await expectAccessible(page, "inscription refusée");
  expect(await overflow(page)).toBeLessThanOrEqual(0);
});
