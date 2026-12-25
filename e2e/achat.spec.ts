import { expect, test } from "@playwright/test";
import { ADMIN, confirmedOrderId, fillOrder, login, orderState, paymentCard, watchErrors, CART_ADD_TIMEOUT } from "./helpers";

test.describe.configure({ mode: "serial" });

test("achat invité : panier, code promo, validation du formulaire, confirmation", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/products/casque-studio-one");
  await page.getByRole("button", { name: "Augmenter la quantité" }).click();
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.getByRole("link", { name: "Voir le harona" }).click();
  await page.waitForURL("**/cart");

  // Le code promo est replié : on le demande.
  await page.getByText("J'ai un code promo").click();
  await page.getByLabel("Code promo").fill("NIMPORTE");
  await page.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByText("n'existe pas")).toBeVisible();
  await page.getByLabel("Code promo").fill("bienvenue10");
  await page.getByRole("button", { name: "Appliquer" }).click();
  await expect(page.getByText("BIENVENUE10").first()).toBeVisible();

  await page.getByRole("link", { name: "Commander", exact: true }).click();
  await page.waitForURL("**/checkout");
  // Un numéro français n'est pas joignable par le livreur : le message dit quoi saisir.
  await fillOrder(page, { name: "Test Invité", phone: "06 11 22 33 44", district: "Ambohijatovo, Antsirabe", landmark: "En face de la pharmacie", email: "test.invite@example.com" });
  await page.getByRole("button", { name: "Commander et payer par MVola" }).click();
  await expect(page.getByText("Indiquez un numéro malgache, par exemple 034 12 345 67.")).toBeVisible();
  // La saisie est conservée après l'erreur : seul le champ fautif est à corriger.
  await expect(page.getByLabel("Quartier ou ville")).toHaveValue("Ambohijatovo, Antsirabe");
  await expect(page.getByLabel(/^Un repère pour le livreur/)).toHaveValue("En face de la pharmacie");

  await page.getByLabel("Téléphone", { exact: true }).fill("+261 34 11 222 33");
  // Le total suit la zone choisie : 2 × 350 000 Ar − 10 % = 630 000 Ar, au-dessus du seuil de gratuité.
  await expect(page.getByRole("radio", { name: /Antananarivo ville/ })).toBeChecked();
  await page.getByRole("radio", { name: /Grandes villes de province/ }).check();
  await expect(page.getByRole("radio", { name: /Grandes villes de province/ })).toBeChecked();
  await page.getByRole("button", { name: "Commander et payer par MVola" }).click();
  const id = await confirmedOrderId(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Misaotra, Test !");

  // MVola est proposé par défaut : la confirmation dit quoi envoyer, à quel numéro, puis attend la référence.
  const due = page.getByRole("region", { name: /^Il reste à payer/ });
  await expect(due.getByRole("heading")).toHaveText("Il reste à payer 630 000 Ar");
  await expect(due.getByText("034 00 123 45")).toBeVisible();
  await expect(due.getByText("Au nom de")).toBeVisible();
  await expect(due.getByText("Alarobia", { exact: true })).toBeVisible();
  await expect(due.getByText(/^AL-\d{6}$/)).toBeVisible();
  await expect(due.getByText(/^Vers le (lundi|mardi|mercredi|jeudi|vendredi|samedi) \d+ \S+, si vous payez aujourd'hui$/)).toBeVisible();

  // Le suivi relit l'adresse comme elle a été donnée, le téléphone ramené à la forme nationale, et la remise.
  await due.getByRole("link", { name: "Suivre ma commande" }).click();
  await page.waitForURL(`**/order/${id}`);
  await expect(page.getByText("Test Invité, Ambohijatovo, Antsirabe")).toBeVisible();
  await expect(page.getByText("En face de la pharmacie")).toBeVisible();
  await expect(page.getByText("034 11 222 33")).toBeVisible();
  await expect(page.getByText("630 000 Ar par MVola", { exact: true })).toBeVisible();
  await expect(page.getByText("Remise BIENVENUE10 : −70 000 Ar")).toBeVisible();
  await expect(page.getByText("Livraison offerte", { exact: true })).toBeVisible();

  await page.goto(`/order/${id}/thanks`);
  await due.getByText("J'ai envoyé l'argent").click();
  const panel = paymentCard(page);
  await panel.getByLabel("Référence de la transaction").fill("12");
  await panel.getByRole("button", { name: "Envoyer la référence" }).click();
  await expect(panel.getByText(/Référence invalide/)).toBeVisible();
  await panel.getByLabel("Référence de la transaction").fill(" 1234567890 ");
  await panel.getByRole("button", { name: "Envoyer la référence" }).click();
  await expect(panel.getByText(/Transaction 1234567890 indiquée le .* On vous écrit dès que l'argent est arrivé/)).toBeVisible();
  check();
});

test("le stock a baissé et l'administrateur expédie la commande", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/admin/orders?q=test.invite");
  // La liste signale la référence à vérifier ; la commande n'est pas payée tant que le vendeur ne l'a pas confirmé.
  const row = page.getByRole("row", { name: /Test Invité/ });
  await expect(row).toContainText("Paiement à vérifier");
  await row.getByRole("link", { name: "Test Invité" }).click();
  await page.waitForURL(/\/admin\/orders\/c/);
  await expect(orderState(page)).toHaveText("L'argent est arrivé ?");
  await expect(page.getByText("1234567890")).toBeVisible();
  await expect(page.getByRole("button", { name: "Le livreur est passé" })).toHaveCount(0);
  await page.getByRole("button", { name: "C'est arrivé" }).click();
  await expect(orderState(page)).toHaveText("À emballer");
  await expect(page.getByRole("button", { name: "C'est arrivé" })).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Paiement" })).toContainText(/Confirmé aujourd’hui à/);
  await page.getByLabel("Numéro de suivi").fill("6A00011122233");
  await page.getByRole("button", { name: "Le livreur est passé" }).click();
  await expect(orderState(page)).toHaveText("En route");
  await expect(page.getByText("Numéro de suivi : 6A00011122233", { exact: true })).toBeVisible();

  await page.goto("/admin/products?q=Casque Studio");
  await expect(page.getByRole("textbox", { name: "Stock, Casque Studio One" })).toHaveValue("18");
  check();
});

test("sous le seuil de gratuité, le total change avec la zone de livraison", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/cart");
  // Dans le panier, la livraison n'est pas encore connue : il annonce le total avec la zone la moins chère.
  await expect(page.getByText("Avec la livraison")).toBeVisible();
  await expect(page.getByText("dès 21 000 Ar")).toBeVisible();
  await page.goto("/checkout");
  // 18 000 Ar + 3 000 Ar pour Antananarivo ville, proposée par défaut.
  const total = page.locator("dd[aria-live]");
  await expect(total).toHaveText("21 000 Ar");
  await page.getByRole("radio", { name: /Autres localités/ }).check();
  await expect(total).toHaveText("33 000 Ar");
  // Chaque zone annonce sa date et son tarif.
  const zones = page.getByRole("group", { name: "Zone de livraison" }).getByRole("radio");
  for (const zone of await zones.all()) await expect(zone).toHaveAccessibleName(/\sVers le\s\p{L}+\s\d+(er)?\s\p{L}+\s[\d\s]+Ar$/u);
  check();
});
