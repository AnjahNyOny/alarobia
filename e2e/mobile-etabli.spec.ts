import { expect, test, type Page } from "@playwright/test";
import { boutonRelire, etabli, onglet, ouvrirEtabli, panneau, prix } from "./etabli";

// Confort de L'établi sur téléphone : l'objet est le sujet de l'écran, on sait lequel c'est, et rien n'est caché.

const LANGUES = ["fr", "en", "mg"];
const TSHIRT = "t-shirt-essentiel-blanc";

/** Le texte d'invite et son cadre en pointillés ; `null` quand le cadre est trop étroit pour un texte lisible. */
const invite = (page: Page) =>
  etabli(page).locator("[data-invite]").evaluate((cadre) => {
    const mots = [...cadre.querySelectorAll("span")].find((s) => s.getClientRects().length > 0);
    if (!mots) return null;
    const plage = document.createRange();
    plage.selectNodeContents(mots);
    const [t, c] = [plage.getBoundingClientRect(), cadre.getBoundingClientRect()];
    return { depasse: Math.max(c.left - t.left, t.right - c.right, c.top - t.top, t.bottom - c.bottom), corps: parseFloat(getComputedStyle(mots).fontSize) };
  });

for (const [width, height, haut] of [[390, 664, 200], [390, 750, 290], [390, 844, 320], [360, 640, 180], [320, 568, 145]] as const)
  test(`L'établi à ${width} × ${height} : l'objet fait au moins ${haut} px, le prix et le bouton restent à l'écran`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await ouvrirEtabli(page, `/fr/products/${TSHIRT}`);
    expect((await etabli(page).locator("canvas[role=img]").boundingBox())!.height).toBeGreaterThanOrEqual(haut);
    await expect(prix(page)).toBeInViewport({ ratio: 0.99 });
    await expect(etabli(page).getByRole("button", { name: "Posez d’abord un dessin" })).toBeInViewport({ ratio: 0.99 });
    await expect(panneau(page).getByLabel("C’est pour qui ?")).toBeInViewport({ ratio: 0.99 });
  });

test("L'établi à 390 px : tous les onglets se voient sans défiler et se touchent, dans les trois langues", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  for (const locale of LANGUES) {
    await ouvrirEtabli(page, `/${locale}/products/${TSHIRT}`);
    const onglets = etabli(page).getByRole("tab");
    expect(await onglets.count()).toBeGreaterThanOrEqual(7);
    for (const o of await onglets.all()) {
      const nom = `${locale}, ${await o.textContent()}`;
      const b = (await o.boundingBox())!;
      expect(b.x >= 0 && b.x + b.width <= 390, `à l'écran : ${nom}`).toBe(true);
      expect(Math.min(b.width, b.height), `cible tactile : ${nom}`).toBeGreaterThanOrEqual(44);
    }
  }
});

test("L'établi : le texte d'invite tient dans son cadre, à 12 px au moins, quel que soit l'objet", async ({ page }) => {
  test.slow();
  for (const [width, height] of [[390, 664], [320, 568]] as const) {
    await page.setViewportSize({ width, height });
    for (const locale of LANGUES)
      for (const slug of [TSHIRT, "gourde-isotherme-foret", "coque-de-telephone-finday", "porte-cles-grave-fanalahidy", "cle-usb-bois-et-cuir-tetika", "bougie-veillee"]) {
        await ouvrirEtabli(page, `/${locale}/products/${slug}`);
        const lu = await invite(page);
        const ou = `${locale}, ${slug}, ${width} × ${height}`;
        if (width === 390) expect(lu, `invite lisible : ${ou}`).not.toBeNull();
        if (!lu) continue;
        expect(lu.depasse, `dépasse du cadre : ${ou}`).toBeLessThanOrEqual(0);
        expect(lu.corps, `corps : ${ou}`).toBeGreaterThanOrEqual(12);
      }
  }
});

test("L'établi sur téléphone : le titre de la page se voit et suit l'objet choisi", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await ouvrirEtabli(page, `/fr/products/${TSHIRT}`);
  const titre = page.getByRole("heading", { level: 1 });
  await expect(titre).toHaveText("T-shirt Essentiel blanc");
  await expect(titre).toBeInViewport({ ratio: 0.99 });
  expect((await titre.boundingBox())!.width).toBeGreaterThan(100);
  await onglet(page, "Objet");
  await panneau(page).getByRole("button", { name: "Tasse en grès Vato", exact: true }).click();
  await expect(titre).toHaveText("Tasse en grès Vato");
  await expect(titre).toHaveCount(1);
  await onglet(page, "Idées");
  await panneau(page).getByRole("button", { name: "Letchis" }).click();
  await boutonRelire(page).click();
  await expect(titre).toHaveCount(1);
});
