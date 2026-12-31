import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { formatDate, formatPrice } from "../src/lib/format";
import { estimateDelivery, madagascarTime } from "../src/lib/shipping";
import { E2E_DATABASE_URL } from "./database";
import { CART_ADD_TIMEOUT, expectAccessible, watchErrors } from "./helpers";

// Fiche d'un produit qu'on ne personnalise pas. Le panier n'est jamais validé : aucun stock n'est consommé.

const db = createDb(E2E_DATABASE_URL);
const CAFE = "/fr/products/cafe-en-grains-des-hautes-terres";
const achat = (page: Page) => page.getByRole("button", { name: /^Mettre dans mon harona/ });
const tasse = (page: Page) => page.getByRole("region", { name: "Avec une tasse à son nom ?" });

test.afterAll(() => db.$disconnect());

test("le total du bouton suit la quantité, et le panier reçoit cette quantité", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto(CAFE);
  await expect(achat(page)).toHaveText("Mettre dans mon harona, 18 000 Ar");
  await page.getByRole("button", { name: "Augmenter la quantité" }).click();
  await page.getByRole("button", { name: "Augmenter la quantité" }).click();
  await expect(achat(page)).toHaveText("Mettre dans mon harona, 54 000 Ar");
  await page.getByRole("button", { name: "Diminuer la quantité" }).click();
  await expect(achat(page)).toHaveText("Mettre dans mon harona, 36 000 Ar");
  await achat(page).click();
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("link", { name: "Café en grains des Hautes Terres", exact: true })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await expect(drawer.getByRole("group", { name: "Quantité pour Café en grains des Hautes Terres" })).toHaveText("2");
  await expect(drawer.getByText("36 000 Ar", { exact: true }).first()).toBeVisible();
  check();
});

test("changer de zone change le jour et le prix ; la livraison est offerte au-delà du seuil", async ({ page }) => {
  const check = watchErrors(page);
  // `admin.spec.ts` supprime des zones du seed : on ajoute la sienne, pour qu'il y ait toujours un choix.
  const ajoutee = await db.shippingZone.create({ data: { name: "Zone de la fiche e2e", priceCents: 1_234_500, minDays: 4, maxDays: 7, position: 98 } });
  try {
    const zones = await db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] });
    const { freeShippingThresholdCents: seuil } = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
    const cafe = await db.product.findUniqueOrThrow({ where: { slug: "cafe-en-grains-des-hautes-terres" } });
    const canape = await db.product.findUniqueOrThrow({ where: { slug: "canape-dune-en-lin" } });
    expect(zones.length).toBeGreaterThan(1);
    expect(cafe.priceCents).toBeLessThan(seuil);
    expect(canape.priceCents).toBeGreaterThanOrEqual(seuil);

    const livraison = page.getByRole("region", { name: "Livraison", exact: true });
    const jour = (zone: (typeof zones)[number]) => `Chez vous vers le ${formatDate(estimateDelivery(madagascarTime(), zone), "fr", "weekday")}`;
    await page.goto(CAFE);
    const choix = livraison.getByLabel("Où ?");
    await expect(choix.getByRole("option")).toHaveText(zones.map((z) => z.name));
    for (const zone of [zones[0], ...zones.slice().reverse()]) {
      await choix.selectOption({ label: zone.name });
      const annonce = livraison.locator("[aria-live=polite]");
      await expect(annonce).toContainText(jour(zone));
      await expect(annonce).toContainText(zone.priceCents === 0 ? "Livraison offerte" : `Livraison ${formatPrice(zone.priceCents)}`);
    }

    await page.goto("/fr/products/canape-dune-en-lin");
    await expect(livraison.locator("[aria-live=polite]")).toContainText(`${jour(zones[0])}Livraison offerte`);
  } finally {
    await db.shippingZone.delete({ where: { id: ajoutee.id } });
  }
  check();
});

test("article épuisé : ni achat, ni jour de livraison, ni tasse à ajouter", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/products/baskets-riviera-bordeaux");
  await expect(page.getByRole("button", { name: "Épuisé" })).toBeDisabled();
  await expect(page.getByText("Momentanément épuisé")).toBeVisible();
  await expect(achat(page)).toHaveCount(0);
  await expect(page.getByText("Chez vous vers le")).toHaveCount(0);
  await expect(tasse(page)).toHaveCount(0);
  await expectAccessible(page, "fiche d'un article épuisé");
  check();
});

test("la tasse n'est proposée que si une tasse est en vente", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto(CAFE);
  await expect(tasse(page).getByRole("link", { name: "Personnaliser la tasse" })).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato?perso=Dada&idee=debout");
  await expectAccessible(page, "fiche simple");

  const mugs = await db.product.findMany({ where: { customTemplate: "mug", status: "ACTIVE" }, select: { id: true } });
  const where = { id: { in: mugs.map((m) => m.id) } };
  try {
    await db.product.updateMany({ where, data: { status: "DRAFT" } });
    await page.goto(CAFE);
    await expect(achat(page)).toBeVisible();
    await expect(tasse(page)).toHaveCount(0);
  } finally {
    await db.product.updateMany({ where, data: { status: "ACTIVE" } });
  }
  check();
});

test("les autres photos se choisissent au clavier", async ({ page }) => {
  await page.goto("/fr/products/canape-dune-en-lin");
  await expect(page.getByRole("img", { name: "Canapé Dune en lin, photo 1" })).toBeVisible();
  const seconde = page.getByRole("button", { name: "Afficher la photo 2 sur 2" });
  await seconde.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("img", { name: "Canapé Dune en lin, photo 2" })).toBeVisible();
  await expect(seconde).toHaveAttribute("aria-current", "true");
  await expectAccessible(page, "fiche avec deux photos et une promotion");
});

test("ni outil de personnalisation, ni 3D, ni moteur de dessin sur la fiche d'un produit simple", async ({ page }) => {
  // Chaînes propres à chaque module, conservées telles quelles par la compilation.
  const MARQUES = { outil: "/api/customizer/upload", "3D": "THREE.WebGLRenderer", moteur: "Canevas 2D indisponible" };
  const charge = async (url: string) => {
    const scripts: Promise<string>[] = [];
    const ecoute = (r: import("@playwright/test").Response) => {
      if (r.request().resourceType() === "script") scripts.push(r.text().catch(() => ""));
    };
    page.on("response", ecoute);
    await page.goto(url, { waitUntil: "networkidle" });
    page.off("response", ecoute);
    const code = (await Promise.all(scripts)).join("\n");
    return Object.entries(MARQUES).filter(([, marque]) => code.includes(marque)).map(([nom]) => nom);
  };
  expect(await charge(CAFE)).toEqual([]);
  // Contrôle : la même recherche trouve bien l'outil et le moteur là où ils servent ; la 3D n'est plus nulle part.
  expect(await charge("/fr/products/tasse-en-gres-vato")).toEqual(["outil", "moteur"]);
});
