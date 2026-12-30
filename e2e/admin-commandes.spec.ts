import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { adressePropre, etabli, mettreAuPanier, onglet, ouvrirEtabli, panneau, relire } from "./etabli";
import { ADMIN, CART_ADD_TIMEOUT, confirmedOrderId, fillOrder, login, watchErrors } from "./helpers";

test.describe.configure({ mode: "serial" });

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

const EMAIL = "atelier.miora@example.com";

let orderPath = "";
let orderNumber = "";
let printUrl = "";
let imageUrl = "";
/** Fichier envoyé par la fiche produit (le navigateur le prépare avant l'envoi : ce n'est pas à l'octet près la photo choisie). */
let sentImage = "";

/** Largeur et hauteur écrites dans l'en-tête d'un PNG. */
const pngSize = (bytes: Buffer) => ({ width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) });

/** Ouvre, côté vendeur, la commande passée par ce parcours. */
async function openOrder(page: Page) {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(orderPath);
}

test("un client commande une tasse à son nom, avec une photo, et un paquet de café", async ({ page }) => {
  const check = watchErrors(page);
  await adressePropre(page);
  // La tasse Vato : 85 en stock, aucun autre parcours ne vérifie son stock ni ne compte les commandes.
  await ouvrirEtabli(page, "/fr/products/tasse-en-gres-vato?perso=Anjah");
  await onglet(page, "Photo");
  const answered = page.waitForResponse((r) => r.url().endsWith("/api/customizer/upload"));
  await panneau(page).getByLabel("Choisir une photo").setInputFiles(path.join(process.cwd(), "public/products/bougie.jpg"));
  sentImage = (await (await answered).json()).url;
  await expect(etabli(page).locator('[data-calque="photo"]')).toHaveCount(1);
  await relire(page);
  const drawer = await mettreAuPanier(page);
  await expect(drawer.getByText("Personnalisé : devant imprimé, « Anjah », 1 photo", { exact: true })).toBeVisible();

  await page.goto("/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });

  await page.goto("/checkout");
  await fillOrder(page, { name: "Anjah Rakoto", phone: "034 12 345 67", district: "Analakely", landmark: "Lot II J 45", email: EMAIL });
  await page.getByRole("radio", { name: "En espèces, à la livraison" }).check();
  await page.getByRole("button", { name: "Commander, payer à la livraison" }).click();
  await confirmedOrderId(page);
  check();
});

test("le vendeur repère la commande à imprimer, puis y lit tout ce qu'il faut pour fabriquer la tasse", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/admin/orders?q=${EMAIL}`);
  const row = page.getByRole("row", { name: /Anjah Rakoto/ });
  await expect(row).toContainText(/AL-\d{6}, 2 objets/);
  await expect(row).toContainText("À fabriquer");
  await expect(row).toContainText("À la livraison");
  await row.getByRole("link", { name: "Anjah Rakoto" }).click();
  await page.waitForURL(/\/admin\/orders\/c/);
  orderPath = new URL(page.url()).pathname;
  await expect(page.getByRole("heading", { level: 1, name: "Anjah Rakoto" })).toBeVisible();
  orderNumber = (await page.locator("header").getByText(/^Commande AL-/).textContent())?.match(/AL-\d+/)?.[0] ?? "";
  expect(orderNumber).toMatch(/^AL-\d{6}$/);

  const custom = page.locator("li[data-customized]");
  await expect(custom).toHaveCount(1);
  await expect(custom.getByRole("img", { name: "Aperçu de l'objet personnalisé : Tasse, Devant" })).toBeVisible();
  // En bref : le texte exact, l'écriture, la technique et la surface. En détail : la photo, sur la face où elle va.
  await expect(custom.locator("[data-print-text]")).toHaveText("Anjah");
  await expect(custom.getByText("Impression, 8 × 8 cm")).toBeVisible();
  await custom.getByText("Détails pour l'atelier").click();
  const face = custom.getByRole("region", { name: "Devant" });
  await expect(face.getByText("Anjah", { exact: true })).toBeVisible();
  await expect(face.getByText("Impression", { exact: true })).toBeVisible();
  await expect(face.getByText(/^Photo 1, /)).toBeVisible();
  await expect(custom.getByRole("region")).toHaveCount(1);

  const print = custom.getByRole("link", { name: "Fichier d’impression" });
  const image = custom.getByRole("link", { name: "Photo d’Anjah" });
  await expect(print).toHaveAttribute("download", "");
  printUrl = (await print.getAttribute("href")) ?? "";
  imageUrl = (await image.getAttribute("href")) ?? "";
  expect(printUrl).toMatch(/^\/api\/admin\/orders\/c\w+\/items\/c\w+\/print$/);

  // Atteignable au clavier : le lien reçoit le focus.
  await print.focus();
  await expect(print).toBeFocused();

  const printed = await page.request.get(printUrl);
  expect(printed.status()).toBe(200);
  expect(printed.headers()["content-type"]).toBe("image/png");
  expect(printed.headers()["content-disposition"]).toMatch(new RegExp(`^attachment; filename="${orderNumber}-\\d-impression\\.png"$`));
  expect(printed.headers()["cache-control"]).toBe("private, no-store");
  expect(printed.headers()["x-content-type-options"]).toBe("nosniff");
  const { width, height } = pngSize(await printed.body());
  expect(Math.min(width, height), "assez de pixels pour l'impression").toBeGreaterThan(900);

  const original = await page.request.get(imageUrl);
  expect(original.status()).toBe(200);
  expect(original.headers()["content-type"]).toBe("image/jpeg");
  expect(original.headers()["content-disposition"]).toContain(`${orderNumber}-`);
  // C'est bien le fichier que le client a envoyé, octet pour octet.
  const sent = await page.request.get(sentImage);
  expect(Buffer.from(await original.body()).equals(Buffer.from(await sent.body()))).toBe(true);
  check();
});

test("les téléchargements répondent 404 sans session et avec la session d'un client", async ({ browser, playwright, baseURL }) => {
  const anonymous = await playwright.request.newContext({ baseURL });
  for (const url of [printUrl, imageUrl]) {
    const res = await anonymous.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(404);
  }
  await anonymous.dispose();

  const context = await browser.newContext();
  const page = await context.newPage();
  await login(page, "client@alarobia.example", "client1234");
  await page.waitForURL("**/account");
  for (const url of [printUrl, imageUrl]) {
    const res = await page.request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(404);
  }
  await context.close();
});

test("le vendeur ne peut demander que les fichiers de cet article de cette commande", async ({ page }) => {
  await openOrder(page);
  const [, , , orderId, , itemId] = printUrl.split("/").slice(1);
  // Autre nature de fichier, article d'une autre commande, commande inexistante, chemin forgé : 404.
  const plainId = await page.locator("li[data-item]:not([data-customized])").first().getAttribute("data-item");
  for (const url of [
    `/api/admin/orders/${orderId}/items/${itemId}/preview`,
    `/api/admin/orders/inexistante/items/${itemId}/print`,
    `/api/admin/orders/${orderId}/items/inexistant/print`,
    `/api/admin/orders/${orderId}/items/${plainId}/print`,
    `/api/admin/orders/${orderId}/items/${itemId}/..%2F..%2F.env`,
  ]) {
    const res = await page.request.get(url, { maxRedirects: 0 });
    expect(res.status(), url).toBe(404);
  }
});

test("un article ordinaire, de cette commande ou d'une autre, n'a aucun bloc de personnalisation", async ({ page }) => {
  const check = watchErrors(page);
  await openOrder(page);
  const items = page.locator("ul > li[data-item]");
  await expect(items).toHaveCount(2);
  const plain = items.and(page.locator(":not([data-customized])"));
  await expect(plain).toHaveCount(1);
  await expect(plain.getByText("Surface imprimable")).toHaveCount(0);
  await expect(plain.getByRole("link", { name: /^(Fichier|Photo) d/ })).toHaveCount(0);
  await expect(plain.getByRole("button")).toHaveCount(0);
  await expect(page.getByText("Surface imprimable")).toHaveCount(1);

  // Commande de démonstration, sans personnalisation. Numéro entier : « AL-10 » trouve aussi un numéro tiré au hasard qui
  // contient 10, comme celui de la commande de ce parcours.
  await page.goto("/admin/orders?q=AL-1010");
  await page.locator("tbody").getByRole("link").first().click();
  await page.waitForURL(/\/admin\/orders\/c/);
  await expect(page.locator("ul > li[data-item]").first()).toBeVisible();
  await expect(page.locator("li[data-customized]")).toHaveCount(0);
  await expect(page.getByText("Surface imprimable")).toHaveCount(0);
  check();
});

test("de « À fabriquer » à « Livrée » : cocher, valider, remettre au livreur, revenir sur un clic de trop", async ({ page }) => {
  const check = watchErrors(page);
  await openOrder(page);
  const etat = page.locator("#commande-etat");
  const valider = page.getByRole("button", { name: "Valider la commande", exact: true });
  await expect(etat).toHaveText("À fabriquer");
  await expect(valider).toBeDisabled();
  await page.getByRole("button", { name: /^C'est fait/ }).click();
  await expect(etat).toHaveText("À valider");
  await valider.click();
  await expect(etat).toHaveText("À emballer");
  await expect(etat).toBeFocused();

  await page.getByLabel("Numéro de suivi").fill("CP-42");
  await page.getByRole("button", { name: "Le livreur est passé" }).click();
  await expect(etat).toHaveText("En route");
  await page.getByRole("button", { name: /^Livré, .+ reçus$/ }).click();
  await expect(etat).toHaveText("Livrée");
  await expect(page.getByText(/^Reçu aujourd’hui à /)).toBeVisible();

  // Chaque pas se défait, jusqu'à l'objet décoché : la commande est comme avant.
  await page.getByRole("button", { name: "Pas encore livrée" }).click();
  await expect(etat).toHaveText("En route");
  await expect(page.getByText("Pas encore reçu")).toBeVisible();
  await page.getByRole("button", { name: "Il n'est pas encore parti" }).click();
  await expect(etat).toHaveText("À emballer");
  await expect(page.getByLabel("Numéro de suivi")).toHaveValue("CP-42");
  await page.getByRole("button", { name: /^Fabriqué/ }).click();
  await expect(etat).toHaveText("À fabriquer");
  check();
});

/** Stock de la tasse Vato, lu dans la liste des produits du back-office. */
async function vatoStock(page: Page) {
  await page.goto("/admin/products?q=Tasse en grès Vato");
  const stock = await page.getByRole("textbox", { name: "Stock, Tasse en grès Vato", exact: true }).inputValue();
  expect(stock).toMatch(/^\d+$/);
  return Number(stock);
}

test("une commande livrée ne s'annule que si le colis est revenu", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  const { id } = await db.order.findFirstOrThrow({ where: { status: "DELIVERED" } });
  await page.goto(`/admin/orders/${id}`);
  await expect(page.locator("#commande-etat")).toHaveText("Livrée");
  await expect(page.getByRole("button", { name: "Annuler la commande" })).toHaveCount(0);
  await page.getByRole("button", { name: "Le colis est revenu" }).click();
  const dialog = page.getByRole("dialog", { name: "Le colis est revenu ?" });
  await expect(dialog).toContainText("remboursez cette somme");
  await dialog.getByRole("button", { name: "Ne rien changer" }).click();
  await expect(dialog).toBeHidden();
});

test("une commande payée par Mobile Money prévient que le remboursement se fait à la main", async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  // Commandes de démonstration « payées » : toutes en Mobile Money (un paiement à la livraison n'est payé qu'à la remise).
  const { id } = await db.order.findFirstOrThrow({ where: { status: "PAID", number: { startsWith: "AL-10" } } });
  await page.goto(`/admin/orders/${id}`);
  await page.getByRole("button", { name: "Annuler la commande" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText(/ a payé .+\s: remboursez cette somme depuis votre téléphone/);
  await dialog.getByRole("button", { name: "Garder la commande" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.locator("#commande-etat")).toHaveText("À emballer");
});

test("le vendeur annule la commande depuis sa page : il peut renoncer, puis confirme, et le stock revient", async ({ page }) => {
  const check = watchErrors(page);
  await openOrder(page);
  const before = await vatoStock(page);
  await page.goto(orderPath);
  const cancel = page.getByRole("button", { name: "Annuler la commande" });
  const dialog = page.getByRole("dialog", { name: "Annuler pour de bon ?" });

  // Renoncer : la fenêtre se referme, le focus revient au bouton, rien ne change.
  await cancel.click();
  await expect(dialog).toContainText("Les objets retournent en stock.");
  await expect(dialog).toContainText("ne pourra plus être rouverte");
  await expect(dialog).not.toContainText("remboursez"); // payée à la livraison, rien n'a été encaissé
  await dialog.getByRole("button", { name: "Garder la commande" }).click();
  await expect(dialog).toBeHidden();
  await expect(cancel).toBeFocused();
  await page.reload();
  await expect(page.locator("#commande-etat")).toHaveText("À fabriquer");
  expect(await vatoStock(page)).toBe(before);

  // Confirmer au clavier.
  await page.goto(orderPath);
  await cancel.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Annuler la commande" }).click();
  await expect(page.getByText("Commande annulée.", { exact: true })).toBeVisible();
  await expect(page.locator("#commande-etat")).toHaveText("Annulée");
  await expect(page.locator("#commande-etat")).toBeFocused();
  await expect(cancel).toHaveCount(0);
  expect(await vatoStock(page)).toBe(before + 1);
  check();
});

/** Commande de deux sortes d'objets, écrite en base : la tasse au nom d'Anjah de ce parcours, et deux cafés. À effacer par le test. */
async function commandeMixte(etat: { status: string; paymentMethod: string; paidAt?: Date; shippedAt?: Date; readyAt?: Date }, madeAt: Date) {
  const [tasse, cafe] = await Promise.all([
    db.orderItem.findFirstOrThrow({ where: { orderId: orderPath.split("/").pop(), customization: { not: null } } }),
    db.product.findUniqueOrThrow({ where: { slug: "cafe-en-grains-des-hautes-terres" } }),
  ]);
  const order = await db.order.create({
    data: {
      ...etat,
      number: `AL-${100_000 + Math.floor(Math.random() * 900_000)}`,
      shippingZone: "Antananarivo ville", subtotalCents: 6_000_000, shippingCents: 300_000, totalCents: 6_300_000,
      email: "", fullName: "Tojo Rabe", phone: "034 21 654 98", line1: "", city: "", district: "Isoraka",
      items: {
        create: [
          { productId: tasse.productId, name: tasse.name, imageUrl: tasse.imageUrl, customization: tasse.customization, priceCents: 2_400_000, quantity: 1, madeAt },
          { productId: cafe.id, name: cafe.name, imageUrl: "/products/cafe.jpg", priceCents: 1_800_000, quantity: 2 },
        ],
      },
    },
  });
  const stock = async () => {
    const lire = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id }, select: { stock: true } })).stock;
    return { tasse: await lire(tasse.productId!), cafe: await lire(cafe.id) };
  };
  return { id: order.id, stock };
}

test("annuler une commande dont un objet est fait : lui seul ne retourne pas en stock", async ({ page }) => {
  const check = watchErrors(page);
  const { id, stock } = await commandeMixte({ status: "PENDING", paymentMethod: "COD" }, new Date());
  try {
    const avant = await stock();
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
    await page.goto(`/admin/orders/${id}`);
    await page.getByRole("button", { name: "Annuler la commande" }).click();
    const dialog = page.getByRole("dialog", { name: "Annuler pour de bon ?" });
    await expect(dialog).toContainText("Les objets qui portent déjà un nom ne retournent pas en stock, les autres oui.");
    await dialog.getByRole("button", { name: "Annuler la commande" }).click();
    await expect(page.locator("#commande-etat")).toHaveText("Annulée");
    expect(await stock()).toEqual({ tasse: avant.tasse, cafe: avant.cafe + 2 });
    check();
  } finally {
    await db.order.delete({ where: { id } });
  }
});

test("un colis revenu, payé d'avance : la tasse au nom du client est perdue, l'argent est à rendre", async ({ page }) => {
  const check = watchErrors(page);
  const hier = new Date(Date.now() - 86_400_000);
  const { id, stock } = await commandeMixte({ status: "SHIPPED", paymentMethod: "MVOLA", paidAt: hier, readyAt: hier, shippedAt: hier }, hier);
  try {
    const avant = await stock();
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
    await page.goto(`/admin/orders/${id}`);
    const etat = page.locator("#commande-etat");
    await expect(etat).toHaveText("En route");
    await page.getByRole("button", { name: "Le colis est revenu" }).click();
    const dialog = page.getByRole("dialog", { name: "Le colis est revenu ?" });
    await expect(dialog).toContainText(/Tojo a payé 63\s000\sAr\s: remboursez cette somme/);
    await dialog.getByRole("button", { name: "Le colis est revenu" }).click();
    await expect(etat).toHaveText("Annulée");
    await expect(page.getByText("63 000 Ar à rembourser")).toBeVisible();
    expect(await stock()).toEqual({ tasse: avant.tasse, cafe: avant.cafe + 2 });

    await page.getByRole("button", { name: "C'est remboursé" }).click();
    await expect(etat).toHaveText("Remboursée");
    await expect(page.getByText("63 000 Ar rendus à Tojo.")).toBeVisible();
    expect(await stock(), "le stock n'est rendu qu'une fois").toEqual({ tasse: avant.tasse, cafe: avant.cafe + 2 });
    check();
  } finally {
    await db.order.delete({ where: { id } });
  }
});

/** Texte prérempli d'un lien WhatsApp (`?text=`) ou SMS (`?&body=`), décodé. */
const prefilled = (href: string, param: "?text=" | "?&body=") => decodeURIComponent(href.slice(href.indexOf(param) + param.length));

test("le vendeur prévient le client par WhatsApp ou par SMS : message prêt, dans la langue de la commande, sans rien envoyer", async ({ page }) => {
  const check = watchErrors(page);
  // Commande expédiée du seed, passée pour l'occasion en malgache : le message suit la langue de la commande, l'interface reste en français.
  const order = await db.order.findFirstOrThrow({ where: { status: "SHIPPED", trackingNumber: { not: null } }, orderBy: { number: "asc" } });
  await db.order.update({ where: { id: order.id }, data: { locale: "mg" } });
  try {
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
    await page.goto(`/admin/orders/${order.id}`);
    const notify = page.getByRole("region", { name: /^Prévenir / });
    const whatsapp = notify.getByRole("link", { name: /^WhatsApp/ });
    const sms = notify.getByRole("link", { name: /^SMS/ });

    // Forme nationale enregistrée (« 034 88 120 45 ») → indicatif 261 sans le 0.
    const international = `261${order.phone.replace(/\D/g, "").slice(1)}`;
    const whatsappHref = (await whatsapp.getAttribute("href")) ?? "";
    const smsHref = (await sms.getAttribute("href")) ?? "";
    expect(whatsappHref.startsWith(`https://wa.me/${international}?text=`), whatsappHref).toBe(true);
    expect(smsHref.startsWith(`sms:+${international}?&body=`), smsHref).toBe(true);
    // WhatsApp peut s'ouvrir dans WhatsApp Web : nouvel onglet. Le lien SMS ouvre l'application, il reste dans la page.
    await expect(whatsapp).toHaveAttribute("target", "_blank");
    await expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");
    expect(await sms.getAttribute("target")).toBeNull();

    const text = prefilled(whatsappHref, "?text=");
    expect(prefilled(smsHref, "?&body=")).toBe(text);
    expect(text).toMatch(/^Alarobia : efa an-dalana ny komandinao /);
    expect(text).toContain(order.number);
    expect(text).toContain(order.trackingNumber!);
    expect(text.split("\n").at(-1)).toBe(`http://localhost:3100/mg/order/${order.id}`);
    // Le vendeur relit sous les boutons le texte exact qui partira.
    expect(await notify.locator("blockquote").textContent()).toBe(text);
    await expect(notify).toContainText("Message en malgache, la langue de la commande.");

    // Numéro qui n'est pas malgache : aucun lien, une phrase l'explique.
    await db.order.update({ where: { id: order.id }, data: { phone: "06 12 34 56 78" } });
    await page.reload();
    await expect(notify.getByRole("link")).toHaveCount(0);
    await expect(notify).toContainText("Numéro de téléphone non reconnu");
    check();
  } finally {
    await db.order.update({ where: { id: order.id }, data: { locale: order.locale, phone: order.phone } });
  }
});
