import { expect, test } from "@playwright/test";
import { CART_ADD_TIMEOUT, heavyPhoto, naturalSize, sentBytes, UPLOAD_LIMIT, watchErrors } from "./helpers";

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

test.describe("personnalisation sur la fiche produit", () => {
  test("devant et arrière indépendants, polices exotiques, palette de couleurs, tarif double face et panier", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/products/tasse-en-gres-vato");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    const canvas = page.locator('[data-view="mockup"]');
    await expect(canvas).toBeVisible();
    await expect(canvas).toHaveAttribute("data-side", "front");
    // Tant qu'il n'y a ni texte ni image, le bouton d'ajout reste désactivé.
    await expect(page.getByRole("button", { name: "Ajouter au panier" })).toBeDisabled();

    // Texte devant + police exotique + couleur libre
    await page.getByLabel("Votre texte").fill("Anjah");
    await expect(page.getByRole("img", { name: /Devant, « Anjah »/ })).toBeVisible();
    await expect(page.getByText("Avec l'impression (+ 3 000 Ar)")).toBeVisible();
    await page.getByRole("button", { name: "Exotiques" }).click();
    await expect(page.getByText("Shojumaru")).toBeVisible();
    await page.getByRole("radio", { name: "Shojumaru" }).check({ force: true });

    // Bascule vers Arrière : le texte de devant ne se déplace pas, Arrière est indépendant !
    await page.getByRole("radio", { name: /^Arrière/ }).check();
    await expect(canvas).toHaveAttribute("data-side", "back");
    await expect(page.getByLabel("Votre texte")).toHaveValue("");
    await page.getByLabel("Votre texte").fill("2026");
    await expect(page.getByRole("img", { name: /Arrière, « 2026 »/ })).toBeVisible();
    // Deux faces imprimées = 2 × 3 000 Ar = + 6 000 Ar (total 18 000 Ar)
    await expect(page.getByText("Impression devant + arrière (+ 6 000 Ar)")).toBeVisible();
    await expect(page.getByText("18 000 Ar").first()).toBeVisible();
    await expect(page.getByText("n'est ni repris ni échangé")).toBeVisible();

    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    const drawer = page.getByRole("dialog");
    await expect(drawer.getByText("Personnalisé : Devant et arrière, « Anjah », « 2026 »")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await expect(drawer.getByText("18 000 Ar").first()).toBeVisible();
    await expect(drawer.locator('img[src*="perso-"]')).toHaveCount(1);
    check();
  });

  test("t-shirt et short : bascule Devant / Arrière indépendante et déplacement au pointeur sur le canevas", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/products/t-shirt-essentiel-blanc");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    const canvas = page.locator('[data-view="mockup"]');
    await expect(canvas).toBeVisible();
    await page.getByLabel("Votre texte").fill("Alarobia");
    await expect(page.getByRole("img", { name: /Devant, « Alarobia »/ })).toBeVisible();

    // Déplacer le texte au pointeur sur le t-shirt met à jour ses curseurs de position.
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    const cx = box!.x + box!.width / 2;
    const cy = box!.y + box!.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx + 35, cy - 30, { steps: 5 });
    await page.mouse.up();
    expect(Number(await page.getByLabel("Gauche, droite").inputValue())).toBeGreaterThan(50);
    expect(Number(await page.getByLabel("Haut, bas").inputValue())).toBeLessThan(50);

    // Bascule vers le dos puis vérification sur le short (devant et arrière indépendants).
    await page.getByRole("radio", { name: /^Arrière/ }).check();
    await expect(canvas).toHaveAttribute("data-side", "back");
    await expect(page.getByLabel("Votre texte")).toHaveValue("");

    await page.goto("/products/short-en-coton-tsara");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    await page.getByLabel("Votre texte").fill("Tsara");
    await expect(page.getByRole("img", { name: /Devant, « Tsara »/ })).toBeVisible();
    await page.getByRole("radio", { name: /^Arrière/ }).check();
    await page.getByLabel("Votre texte").fill("Dos");
    await expect(page.getByRole("img", { name: /Arrière, « Dos »/ })).toBeVisible();
    check();
  });

  test("un prénom écrit sur l'accueil suit jusqu'à la fiche, ouverte sur la personnalisation", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/");
    const hero = page.locator('section[data-entete="orange"]');
    const mug = hero.getByRole("img", { name: "Tasse personnalisée" });
    // Au repos, la page ne montre qu'une image fabriquée à l'avance : rien de la personnalisation n'est chargé, rien n'est peint.
    await expect(mug).toHaveAttribute("src", /tasse-photo-miora/);
    await expect(page.locator("[data-view]")).toHaveCount(0);
    await page.getByLabel("Votre prénom, ou celui de quelqu'un").fill("Tsiky");
    // Le mot du harona, puis la tasse elle-même, repeinte au nom de Tsiky dans son canevas.
    await expect(hero.getByText("Tsiky", { exact: true })).toBeVisible();
    await expect(hero.locator('canvas[aria-label="Tasse personnalisée"]')).toBeVisible({ timeout: 15_000 });
    await expect(mug).toHaveCount(1);
    await page.getByRole("link", { name: "Commencer par la tasse" }).click();
    await page.waitForURL("**/products/tasse-en-gres-vato?perso=Tsiky");
    await expect(page.getByRole("tab", { name: "Personnaliser" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByLabel("Votre texte")).toHaveValue("Tsiky");
    check();
  });

  test("le même dessin ajouté deux fois augmente la quantité, mais Devant seul et Devant + Arrière restent deux lignes", async ({ page }) => {
    await page.goto("/products/t-shirt-essentiel-blanc");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    await page.getByLabel("Votre texte").fill("Aina");
    await page.getByRole("radio", { name: "M", exact: true }).check();
    for (let i = 0; i < 2; i++) {
      await page.getByRole("button", { name: "Ajouter au panier" }).click();
      await expect(page.getByRole("dialog").getByText("Personnalisé : Devant, « Aina »")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
      await page.keyboard.press("Escape");
    }
    await page.getByRole("radio", { name: /^Arrière/ }).check();
    await page.getByLabel("Votre texte").fill("Dos");
    await page.getByRole("button", { name: "Ajouter au panier" }).click();
    await expect(page.getByRole("dialog").getByText("Personnalisé : Devant et arrière, « Aina », « Dos »")).toBeVisible({ timeout: CART_ADD_TIMEOUT });

    await page.goto("/cart");
    await expect(page.getByText("Personnalisé : Devant, « Aina »")).toHaveCount(1);
    await expect(page.getByText("Personnalisé : Devant et arrière, « Aina », « Dos »")).toHaveCount(1);
  });

  test("une image refusée est expliquée sous le bouton, sans rien casser", async ({ page }) => {
    const check = watchErrors(page);
    await page.goto("/products/tasse-en-gres-vato");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    await page.getByLabel("Ajouter une image").setInputFiles({ name: "photo.jpg", mimeType: "image/jpeg", buffer: SVG });
    // Next ajoute sa propre zone « alert » (annonce des changements de page) : on cible le message par son texte.
    await expect(page.getByRole("alert").filter({ hasText: "Ce fichier n'est pas une image JPG, PNG ou WebP." })).toBeVisible();
    await page.getByLabel("Ajouter une image").setInputFiles({ name: "IMG_0042.HEIC", mimeType: "image/heic", buffer: HEIC });
    await expect(page.getByRole("alert").filter({ hasText: "format de photo d'iPhone (HEIC)" })).toBeVisible();
    check();
  });

  test("une photo de téléphone de 8 Mo est réduite à 2048 px dans le navigateur, puis envoyée sous 4 Mo (point de vigilance 11)", async ({ page }) => {
    // Adresse propre au test : ses envois ne comptent pas dans la limite de débit partagée par la suite (60 envois en 10 min).
    await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.11" });
    const check = watchErrors(page);
    await page.goto("/products/tasse-en-gres-vato");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    const photo = await heavyPhoto(page);
    expect(photo.length).toBeGreaterThan(8 * 1024 * 1024);

    const answered = page.waitForResponse((r) => r.url().endsWith(UPLOAD));
    await page.getByLabel("Ajouter une image").setInputFiles({ name: "IMG_2041.jpg", mimeType: "image/jpeg", buffer: photo });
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
    await expect(page.getByRole("img", { name: "Votre image" })).toHaveAttribute("src", body.url);
    check();
  });

  test("plusieurs images augmentent le prix et la suppression d'arrière-plan instantanée fonctionne", async ({ page }) => {
    await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.12" });
    const check = watchErrors(page);
    await page.goto("/products/tasse-en-gres-vato");
    await page.getByRole("tab", { name: "Personnaliser" }).click();
    await page.getByLabel("Ajouter une image").setInputFiles({ name: "logo1.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByRole("img", { name: "Votre image" })).toHaveCount(1);
    await expect(page.getByLabel("Taille de l'image")).toBeVisible();
    await expect(page.getByRole("button", { name: "Ajouter une autre image" })).toBeVisible();
    // 1re image incluse dans le tarif face : 12 000 + 3 000 = 15 000 Ar
    await expect(page.getByText("15 000 Ar").first()).toBeVisible();

    // Ajout d'une 2e image : + 1 500 Ar supplémentaires -> 16 500 Ar
    await page.getByLabel("Ajouter une image").setInputFiles({ name: "logo2.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByRole("img", { name: "Votre image" })).toHaveCount(2);
    await expect(page.getByText("1 image supplémentaire (+ 1 500 Ar)")).toBeVisible();
    await expect(page.getByText("16 500 Ar").first()).toBeVisible();

    // Détourage fond uni instantané + bouton Original
    await page.getByRole("button", { name: "Fond uni (instantané)" }).click();
    await expect(page.getByRole("button", { name: "Original" })).toBeVisible({ timeout: 10_000 });
    check();
  });
});
