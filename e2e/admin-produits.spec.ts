import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { POLICES } from "../src/lib/creations/polices";
import { ajouterTexte, champTexte, etabli, ouvrirEtabli, panneau, prix } from "./etabli";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, heavyPhoto, login, naturalSize, sentBytes, UPLOAD_LIMIT, watchErrors } from "./helpers";

// Produits et rayon choisis parce qu'aucune autre spec ne les vérifie (base partagée, rechargée une fois au début).
// Thé noir Matinée : traduit en anglais ; en malgache, les caractéristiques manquent.

test.beforeEach(async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
});

test("traduction d'un produit : onglets de langue, compteur à traduire, nom anglais visible en boutique", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/products?q=Thé noir Matinée");
  const row = page.getByRole("row", { name: /Thé noir Matinée/ });
  await expect(row).toContainText("Malgache à traduire");
  await row.getByRole("link", { name: "Thé noir Matinée", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Thé noir Matinée" })).toBeVisible();

  const english = page.getByRole("tab", { name: /English/ });
  const malagasy = page.getByRole("tab", { name: /Malagasy/ });
  await expect(english).not.toContainText("à traduire");
  await expect(malagasy).toContainText("1 à traduire");

  // Clavier : les flèches passent d'un onglet à l'autre.
  await page.getByRole("tab", { name: "Français" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(english).toBeFocused();
  await expect(english).toHaveAttribute("aria-selected", "true");
  const name = page.getByLabel("Nom (anglais)");
  await expect(name).toBeVisible();
  // Le français reste sous les yeux du traducteur.
  await expect(page.getByRole("tabpanel").getByText("Thé noir Matinée", { exact: true })).toBeVisible();

  // Le compteur suit la saisie.
  const tagline = page.getByLabel("Accroche (anglais)");
  await tagline.fill("");
  await expect(english).toContainText("1 à traduire");
  await tagline.fill("Whole leaf, 100 g tin");
  await expect(english).not.toContainText("à traduire");

  await name.fill("Morning black tea");
  await page.getByRole("button", { name: "Enregistrer" }).last().click();
  await page.waitForURL(/\/admin\/products(\?|$)/);

  await page.goto("/en/products/the-noir-matinee");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Morning black tea");
  await page.goto("/mg/products/the-noir-matinee");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dite mainty Matinée");
  // En malgache, les caractéristiques non traduites restent en français.
  await expect(page.getByRole("region", { name: "Toetoetra" }).getByRole("listitem").first()).toHaveText("Thé noir en feuilles entières");
  check();
});

test("le stock se change dans la liste : clics regroupés, saisie refusée si une commande est passée, stock par couleur", async ({ page }) => {
  const check = watchErrors(page);
  const db = createDb(E2E_DATABASE_URL);
  const slugs = ["casque-mono-filaire", "tablier-de-cuisine-nahandro"];
  const [casque, tablier] = await Promise.all(slugs.map((slug) => db.product.findUniqueOrThrow({ where: { slug }, select: { id: true, name: true, stock: true } })));
  const enBase = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id }, select: { stock: true } })).stock;
  try {
    await db.product.update({ where: { id: casque.id }, data: { stock: 7 } });
    await page.goto(`/admin/products?q=${casque.name}`);
    const row = page.getByRole("row", { name: new RegExp(casque.name) });
    const champ = row.getByRole("textbox", { name: `Stock, ${casque.name}` });
    const moins = row.getByRole("button", { name: `Un de moins, ${casque.name}` });
    await moins.click();
    await moins.click();
    await expect(champ).toHaveValue("5");
    await expect(row).toContainText("Bientôt épuisé");
    await expect.poll(() => enBase(casque.id)).toBe(5);

    // Une commande passe pendant que la page est affichée : la saisie est refusée, la vraie valeur s'affiche.
    await db.product.update({ where: { id: casque.id }, data: { stock: 3 } });
    await champ.fill("40");
    await champ.press("Enter");
    await expect(page.getByText("Le stock a changé entre-temps : il en reste 3.")).toBeVisible();
    await expect(champ).toHaveValue("3");
    await champ.fill("40");
    await champ.press("Enter");
    await expect.poll(() => enBase(casque.id)).toBe(40);

    await db.product.update({ where: { id: tablier.id }, data: { stock: 9, variants: { create: [{ label: "", color: "blanc", stock: 9 }, { label: "", color: "noir", stock: 0, position: 1 }] } } });
    await page.goto(`/admin/products?q=${tablier.name}`);
    const parCouleur = page.getByRole("row", { name: new RegExp(tablier.name) });
    await expect(parCouleur).toContainText("Épuisé en noir");
    await parCouleur.getByRole("button", { name: `Par couleur, ${tablier.name}` }).click();
    const noir = page.getByRole("textbox", { name: `Stock, ${tablier.name}, noir` });
    await noir.fill("4");
    await noir.press("Enter");
    await expect(page.getByText("Épuisé en noir")).toHaveCount(0);
    await expect.poll(() => enBase(tablier.id)).toBe(13);
  } finally {
    await db.productVariant.deleteMany({ where: { productId: tablier.id } });
    for (const p of [casque, tablier]) await db.product.update({ where: { id: p.id }, data: { stock: p.stock } });
    await db.$disconnect();
  }
  check();
});

test("une erreur dans un onglet fermé ouvre cet onglet", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/products/new");
  await page.getByRole("tab", { name: /Malagasy/ }).click();
  // Le nom français, requis, est vide dans l'onglet fermé : le navigateur bloque l'envoi et l'onglet s'ouvre.
  await page.getByRole("button", { name: "Créer le produit" }).last().click();
  await expect(page.getByRole("tab", { name: "Français" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByLabel("Nom", { exact: true })).toBeVisible();

  // Erreur renvoyée par le serveur sur un champ malgache (trop long) : l'onglet malgache s'ouvre et l'erreur se lit.
  await page.getByLabel("Nom", { exact: true }).fill("Natte en vondro");
  await page.getByLabel("Description", { exact: true }).fill("Une natte tressée pour le sol, à poser partout.");
  await page.getByLabel(/Prix de l'objet/).fill("15 000");
  await page.getByLabel("Référence", { exact: true }).fill("AL-TEST-NATTE");
  await page.getByLabel("Rayon").selectOption({ label: "Maison" });
  await page.getByRole("tab", { name: /Malagasy/ }).click();
  // maxlength protège la saisie au clavier ; on le retire pour simuler un envoi qui le contourne.
  const mgName = page.getByLabel("Nom (malgache)");
  await mgName.evaluate((el) => el.removeAttribute("maxlength"));
  await mgName.fill("a".repeat(121));
  await page.getByRole("tab", { name: "Français" }).click();
  await page.getByRole("button", { name: "Créer le produit" }).last().click();
  await expect(page.getByRole("tab", { name: /Malagasy/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("tab", { name: /Malagasy/ })).toContainText("à corriger");
  await expect(page.getByText("120 caractères au maximum.")).toBeVisible();
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Natte en vondro");
  check();
});

test("rendre un produit personnalisable : validation, puis options proposées sur la fiche", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/products/lampadaire-atelier");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Lampadaire Atelier");
  await expect(etabli(page)).toHaveCount(0);

  await page.goto("/admin/products?q=Lampadaire Atelier");
  await page.getByRole("link", { name: "Lampadaire Atelier", exact: true }).click();
  const characters = page.getByRole("textbox", { name: "Caractères Textes" });
  const surcharge = page.getByRole("textbox", { name: "Supplément, en Ar Impression" });
  const shape = page.getByRole("radio", { name: "T-shirt", exact: true });
  await expect(page.getByRole("radio", { name: "Se vend tel quel" })).toBeChecked();
  await expect(characters).toBeHidden();
  await shape.check();
  await page.getByRole("switch", { name: "Photos du client" }).uncheck();
  await characters.fill("0");
  await surcharge.fill("2 000");

  // Ni texte ni image autorisés : refus du serveur, la saisie reste.
  await page.getByRole("button", { name: "Enregistrer" }).last().click();
  await expect(page.getByText("Autorisez au moins un texte ou une image.")).toBeVisible();
  await expect(characters).toBeFocused();
  await expect(shape).toBeChecked();
  await expect(characters).toHaveValue("0");
  await expect(surcharge).toHaveValue("2 000");

  await characters.fill("20");
  await page.getByRole("switch", { name: "Photos du client" }).check();
  await page.getByRole("button", { name: "Enregistrer" }).last().click();
  await page.waitForURL(/\/admin\/products(\?|$)/);

  await ouvrirEtabli(page, "/fr/products/lampadaire-atelier");
  await expect(etabli(page).getByRole("group", { name: "Côté" }).getByRole("button")).toHaveText(["Devant", "Dos"]);
  await expect(etabli(page).getByRole("tab", { name: "Photo", exact: true })).toBeVisible();
  // Texte autorisé, 20 signes au plus ; l'impression coûte le supplément saisi.
  await ajouterTexte(page, "Vingt signes, pas un de plus");
  await expect(champTexte(page)).toHaveValue("Vingt signes, pas un");
  await expect(prix(page)).toHaveText("222 000 Ar");
  check();
});

test("un rayon reçoit un nom anglais, visible dans la navigation en anglais", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/categories");
  await page.getByRole("link", { name: "Modifier Soin" }).click();
  await expect(page.getByRole("heading", { name: "Modifier « Soin »" })).toBeVisible();
  const english = page.getByRole("tab", { name: /English/ });
  await english.click();
  await page.getByLabel("Nom en anglais").fill("Body care");
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Rayon modifié.")).toBeVisible();

  await page.goto("/en/products");
  await expect(page.getByRole("navigation", { name: "Choose an aisle" }).getByRole("link", { name: "Body care" })).toBeVisible();
  check();
});

test("les textes du back-office ne sont envoyés qu'aux pages du back-office", async ({ page }) => {
  // La clé figure dans les messages sérialisés pour le fournisseur client (charge RSC incluse dans le HTML).
  const marker = "fallbackNote";
  await page.goto("/admin/products/new");
  expect(await page.content()).toContain(marker);
  for (const url of ["/fr", "/en/products/the-noir-matinee", "/mg/products?category=soin"]) {
    await page.goto(url);
    // Témoin : les messages de la boutique, eux, sont bien là.
    const html = await page.content();
    expect(html, url).toContain("prenomRepli");
    expect(html, url).not.toContain(marker);
  }
});

test.describe("photos de produits (point de vigilance 11)", () => {
  test("une photo de téléphone de 8 Mo est réduite à 2048 px dans le navigateur, puis envoyée sous 4 Mo", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/admin/products/new");
    const photo = await heavyPhoto(page);
    expect(photo.length).toBeGreaterThan(8 * 1024 * 1024);

    const answered = page.waitForResponse((r) => r.url().endsWith("/api/admin/upload"));
    await page.locator('input[type="file"]').setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: photo });
    const response = await answered;
    // Le corps envoyé est la photo réduite (une centaine de ko au moins), pas l'original.
    const sent = await sentBytes(response.request());
    expect(sent).toBeGreaterThan(100_000);
    expect(sent).toBeLessThan(UPLOAD_LIMIT);
    expect(response.status()).toBe(200);

    const { url } = await response.json();
    const served = await page.request.get(url);
    expect(served.status()).toBe(200);
    expect((await served.body()).length).toBeLessThan(UPLOAD_LIMIT);
    expect(await naturalSize(page, url)).toEqual({ width: 2048, height: 1536 });
    await expect(page.getByRole("img", { name: "Photo 1" })).toBeVisible();
    check();
  });

  test("une photo que le navigateur ne sait pas réduire (AVIF) et qui dépasse 4 Mo est refusée sans être envoyée", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/admin/products/new");
    const sent: string[] = [];
    page.on("request", (r) => r.url().endsWith("/api/admin/upload") && sent.push(r.url()));
    // Signature AVIF, puis du vide jusqu'à 4 Mo + 1 octet : le navigateur ne la réduit pas (format inconnu de `reduceImage`).
    const avif = Buffer.concat([Buffer.from([0, 0, 0, 28]), Buffer.from("ftypavif")]);
    const heavy = Buffer.concat([avif, Buffer.alloc(UPLOAD_LIMIT + 1 - avif.length)]);
    await page.locator('input[type="file"]').setInputFiles({ name: "export.avif", mimeType: "image/avif", buffer: heavy });
    await expect(page.getByText("export.avif : Image trop lourde (4 Mo maximum).")).toBeVisible();
    expect(sent).toEqual([]);
    await expect(page.getByRole("img", { name: "Photo 1" })).toHaveCount(0);
    check();
  });

  test("une photo HEIC de plus de 4 Mo, illisible hors Safari, est refusée pour son format, sans être envoyée", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/admin/products/new");
    const sent: string[] = [];
    page.on("request", (r) => r.url().endsWith("/api/admin/upload") && sent.push(r.url()));
    // Signature HEIC, puis du vide : Chrome ne sait pas la décoder. Le poids n'est pas le vrai problème, le format l'est.
    const heic = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic")]);
    const heavy = Buffer.concat([heic, Buffer.alloc(UPLOAD_LIMIT + 1 - heic.length)]);
    await page.locator('input[type="file"]').setInputFiles({ name: "IMG_0042.HEIC", mimeType: "image/heic", buffer: heavy });
    await expect(page.getByText("IMG_0042.HEIC : Format accepté : JPG, PNG, WebP ou AVIF.")).toBeVisible();
    expect(sent).toEqual([]);
    check();
  });

  test("un envoi direct de plus de 4 Mo est refusé avec son motif", async ({ page }) => {
    // Une vraie photo, alourdie à 4 Mo + 1 octet : seul le poids peut la faire refuser.
    const photo = await readFile(path.join(process.cwd(), "public/products/bougie.jpg"));
    const heavy = Buffer.concat([photo, Buffer.alloc(UPLOAD_LIMIT + 1 - photo.length)]);
    const res = await page.request.post("/api/admin/upload", { multipart: { file: { name: "lourde.jpg", mimeType: "image/jpeg", buffer: heavy } } });
    expect(res.status()).toBe(413);
    expect(await res.json()).toEqual({ error: "Image trop lourde (4 Mo maximum).", code: "tooLarge" });
  });
});

test("le back-office ne reçoit pas les polices de L'établi", async ({ page }) => {
  // Elles viennent de Google Fonts, à la demande ; celle du site est dans ses propres fichiers.
  const google: string[] = [];
  page.on("request", (r) => /^fonts\.(googleapis|gstatic)\.com$/.test(new URL(r.url()).hostname) && google.push(r.url()));
  await page.goto("/admin/products/new", { waitUntil: "networkidle" });
  expect(google).toEqual([]);
  const families = Object.values(POLICES).map((p) => p.famille).filter((f) => f !== POLICES.enseigne.famille);
  const declared = await page.evaluate(() => [...document.fonts].map((f) => f.family.replaceAll('"', "")));
  expect(declared.filter((f) => families.some((name) => f.startsWith(name)))).toEqual([]);

  // Témoin : L'établi, lui, les demande pour peindre ses idées, une fois qu'on y arrive : les univers, en images, sont avant.
  await ouvrirEtabli(page, "/fr/products/tasse-en-gres-vato");
  await panneau(page).getByRole("listitem").last().scrollIntoViewIfNeeded();
  await expect.poll(() => google.length).toBeGreaterThan(0);
});
