import { expect, test } from "@playwright/test";
import { adressePropre, boutonMettre, boutonRelire, etabli, mettreAuPanier, ouvrirEtabli, panneau, prix, relire } from "./etabli";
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

test("mobile : L'établi à 320 px, rien ne déborde, le prix et le bouton principal restent à l'écran", async ({ page }) => {
  const check = watchErrors(page);
  await adressePropre(page);
  await page.setViewportSize({ width: 320, height: 640 });
  const tient = async (ou: string) => {
    const deborde = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(deborde, `défilement horizontal : ${ou}`).toBeLessThanOrEqual(1);
    // Le panneau et la scène masquent ce qui sort : on cherche aussi ce qui y est coupé, hors rangées qui défilent.
    const coupes = await panneau(page).evaluate((p) => {
      const { left, right } = p.getBoundingClientRect();
      return [...p.querySelectorAll<HTMLElement>("button, input:not([type=file]), h2, h3, p, dt, dd")].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && (r.left < left - 1 || r.right > right + 1);
      }).map((e) => e.getAttribute("aria-label") ?? e.textContent);
    });
    expect(coupes, `coupé dans le panneau : ${ou}`).toEqual([]);
    await expect(prix(page), `prix : ${ou}`).toBeInViewport({ ratio: 0.99 });
  };
  for (const locale of ["fr", "en", "mg"]) {
    await ouvrirEtabli(page, `/${locale}/products/t-shirt-essentiel-blanc?perso=Anjah`);
    for (const o of ["idees", "texte", "photo", "dessin", "forme", "objet", "taille"]) {
      await page.locator(`#etabli-onglet-${o}`).click();
      await expect(page.locator(`#etabli-onglet-${o}`)).toHaveAttribute("aria-selected", "true");
      await tient(`${locale}, onglet ${o}`);
    }
  }
  await ouvrirEtabli(page, "/fr/products/tasse-en-gres-vato?perso=Anjah");
  await expect(boutonRelire(page)).toBeInViewport({ ratio: 0.99 });
  await relire(page);
  await tient("relecture");
  await expect(boutonMettre(page)).toBeInViewport({ ratio: 0.99 });
  const tiroir = await mettreAuPanier(page);
  await expect(tiroir.getByText("Personnalisé : devant imprimé, « Anjah »", { exact: true })).toBeVisible();
  check();
});

test("mobile : au doigt, un texte se choisit et se déplace sans faire défiler la page", async ({ page }) => {
  const check = watchErrors(page);
  await ouvrirEtabli(page, "/fr/products/t-shirt-essentiel-blanc?perso=Anjah");
  const calque = etabli(page).locator('[data-calque="texte"]');
  const avant = (await calque.boundingBox())!;
  const [x, y] = [avant.x + avant.width / 2, avant.y + avant.height / 2];
  const cdp = await page.context().newCDPSession(page);
  const doigt = (type: "touchStart" | "touchMove" | "touchEnd", dy = 0) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: y + dy }] });
  await doigt("touchStart");
  for (const dy of [-8, -16, -24, -32]) await doigt("touchMove", dy);
  await doigt("touchEnd");
  await expect(etabli(page).getByRole("tab", { name: "Texte" })).toHaveAttribute("aria-selected", "true");
  await expect.poll(async () => (await calque.boundingBox())!.y).toBeLessThan(avant.y - 20);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  check();
});

test("mobile : L'établi sur un petit écran, les raccourcis ne cachent pas le texte posé sur l'objet", async ({ page }) => {
  await adressePropre(page);
  for (const [width, height] of [[390, 664], [360, 640], [320, 640]])
    for (const slug of ["tasse-en-gres-vato", "t-shirt-essentiel-blanc"]) {
      await page.setViewportSize({ width, height });
      await ouvrirEtabli(page, `/fr/products/${slug}?perso=Fara`);
      await etabli(page).getByRole("tab", { name: "Texte", exact: true }).click();
      const calque = etabli(page).locator('[data-calque="texte"]').first();
      await expect(calque).toBeVisible();
      const texte = (await calque.boundingBox())!;
      await etabli(page).getByRole("button", { name: "Plus petit", exact: true }).click();
      const annuler = (await etabli(page).getByRole("button", { name: "Annuler le dernier changement" }).boundingBox())!;
      const copier = (await etabli(page).getByRole("button", { name: "Copier", exact: true }).boundingBox())!;
      expect(copier.y, `« Copier » sous la flèche « Annuler », ${slug} à ${width} × ${height}`).toBeGreaterThanOrEqual(annuler.y + annuler.height - 1);
      for (const nom of ["Plus petit", "Plus grand", "Copier", "Retirer"]) {
        const b = (await etabli(page).getByRole("button", { name: nom, exact: true }).first().boundingBox())!;
        const croise = b.x < texte.x + texte.width - 1 && b.x + b.width > texte.x + 1 && b.y < texte.y + texte.height - 1 && b.y + b.height > texte.y + 1;
        expect(croise, `« ${nom} » sur le texte, ${slug} à ${width} × ${height}`).toBe(false);
        expect(b.x >= 0 && b.x + b.width <= width, `« ${nom} » dans l'écran, ${slug} à ${width} px`).toBe(true);
      }
    }
});
