import { expect, test } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { expectAccessible, watchErrors } from "./helpers";

const db = createDb(E2E_DATABASE_URL);
test.use({ viewport: { width: 320, height: 640 } });
test.afterAll(() => db.$disconnect());

test("fiches simples à 320 px : aucun défilement horizontal, même avec un nom très long", async ({ page }) => {
  const check = watchErrors(page);
  const slug = "panier-tresse-soa";
  const avant = await db.product.findUniqueOrThrow({ where: { slug } });
  const sansDebord = async (url: string) => {
    await page.goto(url);
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    // 1 px toléré : arrondi à une densité d'écran fractionnaire (voir mobile-montants.spec.ts).
    expect(largeur, `défilement horizontal sur ${url}`).toBeLessThanOrEqual(1);
    // La section masque ce qui dépasse : on vérifie aussi que le titre tient dans l'écran.
    const titre = await page.getByRole("heading", { level: 1 }).evaluate((h1) => ({ contenu: h1.scrollWidth, place: h1.clientWidth }));
    expect(titre.contenu, `titre coupé sur ${url}`).toBeLessThanOrEqual(titre.place + 1);
  };
  try {
    await db.product.update({ where: { slug }, data: { name: "Grand panier tressé à la main par les artisanes extraordinairement patientes des Hautes Terres, anticonstitutionnellement" } });
    for (const s of [slug, "canape-dune-en-lin", "baskets-riviera-bordeaux"]) for (const locale of ["fr", "en", "mg"]) await sansDebord(`/${locale}/products/${s}`);
  } finally {
    await db.product.update({ where: { slug }, data: { name: avant.name } });
  }
  check();
});

test("fiche simple sur téléphone : accessible, cibles tactiles comprises", async ({ page }) => {
  await page.goto("/fr/products/canape-dune-en-lin");
  await expectAccessible(page, "fiche simple");
  await expectAccessible(page, "fiche simple, cibles tactiles", { rules: ["target-size"] });
});
