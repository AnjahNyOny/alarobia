import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test("mobile : pas de défilement horizontal, menu utilisable", async ({ page }) => {
  const check = watchErrors(page);
  for (const url of ["/", "/products", "/products/veste-sully-en-cuir", "/cart", "/help"]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `défilement horizontal sur ${url}`).toBeLessThanOrEqual(0);
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  // Le menu mène au catalogue, où sont les rayons.
  await page.getByRole("dialog").getByRole("link", { name: "Personnaliser", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("main").getByRole("link", { name: "Maison", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Maison" })).toBeVisible();
  check();
});

test("mobile : les zones de livraison tiennent dans l'écran, prix compris", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/help");
  const zones = page.locator("#livraison dl > div");
  await expect(zones.first()).toBeVisible();
  for (const zone of await zones.all()) {
    const right = await zone.evaluate((el) => Math.max(...[...el.children].map((c) => c.getBoundingClientRect().right)));
    expect(right, (await zone.textContent())!).toBeLessThanOrEqual(320);
  }
});

test("mobile : pages d'information et page introuvable sans défilement horizontal à 320 px, dans les trois langues", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const locale of ["fr", "en", "mg"])
    for (const path of ["/help", "/about", "/legal", "/page-qui-n-existe-pas"]) {
      await page.goto(`/${locale}${path}`);
      // Les sections cachent ce qui dépasse : on mesure aussi les titres, que `scrollWidth` de la page ne verrait pas.
      const over = await page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        return [document.documentElement.scrollWidth - width, ...[...document.querySelectorAll("main :is(h1, h2)")].map((el) => el.scrollWidth - el.clientWidth)];
      });
      expect(Math.max(...over), `/${locale}${path}`).toBeLessThanOrEqual(1);
    }
});
