import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, watchErrors } from "./helpers";

// « Offrir » et « Ce mercredi » sur un téléphone de 320 px, dans les trois langues : débordement, textes coupés, axe, cibles.
test.use({ viewport: { width: 320, height: 640 } });

/** Lignes de texte et images qui dépassent de l'écran, hors des rangées qui défilent : les sections cachent ce qui dépasse, `scrollWidth` ne le voit pas. */
const coupes = (page: Page) =>
  page.locator("main").evaluate((main) => {
    const largeur = document.documentElement.clientWidth;
    const defile = (el: Element | null): boolean => !!el && el !== document.body && ((/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth) || defile(el.parentElement));
    const dehors = (rects: Iterable<DOMRect>) => [...rects].some((r) => r.width > 0 && (r.left < -1 || r.right > largeur + 1));
    const trouves: string[] = [];
    const textes = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let noeud = textes.nextNode(); noeud; noeud = textes.nextNode()) {
      const parent = noeud.parentElement!;
      if (!noeud.textContent?.trim() || parent.closest("script, style, .sr-only") || defile(parent)) continue;
      const etendue = document.createRange();
      etendue.selectNodeContents(noeud);
      if (dehors(etendue.getClientRects())) trouves.push(noeud.textContent.trim().slice(0, 60));
    }
    for (const image of main.querySelectorAll("img, canvas")) if (!defile(image) && dehors(image.getClientRects())) trouves.push((image as HTMLImageElement).currentSrc);
    return trouves;
  });

async function controler(page: Page, ecran: string) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${ecran} : défilement horizontal`).toBeLessThanOrEqual(1);
  expect(await coupes(page), `${ecran} : hors de l'écran`).toEqual([]);
}

for (const [locale, champ] of [
  ["fr", "Le nom sur le harona"],
  ["en", "The name on the harona"],
  ["mg", "Ny anarana eo amin'ny harona"],
] as const) {
  test(`offrir et mercredi à 320 px (${locale})`, async ({ page }) => {
    const check = watchErrors(page);
    await page.goto(`/${locale}/gifts`);
    await controler(page, "offrir");
    await expectAccessible(page, "offrir");
    await expectAccessible(page, "offrir, cibles tactiles", { rules: ["target-size"] });
    await page.getByLabel(champ).fill("Wwwwwwwwwwwwwwwwwwww");
    await controler(page, "offrir, nom long");

    await page.goto(`/${locale}/wednesday`);
    await controler(page, "mercredi");
    await expectAccessible(page, "mercredi");
    await expectAccessible(page, "mercredi, cibles tactiles", { rules: ["target-size"] });
    check();
  });
}

test("offrir au doigt : un harona hors de l'écran se choisit", async ({ page }) => {
  await page.goto("/fr/gifts");
  const bebe = page.getByRole("link", { name: "Pour Bebe" });
  await expect(bebe).not.toBeInViewport();
  await bebe.scrollIntoViewIfNeeded();
  await bebe.tap();
  await expect(page.getByLabel("Le nom sur le harona")).toHaveValue("Bebe");
  await expect(page.getByRole("heading", { name: "À son nom", exact: true })).toBeInViewport();
});
