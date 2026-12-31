import { expect, test, type Page } from "@playwright/test";
import { attendrePeint, etabli, onglet } from "./etabli";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { expectFocusShown, tabTo, watchErrors } from "./helpers";

// Le catalogue : la vitrine (/products sans paramètre) et la liste (dès qu'il y en a un).
// Prix du seed, supplément d'une face compris : T-shirt 30 000, casquette brodée 29 000 Ar.

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

const chips = (page: Page) => page.getByRole("group", { name: "Filtrer les objets" }).getByRole("button");
const card = (page: Page, name: string) => page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });
const field = (page: Page) => page.getByLabel("Un prénom, pour voir");

test("vitrine : le prénom écrit suit jusqu'à la fiche, sauf pour une création qui n'en porte pas", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/products");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Qu’est-ce qu’on personnalise ?");
  // Champ vide, « Miora » en exemple sur les objets ; aucun carré gris à la place d'un objet en vente.
  await expect(field(page)).toHaveValue("");
  await expect(card(page, "Polo en coton piqué Vohitra").getByRole("img")).toHaveAccessibleName("Polo en coton piqué Vohitra, avec un exemple de création");
  await expect(card(page, "T-shirt Essentiel blanc")).toContainText("30 000 Ar avec votre création");
  await expect(card(page, "Casquette en coton Masoandro")).toContainText("29 000 Ar avec votre création");

  await field(page).fill("Tsiky");
  const shirt = card(page, "T-shirt Essentiel blanc").getByRole("link");
  await expect(shirt).toHaveAttribute("href", "/fr/products/t-shirt-essentiel-blanc?perso=Tsiky&idee=taxi");
  await expect(card(page, "Mug magique Alarobia").getByRole("link")).toHaveAttribute("href", "/fr/products/mug-magique-alarobia?idee=tiako");
  await expect(page.getByRole("link", { name: "Naissance" })).toHaveAttribute("href", "/fr/products/body-bebe-soa?perso=Tsiky&idee=letchi");
  await expect(page.getByRole("link", { name: "Mariage" })).toHaveAttribute("href", "/fr/products/coussin-personnalise-fialana?idee=mariage");

  // La couleur montrée part avec le lien.
  await expect(card(page, "Casquette en coton Masoandro").getByRole("link")).toHaveAttribute("href", "/fr/products/casquette-en-coton-masoandro?perso=Tsiky&idee=royal&couleur=jaune");

  await shirt.click();
  await page.waitForURL("**/fr/products/t-shirt-essentiel-blanc?perso=Tsiky&idee=taxi");
  await attendrePeint(page);
  await onglet(page, "Texte");
  // La création de la carte, à ce prénom.
  await expect(etabli(page).getByRole("group", { name: "Ce qu’il y a sur l’objet" }).locator("button[aria-pressed]")).toHaveText(["Taxi-be", "Direction la plage", "Tsiky"]);
  check();
});

test("vitrine : les puces se règlent au clavier, filtrent les objets et annoncent leur nombre", async ({ page }) => {
  await page.goto("/fr/products");
  await expect(chips(page)).toHaveText(["Tout", "À porter", "Pour la maison", "Bébé", "Petits objets"]);
  const status = page.getByRole("main").getByRole("status");
  const total = await db.product.count({ where: { status: "ACTIVE", customTemplate: { not: "" } } });
  await expect(status).toHaveText(`${total} articles`);
  // Chaque produit une seule fois.
  const names = await page.getByRole("main").locator("li h2").allTextContents();
  expect(names).toHaveLength(total);
  expect(new Set(names).size).toBe(total);

  const baby = chips(page).filter({ hasText: "Bébé" });
  await tabTo(page, baby, { step: "puce Bébé" });
  await expectFocusShown(page, "puce Bébé");
  await page.keyboard.press("Enter");
  await expect(baby).toHaveAttribute("aria-pressed", "true");
  await expect(chips(page).first()).toHaveAttribute("aria-pressed", "false");
  await expect(status).toHaveText("1 article");
  await expect(card(page, "Body bébé Soa")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "T-shirt Essentiel blanc" })).toBeHidden();

  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Space");
  await expect(status).not.toHaveText("1 article");
  await expect(card(page, "Tasse en grès Vato")).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Body bébé Soa" })).toBeHidden();
});

test("vitrine : un produit retiré de la vente disparaît, avec sa puce et son occasion ; épuisé, il passe en dernier", async ({ page }) => {
  // SQL brut : `updatedAt` ne bouge pas, le reste de la suite retrouve la base telle quelle.
  const [{ stock }] = await db.$queryRaw<{ stock: number }[]>`SELECT stock FROM "Product" WHERE slug = 'casquette-en-coton-masoandro'`;
  try {
    await db.$executeRaw`UPDATE "Product" SET status = 'DRAFT' WHERE slug = 'body-bebe-soa'`;
    await db.$executeRaw`UPDATE "Product" SET stock = 0 WHERE slug = 'casquette-en-coton-masoandro'`;
    await page.goto("/fr/products");
    await expect(card(page, "Tasse en grès Vato")).toBeVisible();
    await expect(page.getByRole("main").getByText("Body bébé Soa")).toHaveCount(0);
    await expect(chips(page)).toHaveText(["Tout", "À porter", "Pour la maison", "Petits objets"]);
    await expect(page.getByRole("link", { name: "Naissance" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Mariage" })).toBeVisible();
    await expect(page.getByRole("main").locator("li h2").last()).toHaveText("Casquette en coton Masoandro");
    await expect(card(page, "Casquette en coton Masoandro")).toContainText("Épuisé");
  } finally {
    await db.$executeRaw`UPDATE "Product" SET status = 'ACTIVE' WHERE slug = 'body-bebe-soa'`;
    await db.$executeRaw`UPDATE "Product" SET stock = ${stock} WHERE slug = 'casquette-en-coton-masoandro'`;
  }
});

test("de la vitrine à la liste par un rayon ou par tout le marché, puis retour à la première page", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/products");
  await expect(page.getByRole("region", { name: "Et le reste du marché" }).getByRole("article")).toHaveCount(6);
  await page.getByRole("navigation", { name: "Choisir un rayon" }).getByRole("link", { name: "Épicerie" }).click();
  await page.waitForURL("**/fr/products?category=epicerie");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Épicerie");
  await expect(page.getByRole("navigation", { name: "Choisir un rayon" }).locator("[aria-current=page]")).toHaveText("Épicerie");
  await expect(page.getByRole("main").getByRole("link", { name: "Café en grains des Hautes Terres" })).toBeVisible();

  await page.goto("/fr/products");
  await page.getByRole("link", { name: "Voir tout le marché" }).click();
  await page.waitForURL("**/fr/products?sort=newest");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tous les produits");

  // Sans autre paramètre, la première page de la liste ne doit pas retomber sur la vitrine.
  await page.goto("/fr/products?page=2");
  await page.getByRole("link", { name: "Page précédente" }).click();
  await expect(page.getByRole("link", { name: "Page 1", exact: true })).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tous les produits");
  check();
});
