import { expect, test, type Page } from "@playwright/test";
import { ADMIN, confirmedOrderId, fillOrder, login, orderState, watchErrors, CART_ADD_TIMEOUT } from "./helpers";

test.describe.configure({ mode: "serial" });

/** Commande invitée d'un Clavier Frappe (2 en stock au départ) avec le moyen de paiement donné. Renvoie l'adresse de la confirmation. */
async function order(page: Page, email: string, payment: RegExp) {
  await page.goto("/fr/products/clavier-frappe");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/fr/checkout");
  await fillOrder(page, { name: "Noro Rasoa", phone: "033 45 678 90", district: "Tsaralalana", landmark: "Lot 7 A", email });
  await page.getByRole("radio", { name: payment }).check();
  await page.getByRole("button", { name: /^Commander/ }).click();
  await confirmedOrderId(page);
  return page.url();
}

/** Vérifie le stock du Clavier Frappe dans la liste des produits. */
const expectKeyboardStock = async (page: Page, stock: number) => {
  await page.goto("/admin/products?q=Clavier Frappe");
  await expect(page.getByRole("textbox", { name: "Stock, Clavier Frappe" })).toHaveValue(String(stock));
};

let unpaidOrderUrl = "";

// Point de vigilance 7 : le client dit avoir payé, l'argent n'arrive jamais.
test("Mobile Money déclaré mais jamais reçu : la commande reste en attente", async ({ page }) => {
  const check = watchErrors(page);
  unpaidOrderUrl = await order(page, "jamais.recu@example.com", /Orange Money/);
  // La carte de paiement change de titre une fois la référence donnée.
  const panel = page.getByRole("region", { name: /^Il reste à payer|par Orange Money$/ });
  // 120 000 Ar + 3 000 Ar de livraison, à envoyer au numéro Orange du vendeur.
  await expect(panel.getByRole("heading")).toHaveText("Il reste à payer 123 000 Ar");
  await expect(panel.getByText("032 00 123 45")).toBeVisible();
  await panel.getByText("J'ai envoyé l'argent").click();
  await panel.getByLabel("Référence de la transaction").fill("pp261114.1010.a00001");
  await panel.getByRole("button", { name: "Envoyer la référence" }).click();
  await expect(panel.getByText(/Transaction PP261114\.1010\.A00001 indiquée/)).toBeVisible();
  await expect(panel.getByRole("heading")).toHaveText("123 000 Ar par Orange Money");
  // Le client peut corriger une faute de frappe tant que le vendeur n'a pas tranché, même en revenant plus tard.
  await page.reload();
  await panel.getByText("Corriger la transaction indiquée").click();
  await panel.getByLabel("Référence de la transaction").fill("PP261114.1010.A00002");
  await panel.getByRole("button", { name: "Corriger la référence" }).click();
  await expect(panel.getByText(/Transaction PP261114\.1010\.A00002 indiquée/)).toBeVisible();
  // Déclarer ne vaut pas paiement : rien n'annonce un paiement reçu.
  await panel.getByRole("link", { name: "Suivre ma commande" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("On vérifie votre paiement.");
  await expect(page.getByText("Transaction PP261114.1010.A00002 à vérifier")).toBeVisible();
  await expect(page.getByText(/^Payé/)).toHaveCount(0);
  check();
});

test("le vendeur voit la référence, n'a rien reçu, annule : le stock est rendu", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  // Le dernier exemplaire reste réservé tant que la commande est en attente.
  await expectKeyboardStock(page, 1);

  await page.goto("/admin/orders?q=jamais.recu");
  const row = page.getByRole("row", { name: /Noro Rasoa/ });
  await expect(row).toContainText("Paiement à vérifier");
  await expect(row).toContainText("Orange Money");
  await row.getByRole("link", { name: "Noro Rasoa" }).click();
  await page.waitForURL(/\/admin\/orders\/c/);
  await expect(page.getByText("PP261114.1010.A00002")).toBeVisible();
  await expect(orderState(page)).toHaveText("L'argent est arrivé ?");
  await expect(page.getByText("Regardez sur votre téléphone que la somme est bien là avant de confirmer.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Le livreur est passé" })).toHaveCount(0);

  // « Pas reçu » ne change rien à la commande : il ouvre le message à envoyer au client.
  await page.getByRole("button", { name: "Pas reçu" }).click();
  await expect(page.getByText("Demandez à Noro de vérifier")).toBeFocused();
  await expect(page.getByText(/nous ne voyons pas encore votre paiement de 123\s000\sAr/)).toBeVisible();
  await expect(orderState(page)).toHaveText("L'argent est arrivé ?");

  await page.getByRole("button", { name: "Annuler la commande" }).click();
  const dialog = page.getByRole("dialog", { name: "Annuler pour de bon ?" });
  await expect(dialog).toContainText("Les objets retournent en stock.");
  await expect(dialog).not.toContainText("remboursez");
  await dialog.getByRole("button", { name: "Annuler la commande" }).click();
  await expect(page.getByText("Commande annulée.", { exact: true })).toBeVisible();
  await expect(orderState(page)).toHaveText("Annulée");
  await expect(page.getByText("Vous n'aviez rien reçu : il n'y a rien à rembourser.")).toBeVisible();
  await expect(page.getByRole("button", { name: /^C'est (arrivé|remboursé)$/ })).toHaveCount(0);
  await expectKeyboardStock(page, 2);
  check();
});

test("après l'annulation, le client ne peut plus déclarer de paiement", async ({ page }) => {
  await page.goto(unpaidOrderUrl);
  // La confirmation n'a plus rien à dire : elle mène au suivi.
  await expect(page).toHaveURL(/\/order\/c\w+$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cette commande est annulée.");
  await expect(page.locator("#paiement-titre")).toHaveCount(0);
  await expect(page.getByText(/J'ai envoyé l'argent|Corriger la transaction/)).toHaveCount(0);
  await expect(page.getByLabel("Référence de la transaction")).toHaveCount(0);
});

test("paiement à la livraison : pas d'indications Mobile Money, encaissé à la remise du colis", async ({ page }) => {
  const check = watchErrors(page);
  await order(page, "a.la.livraison@example.com", /En espèces, à la livraison/);
  await expect(page.getByRole("region", { name: /^Vous paierez .* au livreur$/ })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copier le numéro" })).toHaveCount(0);
  await expect(page.getByLabel("Référence de la transaction")).toHaveCount(0);

  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/admin/orders?q=a.la.livraison");
  const row = page.getByRole("row", { name: /Noro Rasoa/ });
  await expect(row).toContainText("À la livraison");
  await row.getByRole("link", { name: "Noro Rasoa" }).click();
  await page.waitForURL(/\/admin\/orders\/c/);
  await expect(orderState(page)).toHaveText("À emballer");
  const paiement = page.getByRole("region", { name: "Paiement" });
  await expect(paiement).toContainText("123 000 Ar en espèces, au livreur");
  await expect(paiement).toContainText("Pas encore reçu");
  await expect(page.getByRole("button", { name: /^C'est arrivé|confirmation du paiement/ })).toHaveCount(0);
  // Le numéro de suivi est facultatif.
  await page.getByRole("button", { name: "Le livreur est passé" }).click();
  await expect(orderState(page)).toHaveText("En route");
  await expect(paiement).toContainText("Pas encore reçu");
  await page.getByRole("button", { name: "Livré, 123 000 Ar reçus" }).click();
  await expect(orderState(page)).toHaveText("Livrée");
  await expect(paiement).toContainText(/Reçu aujourd’hui à/);
  check();
});

test("réglages : un numéro du mauvais réseau est refusé, un opérateur sans numéro n'est plus proposé", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/admin/settings");
  const mvola = page.getByRole("textbox", { name: "MVola", exact: true });
  const airtel = page.getByRole("textbox", { name: "Airtel Money", exact: true });
  const airtelOpen = page.getByRole("switch", { name: "Proposer Airtel Money" });
  await mvola.fill("032 11 222 33");
  await airtel.fill("");
  await airtelOpen.uncheck();
  await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
  await expect(page.getByText("Ce numéro n'est pas sur le réseau MVola (il commence par 034 ou 038).")).toBeVisible();
  await mvola.fill("+261 38 11 222 33");
  await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
  await expect(page.getByText("Réglages enregistrés.")).toBeVisible();
  // Le numéro est enregistré sous sa forme nationale, celle que le client verra.
  await page.reload();
  await expect(mvola).toHaveValue("038 11 222 33");
  await expect(airtel).toHaveValue("");
  await expect(airtelOpen).not.toBeChecked();

  await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/fr/checkout");
  await expect(page.getByRole("radio", { name: /MVola/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Orange Money/ })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Airtel Money/ })).toHaveCount(0);
  await expect(page.getByRole("radio", { name: /Carte bancaire/ })).toHaveCount(0);
  check();
});
