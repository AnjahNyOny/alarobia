import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, CART_ADD_TIMEOUT, CLIENT, confirmedOrderId, expectAccessible, fillOrder, login, orderEmail, orderState, paymentCard, readOutbox, watchErrors } from "./helpers";

/*
 * Commande, confirmation et suivi (PLAN.md 8.8e) : ce que les parcours d'achat ne couvrent pas. Cadeau de bout en bout,
 * commande sans e-mail, commande retrouvée par son numéro et son téléphone, étapes du suivi, axe sur les cinq pages.
 * Article : le café, vendu tel quel, dont aucun parcours ne suppose le stock. Sur téléphone : mobile-commande.spec.ts.
 */

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

/** Destinataire des avis au vendeur sans SMTP (`DEMO_VENDOR`, src/lib/mail/order-mails.ts). */
const VENDOR = "vendeur@alarobia.example";
const DONNE = "033 45 678 90";
const RECOIT = "034 21 654 98";

async function coffeeInCart(page: Page) {
  await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("dialog", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
}

const mailsAbout = async (number: string) => (await readOutbox()).filter((m) => m.subject.includes(number));

/** Une commande déjà passée, écrite en base : seul son suivi est en cause. À effacer par le test. */
async function existingOrder(data: Partial<Parameters<typeof db.order.create>[0]["data"]> = {}) {
  const mug = await db.product.findUniqueOrThrow({ where: { slug: "tasse-en-gres-vato" } });
  const base = {
    number: `AL-${100_000 + Math.floor(Math.random() * 900_000)}`,
    status: "PENDING",
    paymentMethod: "MVOLA",
    shippingZone: "Antananarivo ville",
    estimatedDelivery: new Date(2099, 11, 30, 12), // un mercredi
    subtotalCents: 1_200_000,
    shippingCents: 300_000,
    totalCents: 1_500_000,
    email: "",
    fullName: "Fara Randria",
    phone: RECOIT,
    line1: "",
    city: "",
    district: "Isoraka",
    items: { create: [{ productId: mug.id, name: mug.name, imageUrl: "/products/mug.jpg", priceCents: 1_200_000, quantity: 1 }] },
  };
  return db.order.create({ data: { ...base, ...data } as Parameters<typeof db.order.create>[0]["data"] });
}

test("cadeau de bout en bout : payé par Mobile Money, confirmé à la personne qui offre, livré à celle qui reçoit", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const check = watchErrors(page);
  await coffeeInCart(page);
  await page.goto("/fr/checkout");
  const cash = page.getByRole("radio", { name: "En espèces, à la livraison" });
  const gift = page.getByRole("checkbox", { name: "C'est un cadeau, je ne reçois pas moi-même" });
  const why = page.getByText("Un cadeau se paie par Mobile Money : la personne qui le reçoit n'a rien à donner au livreur.");
  await cash.check();
  for (const label of ["Votre prénom", "Votre téléphone", "Un mot écrit à la main", "Ne pas mettre de prix dans le colis", "Ne pas dire de qui ça vient"]) await expect(page.getByLabel(label)).toBeHidden();
  await expect(why).toBeHidden();

  // Cochée, la case montre la personne qui offre et retire les espèces, même déjà choisies.
  await gift.check();
  for (const label of ["Votre prénom", "Votre téléphone", "Un mot écrit à la main", "Ne pas mettre de prix dans le colis", "Ne pas dire de qui ça vient"]) await expect(page.getByLabel(label)).toBeVisible();
  await expect(cash).toHaveCount(0);
  await expect(why).toBeVisible();
  await expect(page.getByRole("radio", { name: "MVola", exact: true })).toBeChecked();
  // Décochée, elle rend les espèces.
  await gift.uncheck();
  await expect(cash).toBeVisible();
  await expect(page.getByLabel("Votre prénom")).toBeHidden();
  await gift.check();

  const email = `cadeau.${Date.now() % 1_000_000}@example.com`;
  await fillOrder(page, { name: "Fara Randria", phone: RECOIT, district: "Isoraka", landmark: "Portail vert", email });
  await page.getByLabel("Votre prénom").fill("Noro");
  await page.getByLabel("Votre téléphone").fill("06 11 22 33 44");
  await page.getByLabel("Ne pas dire de qui ça vient").check();
  await page.getByLabel("Un mot écrit à la main").fill("Tratry ny taona !\nOn pense à toi.");
  await page.getByLabel("Ne pas mettre de prix dans le colis").check();
  const submit = page.getByRole("button", { name: "Commander et payer par MVola" });
  await submit.click();
  // Le téléphone de la personne qui offre est vérifié comme l'autre, et c'est son champ qui est refusé.
  await expect(page.getByLabel("Votre téléphone")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Votre téléphone")).toBeFocused();
  await expect(page.getByLabel("Téléphone", { exact: true })).not.toHaveAttribute("aria-invalid", "true");
  await expect(gift).toBeChecked();
  await page.getByLabel("Votre téléphone").fill(DONNE);
  await submit.click();

  const id = await confirmedOrderId(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Misaotra, Noro !");
  const card = page.getByRole("region", { name: /^Il reste à payer/ });
  await expect(card.getByText("Chez Fara", { exact: true })).toBeVisible();
  await expect(card.getByText("Chez vous", { exact: true })).toHaveCount(0);
  const { number } = await db.order.findUniqueOrThrow({ where: { id } });
  await expect(card.getByText(number, { exact: true })).toBeVisible();

  await card.getByRole("link", { name: "Suivre ma commande" }).click();
  await page.waitForURL(`**/fr/order/${id}`);
  await expect(page.getByText("On ne dit pas de qui ça vient")).toBeVisible();
  await expect(page.getByText("Aucun prix dans le colis")).toBeVisible();
  await expect(page.getByText("Le mot sur la carte : « Tratry ny taona ! On pense à toi. »")).toBeVisible();
  await expect(page.getByText("Fara Randria, Isoraka")).toBeVisible();
  await expect(page.getByText("Le livreur appelle Fara avant de passer")).toBeVisible();

  // Un message à la personne qui offre, un au vendeur, qui sait où va le colis et ce qu'il faut taire.
  await expect.poll(async () => (await mailsAbout(number)).map((m) => m.to).sort()).toEqual([email, VENDOR].sort());
  const mails = await mailsAbout(number);
  const client = mails.find((m) => m.to === email)!;
  expect(client.text).toContain("Bonjour Noro,");
  expect(client.text).toContain("C'est un cadeau : le colis va chez Fara Randria.");
  expect(client.text).toContain("On ne dira pas de qui il vient.");
  const vendor = mails.find((m) => m.to === VENDOR)!;
  expect(vendor.text).toContain(`Client : Noro, ${DONNE}`);
  expect(vendor.text).toContain(`À livrer à : Fara Randria, ${RECOIT}`);
  expect(vendor.text).toContain("Ne pas dire de qui il vient.");
  expect(vendor.text).toContain("Ne mettre aucun prix dans le colis.");
  expect(vendor.text).toContain("Mot à recopier à la main sur une carte : « Tratry ny taona !");

  const context = await browser.newContext();
  try {
    const admin = await context.newPage();
    await login(admin, ADMIN.email, ADMIN.password);
    await admin.waitForURL("**/admin");
    await admin.goto(`/fr/admin/orders?q=${number}`);
    await expect(admin.getByRole("row", { name: new RegExp(number) })).toContainText("Cadeau");
    await admin.goto(`/fr/admin/orders/${id}`);
    await expect(admin.getByRole("heading", { level: 1 })).toHaveText("Noro");
    await expect(admin.getByText("C'est un cadeau", { exact: true })).toBeVisible();
    await expect(admin.getByText("Le colis va chez Fara Randria, qui ne paie rien.")).toBeVisible();
    await expect(admin.getByText("Ne pas dire de qui ça vient.")).toBeVisible();
    await expect(admin.getByText("Aucun prix dans le colis : ni facture, ni étiquette.")).toBeVisible();
    await expect(admin.getByRole("figure", { name: "Mot à recopier à la main sur une carte" })).toContainText("Tratry ny taona !\nOn pense à toi.");
    // On écrit à la personne qui offre, on appelle celle qui reçoit.
    const offert = admin.getByRole("region", { name: "Offert par" });
    for (const texte of ["Noro", DONNE, email]) await expect(offert).toContainText(texte);
    const livrer = admin.getByRole("region", { name: "Livrer à" });
    for (const texte of ["Fara Randria", RECOIT, "Portail vert"]) await expect(livrer).toContainText(texte);
    await expect(livrer).not.toContainText(DONNE);
    const notify = admin.getByRole("region", { name: "Prévenir Noro" });
    await expect(notify.getByRole("link", { name: /^WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/261334567890\?/);
    await expect(notify.getByRole("link", { name: /^SMS/ })).toHaveAttribute("href", /^sms:\+261334567890\?/);
    await expectAccessible(admin, "admin, commande cadeau");
  } finally {
    await context.close();
  }
  check();
});

test("commande sans e-mail : elle passe, on dit de garder le numéro, aucun message ne part au client", async ({ page }) => {
  const check = watchErrors(page);
  await coffeeInCart(page);
  await page.goto("/fr/checkout");
  await fillOrder(page, { name: "Lalao Rabe", phone: "034 77 888 99", district: "Toliara" });
  await expect(orderEmail(page)).toHaveValue("");
  await page.getByRole("button", { name: "Commander et payer par MVola" }).click();
  const id = await confirmedOrderId(page);
  await expect(page.getByText("Gardez ce numéro : avec votre téléphone, il permet de retrouver votre commande sur le site.")).toBeVisible();
  const { number, email } = await db.order.findUniqueOrThrow({ where: { id } });
  expect(email).toBe("");

  await expect.poll(async () => (await mailsAbout(number)).length).toBe(1);
  const card = paymentCard(page);
  await card.getByText("J'ai envoyé l'argent").click();
  await card.getByLabel("Référence de la transaction").fill("SANSMAIL01");
  await card.getByRole("button", { name: "Envoyer la référence" }).click();
  await expect.poll(async () => (await mailsAbout(number)).length).toBe(2);

  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/fr/admin/orders/${id}`);
  await expect(page.getByText("Pas d'e-mail : rien ne part tout seul.")).toBeVisible();
  await page.getByRole("button", { name: "C'est arrivé" }).click();
  await expect(orderState(page)).toHaveText("À emballer");
  // Rien à attendre à l'écran : on laisse à un message envoyé à tort le temps d'arriver.
  await page.waitForTimeout(1500);
  const mails = await mailsAbout(number);
  expect(mails.map((m) => m.to)).toEqual([VENDOR, VENDOR]);
  for (const mail of mails) expect(mail.replyTo, "pas de réponse vers une adresse vide").toBeUndefined();
  check();
});

test("retrouver sa commande : le numéro et le téléphone de la personne qui l'a passée", async ({ page }) => {
  const check = watchErrors(page);
  // Adresse propre à ce test : la recherche est limitée à 20 échecs par dizaine de minutes.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.88" });
  const user = await db.user.findUniqueOrThrow({ where: { email: CLIENT.email } });
  const guest = await existingOrder();
  const gift = await existingOrder({ gift: true, senderName: "Noro", senderPhone: DONNE });
  const ofAccount = await existingOrder({ userId: user.id, email: user.email });
  const search = async (number: string, phone: string) => {
    await page.goto("/fr/order");
    await page.getByLabel("Numéro de commande").fill(number);
    await page.getByLabel("Téléphone donné à la commande").fill(phone);
    await page.getByRole("button", { name: "Voir où il en est" }).click();
  };
  const refused = page.getByRole("main").getByRole("alert");
  const NOT_FOUND = "Aucune commande ne correspond à ce numéro et à ce téléphone. Vérifiez les deux.";
  try {
    await page.goto("/fr");
    await page.getByRole("contentinfo").getByRole("link", { name: "Suivre ma commande" }).click();
    await expect(page).toHaveURL(/\/fr\/order$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Où est votre harona ?");

    // Même réponse, que la commande existe ou non.
    await search(guest.number, "034 99 999 99");
    await expect(refused).toHaveText(NOT_FOUND);
    await expect(refused).toBeFocused();
    await expect(page.getByLabel("Numéro de commande")).toHaveValue(guest.number);
    await expectAccessible(page, "recherche refusée");
    await search("AL-000000", RECOIT);
    await expect(refused).toHaveText(NOT_FOUND);
    // Saisie incomplète : chaque champ dit ce qu'il attend.
    await search("", "06 11 22 33 44");
    await expect(page.getByLabel("Numéro de commande")).toHaveAccessibleDescription("Écrivez le numéro de la commande, par exemple AL-482913.");
    await expect(page.getByLabel("Téléphone donné à la commande")).toHaveAccessibleDescription(/Indiquez un numéro malgache/);

    // Écrits à la main, sans tiret et avec l'indicatif.
    await search(`al ${guest.number.slice(3, 6)} ${guest.number.slice(6)}`, "+261 34 21 654 98");
    await expect(page).toHaveURL(new RegExp(`/fr/order/${guest.id}$`));
    await expect(page.getByText(`Commande ${guest.number}`)).toBeVisible();

    // Un cadeau ne se montre pas à la personne qui le reçoit.
    await search(gift.number, RECOIT);
    await expect(refused).toHaveText(NOT_FOUND);
    await search(gift.number, DONNE);
    await expect(page).toHaveURL(new RegExp(`/fr/order/${gift.id}$`));

    // La commande d'un compte demande d'être ce compte.
    await search(ofAccount.number, RECOIT);
    await expect(page).toHaveURL(new RegExp(`/fr/login\\?next=%2Forder%2F${ofAccount.id}$`));
    await page.getByLabel("Adresse e-mail").fill(CLIENT.email);
    await page.getByLabel("Mot de passe").fill(CLIENT.password);
    await page.getByRole("button", { name: "Me connecter" }).click();
    await expect(page).toHaveURL(new RegExp(`/fr/order/${ofAccount.id}$`));
    await expect(page.getByText(`Commande ${ofAccount.number}`)).toBeVisible();
    // Son ancienne adresse, dans l'espace client, y mène aussi.
    await page.goto(`/fr/account/orders/${ofAccount.id}`);
    await expect(page).toHaveURL(new RegExp(`/fr/order/${ofAccount.id}$`));
    check();
  } finally {
    await db.order.deleteMany({ where: { id: { in: [guest.id, gift.id, ofAccount.id] } } });
  }
});

test("la commande d'un compte ne s'ouvre pas depuis un autre compte", async ({ page }) => {
  const other = await db.user.findFirstOrThrow({ where: { role: "CUSTOMER", email: { not: CLIENT.email } } });
  const order = await existingOrder({ userId: other.id });
  try {
    await login(page, CLIENT.email, CLIENT.password);
    await page.waitForURL("**/account");
    for (const path of [`/fr/order/${order.id}`, `/fr/order/${order.id}/thanks`]) {
      const response = await page.goto(path);
      expect(response?.status(), path).toBe(404);
      await expect(page.getByText(order.number)).toHaveCount(0);
    }
  } finally {
    await db.order.delete({ where: { id: order.id } });
  }
});

test("le suivi avance avec le vendeur : payée, expédiée, livrée", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const check = watchErrors(page);
  const order = await existingOrder();
  const url = `/fr/order/${order.id}`;
  const title = page.getByRole("heading", { level: 1 });
  const current = page.locator('li[aria-current="step"]');
  const context = await browser.newContext();
  try {
    await page.goto(url);
    await expect(title).toHaveText("On attend votre paiement.");
    await expect(current).toContainText("Paiement");
    await expect(page.getByRole("region", { name: /^Il reste à payer 15\s000\sAr$/ })).toBeVisible();

    const admin = await context.newPage();
    await login(admin, ADMIN.email, ADMIN.password);
    await admin.waitForURL("**/admin");
    await admin.goto(`/fr/admin/orders/${order.id}`);
    // Aucune référence donnée, mais l'argent est là : le vendeur peut confirmer.
    await expect(orderState(admin)).toHaveText("Pas encore payée");
    await admin.getByRole("button", { name: "C'est arrivé" }).click();
    await expect(orderState(admin)).toHaveText("À emballer");

    await page.reload();
    // Rien de personnalisé dans cette commande : on la prépare, on ne la fabrique pas.
    await expect(title).toHaveText("On prépare votre harona.");
    await expect(page.locator("#paiement-titre")).toHaveCount(0);
    await expect(page.getByRole("listitem").filter({ hasText: "Payé (Fait)" })).toContainText(/\d+ h \d\d/);
    await expect(current).toContainText("Préparation");
    // La confirmation n'a plus d'objet : elle mène au suivi.
    await page.goto(`${url}/thanks`);
    await expect(page).toHaveURL(new RegExp(`${url}$`));

    await admin.getByLabel("Numéro de suivi").fill("6C00011122233");
    await admin.getByRole("button", { name: "Le livreur est passé" }).click();
    await expect(orderState(admin)).toHaveText("En route");
    await page.reload();
    await expect(title).toHaveText("Votre harona est en route.");
    await expect(current).toContainText("Le livreur vous appelle avant de passer");
    await expect(current).toContainText("Numéro de suivi : 6C00011122233");
    await expect(page.getByRole("listitem").filter({ hasText: "Chez vous" })).toContainText("Mercredi 30 décembre");

    await admin.getByRole("button", { name: "C'est livré" }).click();
    await expect(orderState(admin)).toHaveText("Livrée");
    await page.reload();
    await expect(title).toHaveText("Votre harona est arrivé.");
    await expect(current).toHaveCount(0);
    for (const step of ["Payé", "Préparé", "En route", "Chez vous"]) await expect(page.getByRole("listitem").filter({ hasText: `${step} (Fait)` })).toHaveCount(1);
    await expectAccessible(page, "suivi d'une commande livrée");
    check();
  } finally {
    await context.close();
    await db.order.delete({ where: { id: order.id } });
  }
});

test("panier : les quantités s'arrêtent à un, « Retirer » enlève la ligne, la bande propose d'autres objets", async ({ page }) => {
  const check = watchErrors(page);
  await coffeeInCart(page);
  await page.goto("/fr/cart");
  const line = page.getByRole("main").getByRole("listitem").filter({ has: page.getByRole("button", { name: /^Retirer Café en grains/ }) });
  const less = line.getByRole("button", { name: "Diminuer la quantité" });
  await expect(less).toHaveAttribute("aria-disabled", "true");
  await line.getByRole("button", { name: "Augmenter la quantité" }).click();
  await expect(line).toContainText("36 000 Ar");
  await expect(page.getByText("dès 39 000 Ar")).toBeVisible();
  await less.click();
  await expect(page.getByText("dès 21 000 Ar")).toBeVisible();
  await expect(less).toHaveAttribute("aria-disabled", "true");
  await less.click({ force: true });
  await expect(line.getByText("1", { exact: true })).toBeVisible();

  const ideas = page.getByRole("region", { name: "Il reste de la place" });
  expect(await ideas.getByRole("link").count()).toBeGreaterThan(0);
  for (const link of await ideas.getByRole("link").all()) await expect(link).toHaveAttribute("href", /\/fr\/products\/.+\?/);

  await line.getByRole("button", { name: /^Retirer/ }).click();
  await expect(page.getByText("Il est vide. Remettez-y quelque chose.")).toBeVisible();
  await expect(page.getByRole("region", { name: "Par quoi commencer ?" })).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: "Commander", exact: true })).toHaveCount(0);
  await page.goto("/fr/checkout");
  await expect(page).toHaveURL(/\/fr\/cart$/);
  check();
});

test("axe : panier, commande d'un cadeau, confirmation, suivi et recherche d'une commande", async ({ page }) => {
  const order = await existingOrder({ gift: true, senderName: "Noro", senderPhone: DONNE });
  try {
    await coffeeInCart(page);
    await page.goto("/fr/cart");
    await page.getByText("J'ai un code promo").click();
    await expectAccessible(page, "panier, code promo déplié");
    await page.goto("/fr/checkout");
    await page.getByRole("checkbox", { name: /C'est un cadeau/ }).check();
    await expectAccessible(page, "commande d'un cadeau");
    await page.goto(`/fr/order/${order.id}/thanks`);
    await page.getByText("J'ai envoyé l'argent").click();
    await expectAccessible(page, "confirmation, référence dépliée");
    await page.goto(`/fr/order/${order.id}`);
    await expectAccessible(page, "suivi");
    await page.goto("/fr/order");
    await expectAccessible(page, "recherche d'une commande");
  } finally {
    await db.order.delete({ where: { id: order.id } });
  }
});
