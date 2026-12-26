import { expect, test } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { adressePropre, ajouterCreation, ajouterTexte, boutonMettre, boutonRelire, choisirTaille, etabli, mettreAuPanier, onglet, ouvrirEtabli, panneau, relire } from "./etabli";
import { ADMIN, confirmedOrderId, expectAccessible, fillOrder, login, readOutbox, watchErrors } from "./helpers";

const db = createDb(E2E_DATABASE_URL);
const VENDOR = "vendeur@alarobia.example";

test("t-shirt sans taille : L'établi la demande avant la relecture, sans envoyer de fichier", async ({ page }) => {
  const check = watchErrors(page);
  const uploads: string[] = [];
  page.on("request", (req) => {
    if (req.url().includes("/api/customizer/upload")) uploads.push(req.url());
  });
  await ouvrirEtabli(page, "/fr/products/t-shirt-essentiel-blanc?perso=Anjah");
  await expect(boutonRelire(page)).toHaveCount(0);
  const next = etabli(page).getByRole("button", { name: "Choisir la taille" });
  await next.click();
  await expect(etabli(page).getByRole("tab", { name: "Taille", exact: true })).toHaveAttribute("aria-selected", "true");
  await expect(boutonMettre(page)).toHaveCount(0);
  await next.click();
  await expect(panneau(page).getByRole("alert")).toContainText("Il manque la taille");
  await choisirTaille(page, "M");
  await expect(panneau(page).getByRole("alert")).toHaveCount(0);
  await expect(boutonRelire(page)).toBeVisible();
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

  for (const size of ["S", "L"]) {
    const drawer = await ajouterCreation(page, "t-shirt-essentiel-blanc", { prenom: "Anjah", taille: size });
    await expect(drawer.getByText(`Taille : ${size}`, { exact: true })).toBeVisible();
  }

  await page.goto("/fr/cart");
  await expect(page.getByText("Taille : S")).toBeVisible();
  await expect(page.getByText("Taille : L")).toBeVisible();

  await page.goto("/fr/checkout");
  const email = `tailles.${Date.now() % 1_000_000}@example.com`;
  await fillOrder(page, { name: "Hery Rasoa", phone: "034 55 666 77", district: "Mahamasina", landmark: "Lot IIIB 14", email });
  await page.getByRole("radio", { name: "En espèces, à la livraison" }).check();
  await page.getByRole("button", { name: "Commander, payer à la livraison" }).click();
  const orderId = await confirmedOrderId(page);
  await page.goto(`/fr/order/${orderId}`);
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
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Les objets retournent en stock.");
  await dialog.getByRole("button", { name: "Annuler la commande" }).click();
  await expect(page.getByText("Commande annulée.", { exact: true })).toBeVisible();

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
  // La liste d'abord : Safari refuse d'ouvrir une adresse pendant qu'une autre s'affiche encore.
  await expect(page.getByRole("row").first()).toBeVisible();
  await page.goto("/fr/admin/products?q=T-shirt Atelier noir");
  const row = page.getByRole("row", { name: /T-shirt Atelier noir/ });
  await expect(row).toContainText("S 0, M 3");
  // Plusieurs tailles : le stock se change sur la fiche.
  await expect(row.getByRole("link", { name: "Par taille, T-shirt Atelier noir" })).toBeVisible();
  await expect(row.getByRole("textbox")).toHaveCount(0);

  await page.goto("/fr/products/t-shirt-atelier-noir");
  await expect(page.getByRole("radio", { name: "S (épuisé)", exact: true })).toBeDisabled();
  await page.getByRole("radio", { name: "M", exact: true }).check();
  await expect(page.getByText("Plus que 3 en stock")).toBeVisible();
  await expectAccessible(page, "fiche avec tailles");
  await expectAccessible(page, "fiche avec tailles, cibles tactiles", { rules: ["target-size"] });

  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.goto("/fr/admin/products?q=T-shirt Essentiel blanc");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.getByRole("link", { name: "T-shirt Essentiel blanc", exact: true }).click();
  await expect(page.getByLabel("Taille de la ligne 1")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  check();
});

test("short : la taille se garde d'un onglet à l'autre et suit jusqu'au panier", async ({ page }) => {
  const check = watchErrors(page);
  await adressePropre(page);
  await ouvrirEtabli(page, "/fr/products/short-en-coton-tsara");
  await choisirTaille(page, "M");
  await ajouterTexte(page, "Tsara");
  await onglet(page, "Taille");
  await expect(panneau(page).getByRole("button", { name: "M", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expectAccessible(page, "L'établi, tailles du short");

  await relire(page);
  const drawer = await mettreAuPanier(page);
  await expect(drawer.getByText("Taille : M", { exact: true })).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Short en coton Tsara", exact: true })).toBeVisible();
  await expect(drawer.getByText("Personnalisé : devant imprimé, « Tsara »", { exact: true })).toBeVisible();

  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  check();
});

test("couleurs en stock : la couleur de l'objet choisit la case, une taille absente dans cette couleur se redemande, la couleur suit jusqu'au panier", async ({ page }) => {
  const check = watchErrors(page);
  await adressePropre(page);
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
    await ouvrirEtabli(page, "/fr/products/short-en-coton-tsara?perso=Tsara");
    await onglet(page, "Objet");
    const colors = panneau(page).getByRole("group", { name: "Couleur de l’objet" });
    await expect(colors.getByRole("button", { name: "Noir, épuisé" })).toBeDisabled();
    await colors.getByRole("button", { name: "Bleu", exact: true }).click();
    await choisirTaille(page, "S");
    await expect(panneau(page).getByRole("button", { name: /^M/ })).toBeDisabled();
    await expect(boutonRelire(page)).toBeVisible();

    // Le S n'est pas en stock en orange : la taille se vide et la suite la redemande.
    await onglet(page, "Objet");
    await colors.getByRole("button", { name: "Orange", exact: true }).click();
    await expect(boutonRelire(page)).toHaveCount(0);
    await etabli(page).getByRole("button", { name: "Choisir la taille" }).click();
    await expect(panneau(page).getByRole("button", { name: /^S/ })).toBeDisabled();
    await expectAccessible(page, "L'établi, tailles d'une couleur en stock");
    await choisirTaille(page, "M");
    await relire(page);
    const drawer = await mettreAuPanier(page);
    await expect(drawer.getByText("Taille : M, couleur : Orange", { exact: true })).toBeVisible();
    await page.goto("/en/cart");
    await expect(page.getByText("Size: M, colour: Orange")).toBeVisible();
  } finally {
    await db.productVariant.deleteMany({ where: { productId: short.id, color: { in: ["orange", "noir"] } } });
    for (const v of short.variants) await db.productVariant.update({ where: { id: v.id }, data: { color: v.color, stock: v.stock } });
  }
  check();
});
