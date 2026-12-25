import { expect, test } from "@playwright/test";
import { watchErrors } from "./helpers";

test.use({ viewport: { width: 320, height: 640 } });

test("catalogue à 320 px : aucune des deux vues ne déborde, dans les trois langues", async ({ page }) => {
  const check = watchErrors(page);
  for (const locale of ["fr", "en", "mg"]) {
    for (const path of ["/products", "/products?sort=newest", "/products?category=vannerie-textile&stock=1", "/products?q=anticonstitutionnellement"]) {
      await page.goto(`/${locale}${path}`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `défilement horizontal sur /${locale}${path}`).toBeLessThanOrEqual(0);
    }
  }
  check();
});
