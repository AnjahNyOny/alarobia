import { expect, test } from "@playwright/test";
import { createTranslator } from "next-intl";
import frMessages from "../messages/fr.json";
import mgMessages from "../messages/mg.json";
import { mergeMessages } from "../src/i18n/messages";
import { createDb } from "../src/lib/db";
import { formatPrice } from "../src/lib/format";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, CART_ADD_TIMEOUT, confirmedOrderId, login, orderState, paymentCard, readOutbox, watchErrors } from "./helpers";

/*
 * E-mails de commande (PLAN.md 7.12), lus dans l'outbox du serveur de test (`MAIL_OUTBOX`) : une commande passée en
 * malgache, payée par MVola, puis traitée par le vendeur. Chaque e-mail part après la réponse (`after()`) : on l'attend
 * avec `expect.poll`. Toute la suite partage l'outbox : les messages sont filtrés sur le numéro de la commande.
 * Un envoi qui échoue ne bloque pas la commande : prouvé par src/lib/__tests__/mail-notify.test.ts (l'outbox du serveur
 * de test ne peut pas échouer sur commande).
 */

test.describe.configure({ mode: "serial" });

type Translate = (key: string, values?: Record<string, string | number>) => string;
const translator = (locale: "fr" | "mg", messages: Parameters<typeof createTranslator>[0]["messages"]) => createTranslator({ locale, messages }) as unknown as Translate;
const mg = translator("mg", mergeMessages(frMessages, mgMessages));
const fr = translator("fr", frMessages);

const db = createDb(E2E_DATABASE_URL);
const BASE = "http://localhost:3100";
/** Destinataire des avis au vendeur sans SMTP (`DEMO_VENDOR`, src/lib/mail/order-mails.ts), écrit ici : le changer doit faire échouer ce test. */
const VENDOR = "vendeur@alarobia.example";
const email = `e-mails.${Date.now() % 1_000_000}@example.com`;
const reference = `MP${Date.now().toString(36).toUpperCase()}`;
const tracking = `6A${Date.now().toString().slice(-11)}`;
let orderId = "";
let number = "";

/** Messages de cette commande, du plus ancien au plus récent. */
const mailsOf = async (to: string) => (await readOutbox()).filter((m) => m.to === to && m.subject.includes(number));

test("commande Mobile Money en malgache : un e-mail au client, en malgache, et un avis au vendeur, en français", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/mg/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: mg("fiche.achat.ajouter", { prix: formatPrice(1_800_000, "MGA", "mg") }), exact: true }).click();
  await expect(page.getByRole("heading", { name: mg("cart.title") })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/mg/checkout");
  const field = (key: string) => page.getByLabel(mg(key), { exact: true });
  await field("checkout.fullName").fill("Fanja Rakotomalala");
  await field("checkout.phone").fill("034 21 654 98");
  await page.getByRole("main").getByLabel(new RegExp(`^${mg("checkout.email")}`)).fill(email);
  await field("checkout.district").fill("Ambatonakanga");
  await page.getByRole("radio", { name: /MVola/ }).check();
  await page.getByRole("button", { name: mg("payment.submit", { operator: "MVola" }), exact: true }).click();
  orderId = await confirmedOrderId(page);
  expect(new URL(page.url()).pathname).toBe(`/mg/order/${orderId}/thanks`);

  const order = await db.order.findUniqueOrThrow({ where: { id: orderId } });
  const settings = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 } });
  number = order.number;
  expect(order.locale).toBe("mg");

  await expect.poll(async () => (await mailsOf(email)).length + (await mailsOf(VENDOR)).length).toBe(2);
  const [client] = await mailsOf(email);
  expect(client.subject).toBe(mg("mail.received.subject", { number }));
  expect(client.html).toMatch(/<html lang="mg"/);
  expect(client.text).toContain(`${BASE}/mg/order/${orderId}`);
  expect(client.text).toContain(formatPrice(order.totalCents, "MGA", "mg"));
  expect(client.text).toContain(settings.mvolaNumber);
  expect(client.text).toContain("Fanja Rakotomalala");

  const [vendor] = await mailsOf(VENDOR);
  expect(vendor.subject).toBe(fr("mail.vendor.newOrder.subject", { number, amount: formatPrice(order.totalCents, "MGA", "fr") }));
  expect(vendor.html).toMatch(/<html lang="fr"/);
  expect(vendor.text).toContain(`${BASE}/fr/admin/orders/${orderId}`);
  expect(vendor.text).toContain("034 21 654 98");
  check();
});

test("le client indique sa référence : un avis au vendeur, rien au client", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto(`/mg/order/${orderId}`);
  const panel = paymentCard(page);
  await panel.getByText(mg("order.pay.sent"), { exact: true }).click();
  await panel.getByLabel(mg("payment.referenceLabel")).fill(reference);
  await panel.getByRole("button", { name: mg("payment.referenceSubmit") }).click();
  await expect(panel.getByText(new RegExp(reference)).first()).toBeVisible();

  await expect.poll(async () => (await mailsOf(VENDOR)).length).toBe(2);
  const declared = (await mailsOf(VENDOR))[1];
  expect(declared.subject).toBe(fr("mail.vendor.declared.subject", { number }));
  expect(declared.text).toContain(reference);
  expect(declared.text).toContain(`${BASE}/fr/admin/orders/${orderId}`);
  expect(await mailsOf(email)).toHaveLength(1);
  check();
});

test("« C'est arrivé » : un e-mail au client, dans la langue de sa commande", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/fr/admin/orders/${orderId}`);
  await page.getByRole("button", { name: "C'est arrivé" }).click();
  await expect(orderState(page)).toHaveText("À emballer");

  await expect.poll(async () => (await mailsOf(email)).length).toBe(2);
  const paid = (await mailsOf(email))[1];
  expect(paid.subject).toBe(mg("mail.status.PAID.subject", { number }));
  expect(paid.text).toContain(`${BASE}/mg/order/${orderId}`);
  // Rien de plus au vendeur : c'est lui qui a confirmé.
  expect(await mailsOf(VENDOR)).toHaveLength(2);
  check();
});

test("départ du colis : un e-mail avec le numéro de suivi ; numéro corrigé ensuite : pas d'e-mail, mais le client le voit", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto(`/fr/admin/orders/${orderId}`);
  const suivi = page.getByLabel("Numéro de suivi");
  await suivi.fill(tracking);
  await page.getByRole("button", { name: "Le livreur est passé" }).click();
  await expect(orderState(page)).toHaveText("En route");
  const shippedSubject = mg("mail.status.SHIPPED.subject", { number });
  await expect.poll(async () => (await mailsOf(email)).map((m) => m.subject)).toContain(shippedSubject);
  const envoyes = [mg("mail.received.subject", { number }), mg("mail.status.PAID.subject", { number }), shippedSubject];
  const mails = await mailsOf(email);
  expect(mails.map((m) => m.subject)).toEqual(envoyes);
  expect(mails[2].text).toContain(tracking);

  const corrige = tracking.replace("6A", "6Z");
  await page.getByText(`Numéro de suivi : ${tracking}`, { exact: true }).click();
  await suivi.fill(corrige);
  await page.getByRole("button", { name: "Enregistrer", exact: true }).click();
  await expect(page.getByText("Numéro de suivi enregistré.")).toBeVisible();
  await expect(page.getByText(`Numéro de suivi : ${corrige}`, { exact: true })).toBeVisible();
  // Rien à attendre à l'écran : on laisse à un message envoyé à tort le temps d'arriver.
  await page.waitForTimeout(1500);
  expect((await mailsOf(email)).map((m) => m.subject)).toEqual(envoyes);
  await page.goto(`/mg/order/${orderId}`);
  await expect(page.getByText(corrige)).toBeVisible();
  check();
});
