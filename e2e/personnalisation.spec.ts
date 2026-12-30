import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { formatPrice } from "../src/lib/format";
import { E2E_DATABASE_URL } from "./database";
import { adressePropre, attendrePeint, boutonMettre, boutonRelire, champTexte, choisirTaille, etabli, mettreAuPanier, onglet, ouvrirEtabli, panneau, prix, relire } from "./etabli";
import { ADMIN, confirmedOrderId, fillOrder, heavyPhoto, login, naturalSize, sentBytes, UPLOAD_LIMIT, watchErrors } from "./helpers";

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

// Images minimales mais réelles : un PNG d'un pixel, et de quoi tromper un contrôle fait sur le nom ou le type annoncé.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>alert(1)</script></svg>');
const HEIC = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from("ftypheic"), Buffer.from([0, 0, 0, 0]), Buffer.from("mif1heic")]);
const UPLOAD = "/api/customizer/upload";
const CUSTOM_FILE = /^perso-[0-9a-f-]{36}\.(jpg|png|webp)$/;

test.describe("envoi d'image par un visiteur (point de vigilance 2)", () => {
  test("une image valide est enregistrée sous un nom généré par le serveur, puis servie comme image", async ({ request }) => {
    const res = await request.post(UPLOAD, { multipart: { file: { name: "../../etc/passwd.jpg", mimeType: "image/jpeg", buffer: PNG } } });
    expect(res.status()).toBe(200);
    const body = await res.json();
    // Le nom et le type annoncés (« .jpg », image/jpeg) sont ignorés : c'est un PNG, il est rangé comme tel.
    expect(body.name).toMatch(CUSTOM_FILE);
    expect(body.name.endsWith(".png")).toBe(true);
    expect(body).toMatchObject({ url: `/uploads/${body.name}`, width: 1, height: 1 });

    const served = await request.get(body.url);
    expect(served.status()).toBe(200);
    expect(served.headers()["content-type"]).toBe("image/png");
    expect(served.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("un SVG déguisé en photo est refusé avec son motif", async ({ request }) => {
    const res = await request.post(UPLOAD, { multipart: { file: { name: "photo.jpg", mimeType: "image/jpeg", buffer: SVG } } });
    expect(res.status()).toBe(415);
    expect(await res.json()).toEqual({ error: "type" });
  });

  test("une photo HEIC d'iPhone est refusée avec un motif à part", async ({ request }) => {
    const res = await request.post(UPLOAD, { multipart: { file: { name: "IMG_0042.HEIC", mimeType: "image/heic", buffer: HEIC } } });
    expect(res.status()).toBe(415);
    expect(await res.json()).toEqual({ error: "heic" });
  });

  test("un fichier de plus de 4 Mo est refusé", async ({ request }) => {
    // 4 Mo + 1 octet : la limite tient compte de l'hébergeur (requête de 6 Mo au plus, fichier encodé en Base64).
    const heavy = Buffer.concat([PNG, Buffer.alloc(UPLOAD_LIMIT + 1 - PNG.length)]);
    const res = await request.post(UPLOAD, { multipart: { file: { name: "photo.png", mimeType: "image/png", buffer: heavy } } });
    expect(res.status()).toBe(413);
    expect(await res.json()).toEqual({ error: "tooLarge" });
  });

  test("un envoi sans fichier est refusé", async ({ request }) => {
    const res = await request.post(UPLOAD, { multipart: { autre: "champ" } });
    expect(res.status()).toBe(400);
    expect(await res.json()).toEqual({ error: "missing" });
  });
});

const TASSE = "/fr/products/tasse-en-gres-vato";
const TSHIRT = "/fr/products/t-shirt-essentiel-blanc";

/** Photo de 1000 × 1000 : un disque orange sur un fond blanc uni, que le détourage retire sans modèle à télécharger. */
async function disqueOrange(page: Page) {
  const base64 = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 1000;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1000, 1000);
    ctx.fillStyle = "#ff5a36";
    ctx.arc(500, 500, 300, 0, 2 * Math.PI);
    ctx.fill();
    return canvas.toDataURL("image/png").split(",")[1];
  });
  return { name: "disque.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

type Teinte = "bleu" | "orange" | "rose" | "noir";
/** Part de l'objet peinte dans cette teinte, en pour mille : ce que le client voit vraiment sur le canevas. */
function peint(page: Page, teinte: Teinte) {
  return etabli(page)
    .locator("canvas[role=img]")
    .first()
    .evaluate((canvas: HTMLCanvasElement, teinte) => {
      const { data } = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      let n = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b, a] = [data[i], data[i + 1], data[i + 2], data[i + 3]];
        if (a < 200) continue;
        if (teinte === "bleu" ? b > 150 && b - r > 90 : teinte === "orange" ? r > 170 && r - b > 110 && g < 170 : teinte === "rose" ? r > 170 && r - g > 110 && b > 80 : Math.max(r, g, b) < 60) n++;
      }
      return (1000 * n) / (canvas.width * canvas.height);
    }, teinte);
}
const expectPeint = (page: Page, teinte: Teinte) => expect.poll(() => peint(page, teinte), { message: `du ${teinte} sur l'objet` });

test.describe("L'établi", () => {
  test.beforeEach(({ page }) => adressePropre(page));

  test("une idée, puis un prénom : la relecture réclame le prénom oublié, et le panier reçoit la tasse au prix annoncé", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, TASSE);
    await expect(etabli(page).getByRole("button", { name: "Posez d’abord un dessin" })).toBeDisabled();
    await expect(prix(page)).toHaveText("12 000 Ar");

    await panneau(page).getByRole("button", { name: "Papillon", exact: true }).click();
    await expect(prix(page)).toHaveText("15 000 Ar");
    await relire(page);
    await expect(panneau(page).getByText("Il manque le prénom")).toBeVisible();
    await panneau(page).getByRole("button", { name: "Corriger" }).click();
    await expect(champTexte(page)).toHaveValue("Prénom");

    // « C'est pour qui ? » remplit le texte de l'idée.
    await onglet(page, "Idées");
    await panneau(page).getByLabel("C’est pour qui ?").fill("Fara");
    await onglet(page, "Texte");
    await expect(champTexte(page)).toHaveValue("Fara");

    await relire(page);
    await expect(panneau(page).getByText("Il manque le prénom")).toHaveCount(0);
    await expect(panneau(page).getByText("Fara", { exact: true })).toBeVisible();
    await expect(panneau(page).getByText("On imprime exactement ce qui est écrit ici, accents compris.")).toBeVisible();
    await expect(panneau(page).getByText(/ne peut être ni repris ni échangé/)).toBeVisible();
    const ligne = (nom: string) => panneau(page).locator("dl > div").filter({ has: page.locator("dt").getByText(nom, { exact: true }) }).locator("dd").first();
    await expect(ligne("Tasse en grès Vato")).toHaveText("12 000 Ar");
    await expect(ligne("Impression")).toHaveText("3 000 Ar");
    await expect(ligne("Fabrication")).toHaveText("Imprimé");

    const tiroir = await mettreAuPanier(page);
    await expect(tiroir.getByText("Personnalisé : devant imprimé, « Fara », 1 dessin", { exact: true })).toBeVisible();
    await expect(tiroir.getByText("15 000 Ar", { exact: true }).first()).toBeVisible();
    const apercu = tiroir.locator('img[src*="perso-"]');
    await expect(apercu).toHaveCount(1);
    await expect.poll(() => apercu.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(0);
    check();
  });

  test("un texte : longueur, police, couleur, déplacement à la souris, taille, puis retour en arrière", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, TSHIRT);
    await onglet(page, "Texte");
    await panneau(page).getByRole("button", { name: "Ajouter un texte" }).click();
    await expect(champTexte(page)).toBeFocused();
    // Le texte d'exemple ne se commande pas.
    await expect(etabli(page).getByRole("button", { name: "Écrivez d’abord votre texte" })).toBeVisible();
    await champTexte(page).fill("Vingt-quatre signes au plus");
    await expect(champTexte(page)).toHaveValue("Vingt-quatre signes au p");
    await champTexte(page).fill("Alarobia");

    const police = panneau(page).getByRole("group", { name: "Police" }).getByRole("button", { name: "Groovy" });
    await police.click();
    await expect(police).toHaveAttribute("aria-pressed", "true");
    expect(await peint(page, "bleu")).toBe(0);
    await panneau(page).getByRole("group", { name: "Couleur", exact: true }).getByRole("button", { name: "Bleu", exact: true }).click();
    await expectPeint(page, "bleu").toBeGreaterThan(2);

    const calque = etabli(page).locator('[data-calque="texte"]');
    const avant = (await calque.boundingBox())!;
    const [x, y] = [avant.x + avant.width / 2, avant.y + avant.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 20, y - 60, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await calque.boundingBox())!.y).toBeLessThan(avant.y - 40);

    const taille = panneau(page).getByRole("slider", { name: "Taille" });
    const depart = Number(await taille.inputValue());
    await etabli(page).getByRole("button", { name: "Plus grand" }).click();
    await expect(taille).toHaveValue(String(depart + 4));

    // Un geste de la souris compte pour un seul retour en arrière.
    const annuler = etabli(page).getByRole("button", { name: "Annuler le dernier changement" });
    await annuler.click();
    await expect(taille).toHaveValue(String(depart));
    await annuler.click();
    await expect.poll(async () => Math.round((await calque.boundingBox())!.y - avant.y)).toBe(0);
    await annuler.click();
    await expectPeint(page, "bleu").toBe(0);
    check();
  });

  test("une photo : fichier refusé expliqué, photo de 8 Mo réduite à 2048 px puis envoyée sous 4 Mo (point de vigilance 11)", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, TASSE);
    await onglet(page, "Photo");
    await panneau(page).getByLabel("Choisir une photo").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: SVG });
    await expect(panneau(page).getByRole("alert")).toHaveText("Ce fichier n'est pas une image JPG, PNG ou WebP.");
    await panneau(page).getByLabel("Choisir une photo").setInputFiles({ name: "IMG_0042.HEIC", mimeType: "image/heic", buffer: HEIC });
    await expect(panneau(page).getByRole("alert")).toContainText("format de photo d'iPhone (HEIC)");

    // Playwright ne voit pas la taille d'un corps de requête qu'il a intercepté : ce seul envoi part tel quel.
    await page.unrouteAll();
    const photo = await heavyPhoto(page);
    expect(photo.length).toBeGreaterThan(8 * 1024 * 1024);
    const answered = page.waitForResponse((r) => r.url().endsWith(UPLOAD));
    await panneau(page).getByLabel("Choisir une photo").setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: photo });
    const response = await answered;
    // Le corps envoyé est la photo réduite (une centaine de ko au moins), pas l'original.
    const sent = await sentBytes(response.request());
    expect(sent).toBeGreaterThan(100_000);
    expect(sent).toBeLessThan(UPLOAD_LIMIT);
    expect(response.status()).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({ width: 2048, height: 1536 });
    const served = await page.request.get(body.url);
    expect(served.status()).toBe(200);
    expect((await served.body()).length).toBeLessThan(UPLOAD_LIMIT);
    expect(await naturalSize(page, body.url)).toEqual({ width: 2048, height: 1536 });
    await expect(etabli(page).locator('[data-calque="photo"]')).toHaveCount(1);
    await expect(panneau(page).getByRole("alert")).toHaveCount(0);
    check();
  });

  test("une photo : découpée en cœur, puis sans son fond ; la deuxième photo s'ajoute au prix", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, TASSE);
    await onglet(page, "Photo");
    await panneau(page).getByLabel("Choisir une photo").setInputFiles(await disqueOrange(page));
    const decoupe = panneau(page).getByRole("group", { name: "Découpe" });
    await expect(decoupe.getByRole("button", { name: "Cercle" })).toHaveAttribute("aria-pressed", "true");
    await expectPeint(page, "orange").toBeGreaterThan(20);
    await decoupe.getByRole("button", { name: "Cœur" }).click();
    await expect(decoupe.getByRole("button", { name: "Cœur" })).toHaveAttribute("aria-pressed", "true");
    // Une photo comprise dans l'impression : 12 000 + 3 000 Ar.
    await expect(prix(page)).toHaveText("15 000 Ar");

    // Le fichier détouré est recadré sur le disque : 600 px au lieu de 1000.
    const answered = page.waitForResponse((r) => r.url().endsWith(UPLOAD));
    await decoupe.getByRole("button", { name: "Sans le fond" }).click();
    const { width, height } = await (await answered).json();
    expect(Math.abs(width - 600)).toBeLessThan(12);
    expect(Math.abs(height - 600)).toBeLessThan(12);
    await expect(decoupe.getByRole("button", { name: "Sans le fond" })).toHaveAttribute("aria-pressed", "true");
    await expect(prix(page)).toHaveText("15 000 Ar");

    await etabli(page).getByRole("button", { name: "Copier", exact: true }).click();
    await expect(etabli(page).locator('[data-calque="photo"]')).toHaveCount(2);
    await expect(prix(page)).toHaveText("16 500 Ar");
    await relire(page);
    await expect(panneau(page).getByText("Une photo de plus")).toBeVisible();
    const tiroir = await mettreAuPanier(page);
    await expect(tiroir.getByText("Personnalisé : devant imprimé, 2 photos", { exact: true })).toBeVisible();
    await expect(tiroir.getByText("16 500 Ar", { exact: true }).first()).toBeVisible();
    check();
  });

  test("un dessin et une forme : posés, recolorés, l'un devant l'autre, retirés", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, TASSE);
    await onglet(page, "Dessin");
    await panneau(page).getByRole("button", { name: "Zébu", exact: true }).click();
    await onglet(page, "Forme");
    await panneau(page).getByRole("button", { name: "Cœur", exact: true }).click();
    await expectPeint(page, "rose").toBeGreaterThan(5);
    await panneau(page).getByRole("group", { name: "Couleur", exact: true }).getByRole("button", { name: "Bleu", exact: true }).click();
    await expectPeint(page, "bleu").toBeGreaterThan(5);
    await expectPeint(page, "rose").toBe(0);

    const calques = etabli(page).getByRole("group", { name: "Ce qu’il y a sur l’objet" });
    const noms = calques.locator("button[aria-pressed]");
    await expect(noms).toHaveText(["Zébu", "Cœur"]);
    await calques.getByRole("button", { name: "Zébu" }).click();
    await expect(etabli(page).getByRole("tab", { name: "Dessin" })).toHaveAttribute("aria-selected", "true");
    await etabli(page).getByRole("button", { name: "Passer devant" }).filter({ visible: true }).click();
    await expect(noms).toHaveText(["Cœur", "Zébu"]);
    await etabli(page).getByRole("button", { name: "Retirer", exact: true }).click();
    await expect(noms).toHaveText(["Cœur"]);
    await relire(page);
    // Rien d'écrit : la phrase sur les accents n'a pas de sens.
    await expect(panneau(page).getByText("Regardez bien l’objet : on le fabrique comme il est montré ici.")).toBeVisible();
    check();
  });

  test("le dos s'ajoute au prix ; passer à un objet à une face, puis revenir, ne perd rien du dessin", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, `${TSHIRT}?perso=Aina`);
    const faces = etabli(page).getByRole("group", { name: "Côté" });
    await expect(prix(page)).toHaveText("30 000 Ar");
    await faces.getByRole("button", { name: "Dos" }).click();
    await expect(panneau(page).getByText("Un dessin au dos ajoute 5 000 Ar.")).toBeVisible();
    await expect(etabli(page).locator("[data-calque]")).toHaveCount(0);
    await panneau(page).getByRole("button", { name: "Copier le devant" }).click();
    await onglet(page, "Texte");
    await champTexte(page).fill("Capitaine");
    await expect(prix(page)).toHaveText("35 000 Ar");
    await faces.getByRole("button", { name: "Devant" }).click();
    await expect(champTexte(page)).toHaveValue("Aina");

    // La tasse n'a pas de dos : il faut choisir la face à garder avant de continuer.
    await onglet(page, "Objet");
    await panneau(page).getByRole("button", { name: "Tasse en grès Vato", exact: true }).click();
    await page.waitForURL("**/fr/products/tasse-en-gres-vato");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Tasse en grès Vato");
    await expect(etabli(page).getByText("La tasse n’a qu’une face")).toBeVisible();
    await expect(etabli(page).getByRole("button", { name: "Choisissez la face à garder" })).toBeVisible();
    await panneau(page).getByRole("button", { name: "Garder le devant" }).click();
    await expect(prix(page)).toHaveText("15 000 Ar");
    await onglet(page, "Texte");
    await expect(champTexte(page)).toHaveValue("Aina");

    await onglet(page, "Objet");
    await panneau(page).getByRole("button", { name: "T-shirt Essentiel blanc", exact: true }).click();
    await page.waitForURL("**/fr/products/t-shirt-essentiel-blanc");
    await expect(prix(page)).toHaveText("35 000 Ar");
    await faces.getByRole("button", { name: "Dos" }).click();
    await expect(champTexte(page)).toHaveValue("Capitaine");

    await choisirTaille(page, "M");
    await relire(page);
    await expect(panneau(page).getByText("Imprimé, devant et dos")).toBeVisible();
    await expect(etabli(page).locator("canvas[role=img]")).toHaveCount(2);
    const tiroir = await mettreAuPanier(page);
    await expect(tiroir.getByText("Personnalisé : devant imprimé, dos imprimé, « Aina », « Capitaine »", { exact: true })).toBeVisible();
    await expect(tiroir.getByText("Taille : M", { exact: true })).toBeVisible();
    await expect(tiroir.getByText("35 000 Ar", { exact: true }).first()).toBeVisible();
    check();
  });

  test("brodé : le prix du fil suit la taille du dessin, et le panier garde le prix affiché", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, `${TSHIRT}?perso=Hasina`);
    const fabrication = etabli(page).getByRole("group", { name: "Fabrication" });
    await expect(prix(page)).toHaveText("30 000 Ar");
    await fabrication.getByRole("button", { name: "Brodé" }).click();
    await expect(fabrication.getByRole("button", { name: "Brodé" })).toHaveAttribute("aria-pressed", "true");
    await expect(etabli(page).getByText(/^\d+ cm² de fil, 1 couleur$/)).toBeVisible();
    // Un prénom en grandes lettres dépasse les 100 cm² compris (152 en S) : 5 000 Ar de broderie et une tranche à 2 000 Ar.
    await expect(prix(page)).toHaveText("32 000 Ar");
    // Un grand cœur : plusieurs tranches de 100 cm² de fil à 2 000 Ar.
    await onglet(page, "Forme");
    await panneau(page).getByRole("button", { name: "Cœur", exact: true }).click();
    await panneau(page).getByRole("slider", { name: "Taille" }).fill("90");
    await choisirTaille(page, "M");
    await expect.poll(async () => Number((await prix(page).innerText()).replace(/\D/g, ""))).toBeGreaterThan(30_000);

    await relire(page);
    await expect(panneau(page).getByText("Brodé, devant seulement")).toBeVisible();
    await expect(panneau(page).getByText(/^La broderie comprend 100 cm² de fil et 3 couleurs\.$/)).toBeVisible();
    const fil = panneau(page).locator("dl > div").filter({ hasText: /cm² de fil/ });
    const cm2 = Number((await fil.locator("dt").innerText()).match(/^(\d+) cm²/)![1]);
    const attendu = 30_000 + Math.ceil((cm2 - 100) / 100) * 2_000;
    await expect(prix(page)).toHaveText(formatPrice(attendu * 100).replace(/\s/g, " "));
    const tiroir = await mettreAuPanier(page);
    await expect(tiroir.getByText("Personnalisé : devant brodé, « Hasina », 1 dessin", { exact: true })).toBeVisible();
    await expect(tiroir.getByText(formatPrice(attendu * 100).replace(/\s/g, " "), { exact: true }).first()).toBeVisible();
    check();
  });

  test("un coussin seulement tressé se commande, au prix d'une impression", async ({ page }) => {
    const check = watchErrors(page);
    const where = { slug: "coussin-personnalise-fialana" };
    await ouvrirEtabli(page, `/fr/products/${where.slug}`);
    // Le vendeur n'a pas encore ouvert le tressage : l'onglet n'existe pas.
    await expect(etabli(page).getByRole("tab", { name: "Tressage" })).toHaveCount(0);
    try {
      await db.product.update({ where, data: { customWeaving: true } });
      await ouvrirEtabli(page, `/fr/products/${where.slug}`);
      await onglet(page, "Tressage");
      await panneau(page).getByRole("button", { name: "Rose", exact: true }).click();
      await expect(panneau(page).getByRole("button", { name: "Rose", exact: true })).toHaveAttribute("aria-pressed", "true");
      await expectPeint(page, "rose").toBeGreaterThan(50);
      await expect(prix(page)).toHaveText("36 000 Ar");
      await choisirTaille(page, "40 × 40 cm");
      await relire(page);
      await expect(panneau(page).getByText("Rose, sur tout l’objet")).toBeVisible();
      const tiroir = await mettreAuPanier(page);
      await expect(tiroir.getByText("Personnalisé : tressage rose", { exact: true })).toBeVisible();
      await expect(tiroir.getByText("36 000 Ar", { exact: true }).first()).toBeVisible();
      await expect(tiroir.locator('img[src*="perso-"]')).toHaveCount(1);
    } finally {
      await db.product.update({ where, data: { customWeaving: false } });
    }
    check();
  });

  test("casquette : le bleu épuisé ne se choisit pas, le jaune suit jusqu'au panier ; un prix changé entre-temps est annoncé avant d'ajouter", async ({ page }) => {
    const check = watchErrors(page);
    const where = { slug: "casquette-en-coton-masoandro" };
    await ouvrirEtabli(page, `/fr/products/${where.slug}?perso=Tahina`);
    await onglet(page, "Objet");
    const couleurs = panneau(page).getByRole("group", { name: "Couleur de l’objet" });
    await expect(couleurs.getByRole("button", { name: "Bleu, épuisé" })).toBeDisabled();
    await couleurs.getByRole("button", { name: "Jaune", exact: true }).click();
    await expect(couleurs.getByRole("button", { name: "Jaune", exact: true })).toHaveAttribute("aria-pressed", "true");
    // Pas de taille : l'onglet ne demande que le nombre, borné par le stock de cette couleur.
    await onglet(page, "Combien");
    const plus = panneau(page).getByRole("button", { name: "Un de plus" });
    for (let i = 0; i < 4; i++) await plus.click();
    await expect(plus).toBeDisabled();
    await expect(panneau(page).getByText("Il en reste 5.")).toBeVisible();
    for (let i = 0; i < 4; i++) await panneau(page).getByRole("button", { name: "Un de moins" }).click();
    await relire(page);
    await expect(panneau(page).getByText("Casquette en coton Masoandro, jaune")).toBeVisible();

    const { priceCents } = await db.product.findUniqueOrThrow({ where });
    try {
      await db.product.update({ where, data: { priceCents: priceCents + 100_000 } });
      await boutonMettre(page).click();
      await expect(etabli(page).getByRole("alert")).toContainText("Le prix a changé : cet objet coûte maintenant 29 000 Ar.");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(prix(page)).toHaveText("29 000 Ar");
      const tiroir = await mettreAuPanier(page);
      await expect(tiroir.getByText("Couleur : Jaune", { exact: true })).toBeVisible();
      await expect(tiroir.getByText("29 000 Ar", { exact: true }).first()).toBeVisible();
    } finally {
      await db.product.update({ where, data: { priceCents } });
    }
    check();
  });

  test("le lien d'une page ouvre L'établi avec le prénom et l'idée, et le brouillon survit à un rechargement", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/fr");
    const hero = page.locator('section[data-entete="orange"]');
    // Au repos, la page ne montre qu'une image fabriquée à l'avance.
    await expect(hero.getByRole("img", { name: "Tasse personnalisée" })).toHaveAttribute("src", /tasse-photo-miora/);
    await page.getByLabel("Votre prénom, ou celui de quelqu'un").fill("Tsiky");
    await expect(hero.locator('canvas[aria-label="Tasse personnalisée"]')).toBeVisible({ timeout: 15_000 });
    await page.getByRole("link", { name: "Commencer par la tasse" }).click();
    await page.waitForURL("**/products/tasse-en-gres-vato?perso=Tsiky&idee=photo");
    await attendrePeint(page);
    // L'idée est une photo d'exemple, qui ne se commande pas : le prénom est posé seul.
    await expect(panneau(page).getByLabel("C’est pour qui ?")).toHaveValue("Tsiky");
    await onglet(page, "Texte");
    await expect(champTexte(page)).toHaveValue("Tsiky");

    await ouvrirEtabli(page, `${TSHIRT}?perso=Hery&idee=taxi`);
    await onglet(page, "Texte");
    const calques = etabli(page).getByRole("group", { name: "Ce qu’il y a sur l’objet" }).locator("button[aria-pressed]");
    await expect(calques).toHaveText(["Taxi-be", "Direction la plage", "Hery"]);
    await calques.filter({ hasText: "Direction la plage" }).click();
    await champTexte(page).fill("Direction Ifaty");
    await choisirTaille(page, "L");
    await page.reload();
    await attendrePeint(page);
    await expect(etabli(page).getByRole("tab", { name: "Taille" })).toHaveAttribute("aria-selected", "true");
    await expect(panneau(page).getByRole("button", { name: "L", exact: true })).toHaveAttribute("aria-pressed", "true");
    await onglet(page, "Texte");
    await expect(calques).toHaveText(["Taxi-be", "Direction Ifaty", "Hery"]);
    // Un autre lien vers la même fiche ne reprend pas ce brouillon.
    await ouvrirEtabli(page, `${TSHIRT}?perso=Noro`);
    await onglet(page, "Texte");
    await expect(champTexte(page)).toHaveValue("Noro");
    await expect(etabli(page).locator("[data-calque]")).toHaveCount(1);
    check();
  });

  test("le même dessin ajouté deux fois augmente la ligne ; rouvert depuis le panier, il remplace la sienne", async ({ page }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, `${TSHIRT}?perso=Aina`);
    await choisirTaille(page, "M");
    await relire(page);
    for (let i = 0; i < 2; i++) {
      await mettreAuPanier(page);
      await page.keyboard.press("Escape");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await page.goto("/fr/cart");
    const lignes = page.getByRole("main").getByText(/^Personnalisé\s:/);
    await expect(lignes).toHaveText(["Personnalisé : devant imprimé, « Aina »"]);
    await expect(page.getByRole("group", { name: /^Quantité pour T-shirt Essentiel blanc/ })).toHaveText("2");

    const { id } = await db.customization.findFirstOrThrow({ where: { format: 2, data: { contains: '"Aina"' } }, orderBy: { createdAt: "desc" } });
    await page.getByRole("main").getByRole("link", { name: "Modifier T-shirt Essentiel blanc" }).click();
    await page.waitForURL(`**${TSHIRT}?creation=${id}`);
    await attendrePeint(page);
    await expect(champTexte(page)).toHaveValue("Aina");
    await champTexte(page).fill("Ony");
    await onglet(page, "Taille");
    await expect(panneau(page).getByRole("button", { name: "M", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(panneau(page).getByRole("status").filter({ hasText: "2" })).toBeVisible();
    await expect(prix(page)).toHaveText("60 000 Ar");
    await relire(page);
    await mettreAuPanier(page);
    await page.goto("/fr/cart");
    await expect(lignes).toHaveText(["Personnalisé : devant imprimé, « Ony »"]);
    await expect(page.getByRole("group", { name: /^Quantité pour T-shirt Essentiel blanc/ })).toHaveText("2");

    // Le lien d'un autre visiteur n'ouvre rien : cette création n'est pas dans son panier.
    await page.context().clearCookies();
    await page.evaluate(() => sessionStorage.clear());
    await ouvrirEtabli(page, `${TSHIRT}?creation=${id}`);
    await expect(boutonRelire(page)).toHaveCount(0);
    await expect(etabli(page).locator("[data-calque]")).toHaveCount(0);
    check();
  });

  test("commande brodée devant, imprimée au dos : le vendeur lit chaque face et télécharge ses deux fichiers", async ({ page, browser }) => {
    const check = watchErrors(page);
    await ouvrirEtabli(page, `${TSHIRT}?perso=Hasina`);
    await etabli(page).getByRole("group", { name: "Fabrication" }).getByRole("button", { name: "Brodé" }).click();
    await etabli(page).getByRole("group", { name: "Côté" }).getByRole("button", { name: "Dos" }).click();
    await choisirTaille(page, "M");
    await onglet(page, "Photo");
    await panneau(page).getByLabel("Choisir une photo").setInputFiles(await disqueOrange(page));
    await expect(etabli(page).locator('[data-calque="photo"]')).toHaveCount(1);
    // 1000 pixels ne suffisent pas à la largeur proposée : le remède proposé réduit la photo.
    await panneau(page).getByRole("button", { name: "Réduire à 16 cm" }).click();
    // Une photo ne se brode pas : l'outil prévient, sans bloquer.
    await expect(panneau(page).getByText("La photo sera imprimée", { exact: true }).filter({ visible: true })).toBeVisible();
    // 25 000 Ar, la broderie (5 000), une tranche de fil au-delà de 100 cm² en M (2 000), la photo imprimée au dos (5 000).
    await expect(prix(page)).toHaveText("37 000 Ar");
    await relire(page);
    await expect(panneau(page).getByText("Photo imprimée au dos", { exact: true })).toBeVisible();
    const tiroir = await mettreAuPanier(page);
    await expect(tiroir.getByText("Personnalisé : devant brodé, dos imprimé, « Hasina », 1 photo", { exact: true })).toBeVisible();

    await page.goto("/fr/checkout");
    await fillOrder(page, { name: "Hasina Rabe", phone: "034 66 777 88", district: "Ivandry" });
    await page.getByRole("button", { name: "Commander et payer par MVola" }).click();
    const id = await confirmedOrderId(page);
    await page.goto(`/fr/order/${id}`);
    await expect(page.getByText("Personnalisé : devant brodé, dos imprimé, « Hasina », 1 photo", { exact: true })).toBeVisible();

    const context = await browser.newContext();
    try {
      const vendeur = await context.newPage();
      await login(vendeur, ADMIN.email, ADMIN.password);
      await vendeur.waitForURL("**/admin");
      await vendeur.goto(`/fr/admin/orders/${id}`);
      const article = vendeur.locator("li[data-customized]");
      await expect(article.locator("[data-print-text]")).toHaveText("Hasina");
      await article.getByText("Détails pour l'atelier").click();
      await expect(article.getByText("30 × 41 cm", { exact: true })).toBeVisible();
      await expect(article.getByRole("img", { name: /^Aperçu de l'objet personnalisé : T-shirt, (Devant|Arrière)$/ })).toHaveCount(2);
      const [devant, dos] = ["Devant", "Arrière"].map((name) => article.getByRole("region", { name, exact: true }));
      await expect(devant.getByText("Hasina", { exact: true })).toBeVisible();
      await expect(devant.getByText("Broderie", { exact: true })).toBeVisible();
      await expect(devant.getByText("174 cm² en 1 couleur", { exact: true })).toBeVisible();
      await expect(dos.getByText("Impression", { exact: true })).toBeVisible();
      await expect(dos.getByText("Photo 1, découpée : Cercle")).toBeVisible();
      const fichiers: Buffer[] = [];
      for (const name of ["Fichier du devant", "Fichier du dos"]) {
        const reponse = await vendeur.request.get((await article.getByRole("link", { name }).getAttribute("href"))!);
        expect(reponse.status(), name).toBe(200);
        expect(reponse.headers()["content-type"], name).toBe("image/png");
        fichiers.push(await reponse.body());
      }
      expect(fichiers[0].equals(fichiers[1]), "un fichier par face").toBe(false);
    } finally {
      await context.close();
    }
    check();
  });
});
