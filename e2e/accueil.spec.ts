import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { formatPrice } from "../src/lib/format";
import { E2E_DATABASE_URL } from "./database";
import { attendrePeint, champTexte, etabli, onglet } from "./etabli";
import { expectFocusShown, tabTo, watchErrors } from "./helpers";

// L'accueil : le harona qu'on remplit, les techniques, les idées, et tout ce qui vient de la base.
// Prix du seed, supplément d'impression compris : tasse 15 000, T-shirt 30 000, tote bag 22 000, casquette 29 000 (brodée),
// coussin 36 000, gourde 49 000 Ar.

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

const FIELD = "Votre prénom, ou celui de quelqu'un";
const hero = (page: Page) => page.locator('section[data-entete="orange"]');
const chips = (page: Page) => page.getByRole("list", { name: "Objets à mettre dans le harona" }).getByRole("button");
const chip = (page: Page, name: string) => chips(page).filter({ hasText: name });
const section = (page: Page, id: string) => page.locator(`section[aria-labelledby="${id}-titre"]`);

test("harona : cocher et décocher un objet change ce qu'il contient, le total et le bouton", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr");
  await expect(chips(page)).toHaveText(["Tasse, 15 000 Ar", "T-shirt, 30 000 Ar", "Tote bag, 22 000 Ar", "Casquette, 29 000 Ar", "Coussin, 36 000 Ar", "Gourde, 49 000 Ar"]);
  // Tout est dans le harona au départ, sauf le T-shirt.
  const shirt = hero(page).getByRole("img", { name: "T-shirt personnalisé" });
  await expect(chips(page).and(page.locator('[aria-pressed="true"]'))).toHaveCount(5);
  await expect(chip(page, "T-shirt")).toHaveAttribute("aria-pressed", "false");
  await expect(shirt).toHaveCount(0);
  const total = hero(page).locator("[aria-live=polite]");
  await expect(total).toHaveText("5 objets avec votre création : 151 000 Ar");
  await expect(hero(page).getByRole("link", { name: "Commencer par la tasse" })).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato?idee=maki");

  await chip(page, "T-shirt").click();
  await expect(chip(page, "T-shirt")).toHaveAttribute("aria-pressed", "true");
  await expect(shirt).toBeVisible();
  await expect(total).toHaveText("6 objets avec votre création : 181 000 Ar");

  // Sans la tasse, on commence par l'objet suivant dans l'ordre des puces.
  await chip(page, "Tasse").click();
  await expect(hero(page).getByRole("img", { name: "Tasse personnalisée" })).toHaveCount(0);
  await expect(total).toHaveText("5 objets avec votre création : 166 000 Ar");
  await expect(hero(page).getByRole("link", { name: "Commencer par le T-shirt" })).toHaveAttribute("href", "/fr/products/t-shirt-essentiel-blanc?idee=dada");

  for (const name of ["T-shirt", "Tote bag", "Casquette", "Coussin"]) await chip(page, name).click();
  await expect(total).toHaveText("1 objet avec votre création : 49 000 Ar");
  await expect(hero(page).getByRole("link", { name: "Personnaliser la gourde, 49 000 Ar" })).toHaveAttribute("href", "/fr/products/gourde-isotherme-foret?idee=debout2&couleur=rose");

  // Plus rien : le bouton ne mène nulle part, il ramène aux puces.
  await chip(page, "Gourde").click();
  await expect(total).toHaveText("Votre harona est vide.");
  await expect(hero(page).getByRole("link")).toHaveCount(0);
  await hero(page).getByRole("button", { name: "Choisissez un objet" }).click();
  await expect(chip(page, "Tasse")).toBeFocused();
  check();
});

for (const [width, height] of [[1280, 680], [1440, 860], [1920, 1080]]) {
  test(`le haut de l'accueil occupe exactement l'écran, ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/fr");
    await page.evaluate(() => document.fonts.ready);
    expect(await hero(page).evaluate((el) => Math.round(el.getBoundingClientRect().bottom))).toBe(height);
    await expect(hero(page).getByRole("link", { name: "Commencer par la tasse" })).toBeInViewport({ ratio: 1 });
    await expect(chips(page).last()).toBeInViewport({ ratio: 1 });
  });
}

test("harona au clavier : chaque puce se coche avec Espace, son focus se voit", async ({ page }) => {
  await page.goto("/fr");
  await tabTo(page, chip(page, "T-shirt"), { step: "puce du T-shirt" });
  await page.keyboard.press("Space");
  await expect(chip(page, "T-shirt")).toHaveAttribute("aria-pressed", "true");
  await expect(hero(page).locator("[aria-live=polite]")).toHaveText("6 objets avec votre création : 181 000 Ar");
  // Le bouton suit le champ, avant les puces.
  await tabTo(page, hero(page).getByRole("link", { name: "Commencer par la tasse" }), { back: true, step: "bouton du héros" });
});

test("le prénom suit jusqu'aux fiches : bouton, techniques et idées qui le portent", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr");
  const start = hero(page).getByRole("link", { name: "Commencer par la tasse" });
  const workshop = section(page, "techniques").getByRole("link", { name: "Ouvrir l'atelier" });
  const idea = (title: string) => section(page, "idees").getByRole("link", { name: title });

  // Espaces autour retirés, accents et apostrophe gardés.
  await page.getByLabel(FIELD).fill("  Zoé d'Ivato ");
  const perso = (href: string | null) => new URL(href!, "http://localhost").searchParams.get("perso");
  for (const link of [start, workshop, idea("Doux comme un letchi")]) await expect.poll(async () => perso(await link.getAttribute("href"))).toBe("Zoé d'Ivato");
  // Une création sans prénom ouvre la fiche avec cette idée, sans prénom.
  await expect(idea("Pour un papa qui assume")).toHaveAttribute("href", "/fr/products/t-shirt-essentiel-blanc?idee=dada");

  // Champ vidé : le harona reprend son prénom d'exemple, les liens n'en ont plus.
  await page.getByLabel(FIELD).fill("");
  await expect(hero(page).getByText("Miora", { exact: true })).toBeVisible();
  await expect(start).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato?idee=maki");
  await expect(idea("Doux comme un letchi")).toHaveAttribute("href", "/fr/products/body-bebe-soa?idee=letchi");

  await page.getByLabel(FIELD).fill("Fara");
  await idea("Doux comme un letchi").click();
  await page.waitForURL("**/fr/products/body-bebe-soa?perso=Fara&idee=letchi");
  // L'idée est posée sur le body, avec ce prénom : le verger de letchis est un seul dessin.
  await attendrePeint(page);
  await onglet(page, "Texte");
  await expect(champTexte(page)).toHaveValue("Fara");
  await expect(etabli(page).locator('[data-calque="dessin"]')).toHaveCount(1);
  check();
});

test("techniques au clavier : une seule ouverte à la fois, l'exemple change, la page ne saute pas", async ({ page }) => {
  await page.goto("/fr");
  const techniques = section(page, "techniques");
  const words = techniques.getByRole("button", { name: "Des mots" });
  await expect(words).toHaveAttribute("aria-expanded", "true");
  await expect(techniques.getByRole("button")).toHaveCount(6);
  const height = () => techniques.evaluate((el) => el.getBoundingClientRect().height);
  // La police de remplacement a les mêmes largeurs, mais on compare des hauteurs prises avec la même.
  await page.evaluate(() => document.fonts.ready);
  const before = await height();

  await tabTo(page, words, { step: "techniques" });
  for (const [name, key, detail, picture, slug, idee] of [
    ["Vos photos", "Enter", "Découpées en cœur", "Tasse personnalisée", "tasse-en-gres-vato", "photo"],
    ["Des dessins", "Space", "Taxi-be, zébu, maki", "Tote bag personnalisé", "tote-bag-en-coton-lamba", "letchi"],
    ["Des formes", "Enter", "Cœurs, éclairs", "Coussin personnalisé", "coussin-personnalise-fialana", "tiako&couleur=jaune"],
    ["De la broderie", "Space", "À partir de 5 000 Ar.", "Casquette personnalisée", "casquette-en-coton-masoandro", "harona&couleur=rose"],
    ["Un tressage", "Enter", "Le motif du harona", "Coussin personnalisé", "coussin-personnalise-fialana", "tresse"],
  ]) {
    await page.keyboard.press("Tab");
    const button = techniques.getByRole("button", { name });
    await expect(button).toBeFocused();
    await expectFocusShown(page, name);
    await page.keyboard.press(key);
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await expect(techniques.locator('button[aria-expanded="true"]')).toHaveCount(1);
    // Le texte annoncé par aria-controls est celui qu'on voit.
    const panel = page.locator(`[id="${await button.getAttribute("aria-controls")}"]`);
    await expect(panel.locator("p:not([aria-hidden])")).toContainText(detail);
    await expect(panel.locator("p:not([aria-hidden])")).toBeVisible();
    await expect(techniques.getByRole("img")).toHaveAccessibleName(picture);
    await expect(techniques.getByRole("link", { name: "Ouvrir l'atelier" })).toHaveAttribute("href", `/fr/products/${slug}?idee=${idee}`);
    expect(Math.abs((await height()) - before), `hauteur de la section, « ${name} » ouvert`).toBeLessThanOrEqual(1);
  }
});

test("un produit retiré de la vente, ou épuisé, disparaît de tout l'accueil", async ({ page }) => {
  const check = watchErrors(page);
  const slug = "gourde-isotherme-foret";
  // SQL brut : `updatedAt` ne bouge pas, la base est rendue telle quelle.
  const [before] = await db.$queryRaw<{ status: string; stock: number }[]>`SELECT status, stock FROM "Product" WHERE slug = ${slug}`;
  const main = page.getByRole("main");
  const zoky = section(page, "offrir").getByRole("link", { name: "Pour Zoky" });
  const bottles = main.getByRole("img", { name: "Gourde personnalisée" });

  await page.goto("/fr");
  await expect(chips(page)).toHaveCount(6);
  await expect(zoky).toContainText("un T-shirt et une gourde");
  // Dans le harona du héros et dans celui du mercredi.
  await expect(bottles).toHaveCount(2);
  try {
    for (const change of [() => db.$executeRaw`UPDATE "Product" SET status = 'DRAFT' WHERE slug = ${slug}`, () => db.$executeRaw`UPDATE "Product" SET status = ${before.status}, stock = 0 WHERE slug = ${slug}`]) {
      await change();
      await page.goto("/fr");
      await expect(chips(page)).toHaveCount(5);
      await expect(chip(page, "Gourde")).toHaveCount(0);
      await expect(hero(page).locator("[aria-live=polite]")).toHaveText("4 objets avec votre création : 102 000 Ar");
      await expect(bottles).toHaveCount(0);
      await expect(main.getByText(/gourde/i)).toHaveCount(0);
      await expect(main.locator(`a[href*="${slug}"]`)).toHaveCount(0);
      // Le harona de Zoky reste, avec l'objet restant et sa seule somme.
      await expect(zoky).toContainText("un T-shirt");
      await expect(zoky).toContainText("30 000 Ar en tout");
    }
  } finally {
    await db.$executeRaw`UPDATE "Product" SET status = ${before.status}, stock = ${before.stock} WHERE slug = ${slug}`;
  }
  await page.goto("/fr");
  await expect(chip(page, "Gourde")).toHaveCount(1);
  check();
});

test("« Partout sur l'île » : les zones actives de la base, leur prix, et pas les autres", async ({ page }) => {
  // `admin.spec.ts` supprime des zones du seed : on ajoute les siennes et on compare à la base.
  const added = await db.shippingZone.createManyAndReturn({
    data: [
      { name: "Zone ouverte e2e", priceCents: 1_234_500, minDays: 4, maxDays: 7, position: 98 },
      { name: "Zone fermée e2e", priceCents: 900_000, minDays: 4, maxDays: 7, position: 99, active: false },
    ],
  });
  try {
    const zones = await db.shippingZone.findMany({ where: { active: true }, orderBy: [{ position: "asc" }, { name: "asc" }] });
    await page.goto("/fr");
    const island = section(page, "ile");
    await expect(island.locator("dt")).toHaveText(zones.map((z) => z.name));
    const row = island.locator("dl > div").filter({ hasText: "Zone ouverte e2e" });
    await expect(row).toContainText(formatPrice(1_234_500, "MGA", "fr").replace(/\s/g, " "));
    await expect(row).toContainText(/4 à 7 jours/);
    // La date promise porte la première zone de la liste.
    await expect(island.getByText(/^Un T-shirt imprimé commandé aujourd'hui arrive au plus tard le /)).toContainText(`à ${zones[0].name}.`);
  } finally {
    await db.shippingZone.deleteMany({ where: { id: { in: added.map((z) => z.id) } } });
  }
});

test("sans broderie ni tressage en vente, l'accueil et l'aide n'en parlent pas, et montrent des dessins imprimés", async ({ page }) => {
  const check = watchErrors(page);
  const [brodes, tresses] = await Promise.all([
    db.product.findMany({ where: { customEmbroidery: true }, select: { id: true } }),
    db.product.findMany({ where: { customWeaving: true }, select: { id: true } }),
  ]);
  const cles = (lignes: { id: string }[]) => ({ id: { in: lignes.map((l) => l.id) } });
  try {
    await db.product.updateMany({ data: { customEmbroidery: false, customWeaving: false } });
    await page.goto("/fr");
    await expect(section(page, "techniques").getByRole("button")).toHaveText(["Des mots", "Vos photos", "Des dessins", "Des formes"]);
    await expect(page.getByRole("link", { name: "Broder un objet" })).toHaveCount(0);
    await expect(page.getByRole("main")).not.toContainText(/brod[ée]/i);
    await expect(hero(page).getByRole("img", { name: "Casquette personnalisée" })).toHaveAttribute("src", /casquette-royal-miora-ffc933-imprime/);
    // 24 000 Ar et 4 000 Ar d'impression : le prix de L'établi, sans broderie.
    await expect(chip(page, "Casquette")).toHaveText("Casquette, 28 000 Ar");
    await page.goto("/fr/help");
    await expect(page.getByRole("main")).not.toContainText(/brod[ée]/i);
  } finally {
    await db.product.updateMany({ where: cles(brodes), data: { customEmbroidery: true } });
    await db.product.updateMany({ where: cles(tresses), data: { customWeaving: true } });
  }
  check();
});

test("cadeaux, broderie, groupe et mercredi mènent où ils le disent", async ({ page }) => {
  const check = watchErrors(page);
  const { contactEmail } = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { contactEmail: true } });
  await page.goto("/fr");
  const gifts = section(page, "offrir");
  await expect(gifts.getByRole("listitem")).toHaveCount(4);
  // Le prénom du cadeau, pas celui du champ.
  await expect(gifts.getByRole("link", { name: "Pour Neny" })).toHaveAttribute("href", /\/fr\/products\/[a-z0-9-]+\?perso=Neny&idee=tresse$/);
  // La page Offrir : depuis la section, et depuis l'en-tête (offrir-mercredi.spec.ts pour ce qu'elle contient).
  await expect(gifts.getByRole("link", { name: "Composer un harona à offrir" })).toHaveAttribute("href", "/fr/gifts");
  await expect(page.getByRole("banner").getByRole("link", { name: "Offrir", exact: true })).toHaveAttribute("href", "/fr/gifts");

  await expect(page.getByRole("link", { name: "Broder un objet" })).toHaveAttribute("href", "/fr/products/casquette-en-coton-masoandro?idee=ecusson");
  await expect(page.getByRole("link", { name: "Nous écrire pour un groupe" })).toHaveAttribute("href", `mailto:${contactEmail}?subject=Commande%20pour%20un%20groupe`);
  await expect(page.getByRole("link", { name: "Voir toutes les idées" })).toHaveAttribute("href", "/fr/products");
  await page.getByRole("link", { name: "Voir les nouveautés" }).click();
  await page.waitForURL("**/fr/wednesday");
  check();
});

test.describe("moins d'animations", () => {
  test.use({ reducedMotion: "reduce" });

  test("un objet entre dans le harona sans tomber", async ({ page }) => {
    await page.goto("/fr");
    await chip(page, "T-shirt").click();
    const shirt = hero(page).getByRole("img", { name: "T-shirt personnalisé" });
    await expect(shirt).toBeVisible();
    // Le cadre placé dans le harona porte la transition de chute.
    const longest = await shirt.evaluate((el) => {
      let max = 0;
      for (let node = el.parentElement; node && !node.matches("section"); node = node.parentElement)
        max = Math.max(max, ...getComputedStyle(node).transitionDuration.split(",").map((d) => parseFloat(d) * (d.trim().endsWith("ms") ? 1 : 1000)));
      return max;
    });
    expect(longest, "durée de la chute (ms)").toBeLessThanOrEqual(10);
  });
});
