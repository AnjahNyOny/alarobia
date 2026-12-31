import { expect, test, type Page } from "@playwright/test";
import { watchErrors } from "./helpers";

// L'accueil sur les plus petits téléphones encore courants : 320 px de large, dans les trois langues.
test.use({ viewport: { width: 320, height: 640 } });

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/**
 * Textes coupés par le bord de l'écran. Les sections cachent ce qui dépasse (`overflow-hidden`) : un titre trop long
 * serait rogné sans élargir la page, `scrollWidth` ne le voit pas. On mesure donc chaque ligne de texte, hors des
 * rangées qui défilent au doigt et du décor (`aria-hidden`).
 */
const cutTexts = (page: Page, root = "body") =>
  page.locator(root).evaluate((container) => {
    const width = document.documentElement.clientWidth;
    const scrolls = (el: Element | null): boolean => !!el && el !== document.body && (/auto|scroll/.test(getComputedStyle(el).overflowX) && el.scrollWidth > el.clientWidth ? true : scrolls(el.parentElement));
    const cut: string[] = [];
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const parent = node.parentElement!;
      if (!node.textContent?.trim() || parent.closest("script, style, .sr-only, [aria-hidden=true]") || !parent.checkVisibility({ visibilityProperty: true }) || scrolls(parent)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      // 1 px toléré : positions arrondies à une densité d'écran fractionnaire.
      if ([...range.getClientRects()].some((r) => r.width > 0 && (r.left < -1 || r.right > width + 1))) cut.push(node.textContent.trim().slice(0, 60));
    }
    return cut;
  });

for (const [locale, field, menu] of [
  ["fr", "Votre prénom, ou celui de quelqu'un", "Ouvrir le menu"],
  ["en", "Your first name, or someone else's", "Open menu"],
  ["mg", "Ny anaranao, na ny an'olon-kafa", "Sokafy ny menio"],
] as const) {
  test(`accueil à 320 px (${locale}) : rien ne déborde, aucun texte coupé, menu compris`, async ({ page }) => {
    const check = watchErrors(page);
    await page.goto(`/${locale}`);
    await page.evaluate(() => document.fonts.ready);
    expect(await overflow(page), "défilement horizontal").toBeLessThanOrEqual(1);
    expect(await cutTexts(page), "textes coupés").toEqual([]);

    // Le prénom le plus long que le champ accepte, sans espace où couper.
    await page.getByLabel(field).fill("Wwwwwwwwwwwwwwwwwwww");
    await expect(page.getByLabel(field)).toHaveValue("W".padEnd(16, "w"));
    expect(await overflow(page), "défilement horizontal, prénom long").toBeLessThanOrEqual(1);
    expect(await cutTexts(page), "textes coupés, prénom long").toEqual([]);

    await page.getByRole("button", { name: menu }).click();
    await expect(page.getByRole("dialog").getByRole("navigation").first()).toBeVisible();
    await expect.poll(() => cutTexts(page, '[role="dialog"]'), { message: "liens du menu coupés" }).toEqual([]);
    check();
  });
}

test("accueil à 320 px : puces, idées et cadeaux se parcourent au doigt, le total suit", async ({ page }) => {
  await page.goto("/fr");
  const hero = page.locator('section[data-entete="orange"]');
  const last = hero.getByRole("button", { name: /^Gourde/ });
  await expect(last).not.toBeInViewport();
  await last.tap();
  await expect(last).toHaveAttribute("aria-pressed", "false");
  await expect(hero.locator("[aria-live=polite]")).toHaveText("4 objets avec votre création : 102 000 Ar");

  for (const [row, card] of [
    ["Prenez une idée, changez tout.", "Doux comme un letchi"],
    ["Pour qui, celui-là ?", "Pour Bebe"],
  ]) {
    const region = page.getByRole("region", { name: row }).filter({ has: page.locator("li") }).last();
    await expect(region.getByRole("link", { name: card })).not.toBeInViewport();
    // Une rangée qui défile se parcourt aussi au clavier : elle prend le focus.
    await region.focus();
    await expect(region).toBeFocused();
    await region.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    await region.getByRole("link", { name: card }).scrollIntoViewIfNeeded();
    await expect(region.getByRole("link", { name: card })).toBeInViewport();
    expect(await overflow(page), row).toBeLessThanOrEqual(1);
  }
});

// Hauteurs réellement visibles, barres du navigateur déduites : iPhone de 390 px, Android courant.
for (const [width, height] of [[390, 664], [360, 640]]) {
  test(`accueil à ${width} × ${height} : le champ du prénom et le bouton se voient sans défiler, la section suivante non`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    for (const [locale, field] of [["fr", "Votre prénom, ou celui de quelqu'un"], ["mg", "Ny anaranao, na ny an'olon-kafa"]]) {
      await page.goto(`/${locale}`);
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByLabel(field), `champ, ${locale}`).toBeInViewport({ ratio: 1 });
      const heros = page.locator('section[data-entete="orange"]');
      await expect(heros.locator('a[href*="/products/"]'), `bouton, ${locale}`).toBeInViewport({ ratio: 1 });
      await expect(page.locator('section[aria-labelledby="techniques-titre"]'), `section suivante, ${locale}`).not.toBeInViewport();
    }
  });
}
