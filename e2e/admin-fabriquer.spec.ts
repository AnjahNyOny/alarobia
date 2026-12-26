import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, expectAccessible, login, watchErrors } from "./helpers";

/*
 * L'atelier : cocher chaque objet, puis valider la commande entière. Les commandes sont écrites en base, deux objets chacune ;
 * le passage par la boutique est couvert par admin-commandes.spec.ts, les règles par src/lib/__tests__/a-fabriquer.test.ts.
 */

const db = createDb(E2E_DATABASE_URL);
const creees: string[] = [];
test.afterEach(async () => {
  await db.order.deleteMany({ where: { id: { in: creees.splice(0) } } });
});
test.afterAll(() => db.$disconnect());

const texte = { type: "texte", texte: "Lanto", police: "enseigne", couleur: "#111111", taille: 40, x: 50, y: 50 };
const vide = { broderie: false, calques: [] };
const creation = (template: string, broderie: boolean) =>
  JSON.stringify({ template, format: 2, couleur: "blanc", tressage: null, devant: { broderie, calques: [texte] }, dos: vide, surface: { widthMm: 300, heightMm: 400 }, fil: {}, printFront: "perso-11111111-2222-4333-8444-555555555555.png", printBack: null, previewBack: null });

/** Une commande payée, avec un T-shirt à imprimer et une casquette à broder, à finir bien avant toutes les autres. */
async function commande(prenom: string) {
  const [tshirt, casquette] = await Promise.all(["t-shirt-essentiel-blanc", "casquette-en-coton-masoandro"].map((slug) => db.product.findUniqueOrThrow({ where: { slug } })));
  const numero = `AL-${100_000 + Math.floor(Math.random() * 900_000)}`;
  const makeBy = new Date(2020, 0, 6);
  const { id } = await db.order.create({
    data: {
      number: numero,
      status: "PAID",
      paymentMethod: "MVOLA",
      email: "",
      shippingZone: "Antananarivo ville",
      subtotalCents: 5_000_000,
      shippingCents: 0,
      totalCents: 5_000_000,
      fullName: `${prenom} Atelier`,
      phone: "034 21 654 98",
      line1: "",
      city: "",
      district: "Isoraka",
      items: {
        create: [
          { productId: tshirt.id, name: tshirt.name, variantLabel: "M", imageUrl: "/products/mug.jpg", priceCents: 2_500_000, quantity: 1, makeBy, customization: creation("tshirt", false) },
          { productId: casquette.id, name: casquette.name, imageUrl: "/products/mug.jpg", priceCents: 2_500_000, quantity: 1, makeBy, customization: creation("cap", true) },
        ],
      },
    },
  });
  creees.push(id);
  return { id, numero };
}

async function ouvrir(page: Page, filtre = "") {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/fr/admin/make${filtre}`);
}
const objet = (page: Page, prenom: string, nom: string) => page.getByRole("button", { name: new RegExp(`${nom}.*, ${prenom}$`) }).and(page.locator("[aria-pressed]"));
const valider = (page: Page, prenom: string) => page.getByRole("button", { name: new RegExp(`la commande AL-\\d+, ${prenom}$`) });

test("le vendeur coche chaque objet, puis valide la commande ; décocher retire la validation", async ({ page }) => {
  const check = watchErrors(page);
  const { id } = await commande("Lanto");
  await ouvrir(page);
  const [tshirt, casquette] = [objet(page, "Lanto", "T-shirt"), objet(page, "Lanto", "Casquette")];
  await expect(valider(page, "Lanto")).toBeDisabled();
  await expect(tshirt).toHaveText("C'est fait");
  await expectAccessible(page, "à fabriquer");

  // Au clavier : le bouton change d'état et garde le focus, la carte ne bouge pas.
  await tshirt.focus();
  await page.keyboard.press("Enter");
  await expect(tshirt).toHaveAttribute("aria-pressed", "true");
  await expect(tshirt).toHaveText("Fabriqué");
  await expect(tshirt).toBeFocused();
  await expect(valider(page, "Lanto")).toBeDisabled();
  await casquette.click();
  await expect(valider(page, "Lanto")).toBeEnabled();
  await expect.poll(async () => (await db.orderItem.count({ where: { orderId: id, madeAt: null } }))).toBe(0);

  await valider(page, "Lanto").click();
  await expect(valider(page, "Lanto")).toHaveText("Validée");
  await expect.poll(async () => (await db.order.findUniqueOrThrow({ where: { id } })).readyAt).not.toBeNull();
  // Validée, elle reste visible tant qu'elle n'est pas partie.
  await page.reload();
  await expect(valider(page, "Lanto")).toHaveText("Validée");

  await tshirt.click();
  await expect(valider(page, "Lanto")).toBeDisabled();
  await expect.poll(async () => (await db.order.findUniqueOrThrow({ where: { id } })).readyAt).toBeNull();
  check();
});

test("les filtres par technique, l'objet le plus pressé en retard, et le fichier de chaque objet", async ({ page }) => {
  const { id } = await commande("Bodo");
  await ouvrir(page, "?filter=broderie");
  await expect(objet(page, "Bodo", "Casquette")).toBeVisible();
  await expect(objet(page, "Bodo", "T-shirt")).toHaveCount(0);
  await expect(page.locator("main header").getByText(/Commencez par la broderie de Bodo.*devait être finie lundi 6 janvier/)).toBeVisible();
  const fichier = page.getByRole("link", { name: /^Télécharger le fichier, Casquette.*, Bodo$/ });
  await expect(fichier).toHaveAttribute("download", "");
  await expect(fichier).toHaveAttribute("href", new RegExp(`^/api/admin/orders/${id}/items/c\\w+/print$`));
  await page.getByRole("navigation", { name: "Technique" }).getByRole("link", { name: /^À imprimer/ }).click();
  await expect(objet(page, "Bodo", "T-shirt")).toBeVisible();
  await expect(objet(page, "Bodo", "Casquette")).toHaveCount(0);
});

test("une commande partie entre-temps : le refus est dit et l'objet quitte l'écran", async ({ page }) => {
  const { id } = await commande("Naina");
  await ouvrir(page);
  await expect(objet(page, "Naina", "T-shirt")).toBeVisible();
  await db.order.update({ where: { id }, data: { status: "SHIPPED" } });
  await objet(page, "Naina", "T-shirt").click();
  await expect(page.getByText("Cette commande est déjà partie, annulée ou pas encore payée.")).toBeVisible();
  await expect(objet(page, "Naina", "T-shirt")).toHaveCount(0);
  expect(await db.orderItem.count({ where: { orderId: id, madeAt: { not: null } } })).toBe(0);
});
