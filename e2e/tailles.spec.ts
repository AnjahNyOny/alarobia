import { expect, test } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, CART_ADD_TIMEOUT, expectAccessible, login, readOutbox, watchErrors } from "./helpers";

const db = createDb(E2E_DATABASE_URL);
const VENDOR = "vendeur@alarobia.example";

test("t-shirt : ajout refusé sans taille (onglets Photos et Personnaliser, sans envoi de fichier)", async ({ page }) => {
  const check = watchErrors(page);
  const uploads: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/customizer/upload")) uploads.push(req.url());
  });

  await page.goto("/fr/products/t-shirt-essentiel-blanc");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choisissez une taille." })).toBeVisible();
  await expect(page.getByRole("radio", { name: "S", exact: true })).toBeFocused();

  await page.getByRole("tab", { name: "Personnaliser" }).click();
  await page.getByLabel("Votre texte").fill("Anjah");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choisissez une taille." })).toBeVisible();
  await expect(page.getByRole("radio", { name: "S", exact: true })).toBeFocused();
  expect(uploads).toEqual([]);
  check();
});

test("deux tailles avec le même dessin font deux lignes, suivent jusqu'à l'e-mail et au back-office, et l'annulation rend leur stock", async ({ page }) => {
  const check = watchErrors(page);
  const before = await db.product.findUniqueOrThrow({
    where: { slug: "t-shirt-essentiel-blanc" },
    include: { variants: { orderBy: { position: "asc" } } },
  });
  const stockS = before.variants.find((v) => v.label === "S")!.stock;
  const stockL = before.variants.find((v) => v.label === "L")!.stock;

  await page.goto("/fr/products/t-shirt-essentiel-blanc");
  await page.getByRole("tab", { name: "Personnaliser" }).click();
  await page.getByLabel("Votre texte").fill("Anjah");

  await page.getByRole("radio", { name: "S", exact: true }).check();
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("dialog").getByText("Taille : S")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.keyboard.press("Escape");

  await page.getByRole("radio", { name: "L", exact: true }).check();
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("dialog").getByText("Taille : L")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.keyboard.press("Escape");

  await page.goto("/fr/cart");
  await expect(page.getByText("Taille : S")).toBeVisible();
  await expect(page.getByText("Taille : L")).toBeVisible();

  await page.goto("/fr/checkout");
  const email = `tailles.${Date.now() % 1_000_000}@example.com`;
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Nom complet").fill("Hery Rasoa");
  await page.getByLabel("Téléphone", { exact: true }).fill("034 55 666 77");
  await page.getByLabel("Adresse ou lot").fill("Lot IIIB 14");
  await page.getByLabel("Quartier").fill("Mahamasina");
  await page.getByLabel("Ville", { exact: true }).fill("Antananarivo");
  await page.getByLabel("Province", { exact: true }).selectOption("Antananarivo");
  await page.getByRole("radio", { name: /Paiement à la livraison/ }).check();
  await page.getByRole("button", { name: "Valider la commande" }).click();
  await page.waitForURL(/\/fr\/order\/c/);

  const orderId = new URL(page.url()).pathname.split("/").pop()!;
  await expect(page.getByText("Taille : S")).toBeVisible();
  await expect(page.getByText("Taille : L")).toBeVisible();

  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const afterOrder = await db.product.findUniqueOrThrow({
    where: { id: before.id },
    include: { variants: true },
  });
  expect(afterOrder.variants.find((v) => v.label === "S")!.stock).toBe(stockS - 1);
  expect(afterOrder.variants.find((v) => v.label === "L")!.stock).toBe(stockL - 1);
  expect(afterOrder.stock).toBe(before.stock - 2);

  await expect
    .poll(async () => (await readOutbox()).filter((m) => m.subject.includes(order.number) && (m.to === email || m.to === VENDOR)).length)
    .toBe(2);
  const outbox = (await readOutbox()).filter((m) => m.subject.includes(order.number));
  for (const msg of outbox) {
    expect(msg.text).toContain("T-shirt Essentiel blanc (S)");
    expect(msg.text).toContain("T-shirt Essentiel blanc (L)");
  }

  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/fr/admin/orders/${orderId}`);
  const itemsList = page.locator("li[data-customized]");
  await expect(itemsList).toHaveCount(2);
  await expect(itemsList.nth(0)).toContainText("S");
  await expect(itemsList.nth(1)).toContainText("L");

  await page.getByRole("button", { name: "Annuler la commande" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Annuler la commande" }).click();
  await expect(page.getByText("Commande annulée : les articles sont de retour en stock.")).toBeVisible();

  const afterCancel = await db.product.findUniqueOrThrow({
    where: { id: before.id },
    include: { variants: true },
  });
  expect(afterCancel.variants.find((v) => v.label === "S")!.stock).toBe(stockS);
  expect(afterCancel.variants.find((v) => v.label === "L")!.stock).toBe(stockL);
  expect(afterCancel.stock).toBe(before.stock);
  check();
});

test("back-office et accessibilité : doublon refusé, taille épuisée désactivée, cibles tactiles et 320 px", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");

  await page.goto("/fr/admin/products?q=T-shirt Atelier noir");
  await page.getByRole("link", { name: "T-shirt Atelier noir", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "T-shirt Atelier noir" })).toBeVisible();

  await page.getByRole("button", { name: "Ajouter une taille" }).click();
  await page.getByLabel("Taille de la ligne 1").fill("M");
  await page.getByLabel("Stock pour M").fill("3");
  // Après M, la page propose L ; son nom reste modifiable.
  await page.getByRole("button", { name: "Ajouter la taille L" }).click();
  await page.getByLabel("Taille de la ligne 2").fill("m");
  await page.getByLabel("Stock pour m", { exact: true }).fill("1");
  await page.getByRole("button", { name: "Enregistrer" }).last().click();
  await expect(page.getByRole("alert").filter({ hasText: "Deux lignes portent la même taille." })).toBeVisible();
  await expect(page.getByLabel("Taille de la ligne 2")).toBeFocused();

  await page.getByLabel("Taille de la ligne 1").fill("S");
  await page.getByLabel("Stock pour S").fill("0");
  await page.getByLabel("Taille de la ligne 2").fill("M");
  await page.getByLabel("Stock pour M").fill("3");
  await page.getByRole("button", { name: "Enregistrer" }).last().click();
  await page.waitForURL(/\/admin\/products(\?|$)/);
  await expect(page.getByRole("row", { name: /T-shirt Atelier noir/ })).toContainText("S : 0, M : 3");

  await page.goto("/fr/products/t-shirt-atelier-noir");
  await expect(page.getByRole("radio", { name: "S (épuisé)", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: "M", exact: true }).check();
  await expect(page.getByText("Plus que 3 en stock")).toBeVisible();
  await expectAccessible(page, "fiche avec tailles");
  await expectAccessible(page, "fiche avec tailles, cibles tactiles", { rules: ["target-size"] });

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.goto("/fr/admin/products");
  await page.getByRole("link", { name: "T-shirt Essentiel blanc", exact: true }).click();
  await expect(page.getByLabel("Taille de la ligne 1")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  check();
});

test("short : refus sans taille, taille conservée entre onglets et ajout personnalisé au panier", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/products/short-en-coton-tsara");

  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "Choisissez une taille." })).toBeVisible();
  await expect(page.getByRole("radio", { name: "S", exact: true })).toBeFocused();

  await page.getByRole("radio", { name: "M", exact: true }).check();
  await page.getByRole("tab", { name: "Personnaliser" }).click();
  await expect(page.getByRole("radio", { name: "M", exact: true })).toBeChecked();

  await page.getByLabel("Votre texte").fill("Tsara");
  await page.getByRole("button", { name: "Ajouter au panier" }).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Taille : M")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await expect(drawer.getByRole("link", { name: "Short en coton Tsara", exact: true })).toBeVisible();
  await expect(drawer.getByText("Personnalisé : Devant, « Tsara »")).toBeVisible();

  await page.keyboard.press("Escape");
  await expectAccessible(page, "fiche du short avec tailles");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  check();
});

test("couleurs en stock : choix complet exigé, couleur de l'objet et case liées, couleur suivie jusqu'au panier", async ({ page }) => {
  const check = watchErrors(page);
  const short = await db.product.findUniqueOrThrow({ where: { slug: "short-en-coton-tsara" }, include: { variants: true } });
  // Les tailles du short deviennent bleues (S seulement en stock), et il existe aussi en orange (M seulement).
  await db.productVariant.updateMany({ where: { productId: short.id }, data: { color: "bleu", stock: 0 } });
  await db.productVariant.updateMany({ where: { productId: short.id, label: "S" }, data: { stock: 5 } });
  await db.productVariant.createMany({
    data: [
      { productId: short.id, label: "M", color: "orange", stock: 4, position: 10 },
      { productId: short.id, label: "M", color: "noir", stock: 0, position: 11 },
    ],
  });
  try {
    await page.goto("/fr/products/short-en-coton-tsara");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    await page.getByLabel("Votre texte").fill("Tsara");
    await page.getByRole("tab", { name: "Couleur" }).click();
    const tool = page.getByRole("group", { name: /^Couleur de l'objet/ });
    const cell = page.getByRole("group", { name: /^Couleur(?! de)/ });
    await expect(page.getByLabel("Palette libre")).toHaveCount(0);
    await expect(tool.getByRole("radio", { name: "Noir (épuisé)" })).toBeDisabled();

    await cell.getByRole("radio", { name: "Bleu", exact: true }).check();
    await expect(tool.getByRole("radio", { name: "Bleu", exact: true })).toBeChecked();
    await page.getByRole("radio", { name: "S", exact: true }).check();
    // Le S n'est pas en stock en orange : la taille se vide et l'ajout la redemande.
    await tool.getByRole("radio", { name: "Orange", exact: true }).check();
    await expect(cell.getByRole("radio", { name: "Orange", exact: true })).toBeChecked();
    await expect(page.getByRole("radio", { name: "S (épuisé)", exact: true })).not.toBeChecked();
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByRole("alert").filter({ hasText: "Choisissez une taille." })).toBeVisible();
    await expectAccessible(page, "personnalisation avec couleurs en stock");

    await page.getByRole("radio", { name: "M", exact: true }).check();
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByRole("dialog").getByText("Taille : M, couleur : Orange")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await page.goto("/en/cart");
    await expect(page.getByText("Size: M, colour: Orange")).toBeVisible();
  } finally {
    await db.productVariant.deleteMany({ where: { productId: short.id, color: { in: ["orange", "noir"] } } });
    for (const v of short.variants) await db.productVariant.update({ where: { id: v.id }, data: { color: v.color, stock: v.stock } });
  }
  check();
});
