import { expect, test } from "@playwright/test";
import { ADMIN, CART_ADD_TIMEOUT, login, watchErrors } from "./helpers";

test("annonce : une version par langue, le français sert de repli", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/fr/admin/settings");
  const french = page.getByLabel("En français");
  const english = page.getByLabel(/^En anglais/);
  const save = async () => {
    await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
    await expect(page.getByText("Réglages enregistrés.")).toBeVisible();
  };
  const frenchText = await french.inputValue();
  // Texte d'origine de l'annonce anglaise, remis à la fin pour les autres parcours (base partagée).
  const originalEnglish = await english.inputValue();
  expect(frenchText).not.toBe("");

  try {
    await english.fill("Test banner in English");
    await save();
    await page.goto("/en");
    await expect(page.getByText("Test banner in English")).toBeVisible();
    await page.goto("/fr");
    await expect(page.getByText(frenchText, { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Test banner in English")).toHaveCount(0);

    // Champ vidé : l'anglais retombe sur le français.
    await page.goto("/fr/admin/settings");
    await english.fill("");
    await save();
    await page.goto("/en");
    await expect(page.getByText(frenchText, { exact: true }).first()).toBeVisible();
    await expect(page.getByText("Test banner in English")).toHaveCount(0);
  } finally {
    await page.goto("/fr/admin/settings");
    await english.fill(originalEnglish);
    await save();
  }
  check();
});

test("réglages et livraison : l'interface passe en anglais et en malgache", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/en/admin/settings");
  await expect(page.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Save settings" })).toBeVisible();
  await page.goto("/en/admin/shipping");
  await expect(page.getByRole("heading", { level: 1, name: "Delivery" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Create zone" })).toBeVisible();
  await page.goto("/mg/admin/shipping");
  await expect(page.getByRole("heading", { level: 1, name: "Fanaterana" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Hamorona ny faritra" })).toBeVisible();
  check();
});

test("être payé : un moyen éteint disparaît de la commande et garde son numéro", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/fr/admin/settings");
  const numero = page.getByLabel("MVola", { exact: true });
  const interrupteur = page.getByRole("switch", { name: "Proposer MVola" });
  const save = async () => {
    await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
    await expect(page.getByText("Réglages enregistrés.").last()).toBeVisible();
  };
  const avant = await numero.inputValue();
  expect(avant).not.toBe("");

  try {
    // Allumé sans numéro : refusé, au champ.
    await numero.fill("");
    await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
    await expect(page.getByText("Mettez votre numéro, ou éteignez MVola.")).toBeVisible();
    await expect(numero).toBeFocused();

    // Un premier numéro rallume le moyen tout seul.
    await interrupteur.uncheck();
    await numero.fill(avant);
    await expect(interrupteur).toBeChecked();
    await interrupteur.uncheck();
    await save();
    await page.reload();
    await expect(numero).toHaveValue(avant);
    await expect(interrupteur).not.toBeChecked();

    await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
    await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
    await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    await page.goto("/fr/checkout");
    await expect(page.getByRole("radio", { name: /Orange Money/ })).toBeVisible();
    await expect(page.getByRole("radio", { name: /MVola/ })).toHaveCount(0);

    await page.goto("/fr/admin/settings");
    await interrupteur.check();
    await save();
    await page.goto("/fr/checkout");
    await expect(page.getByRole("radio", { name: /MVola/ })).toBeVisible();
  } finally {
    await page.goto("/fr/admin/settings");
    await numero.fill(avant);
    await interrupteur.check();
    await save();
  }
  check();
});

test("paiement à la livraison éteint : la boutique ne le promet plus", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  const especes = page.getByRole("switch", { name: "À la livraison" });
  const regler = async (allume: boolean) => {
    await page.goto("/fr/admin/settings");
    await especes.setChecked(allume);
    await page.getByRole("button", { name: "Enregistrer les réglages" }).click();
    await expect(page.getByText("Réglages enregistrés.").last()).toBeVisible();
  };
  try {
    await regler(false);
    await page.goto("/fr/help");
    await expect(page.locator("#paiement")).toContainText("MVola");
    await expect(page.locator("#paiement")).not.toContainText("en espèces");
  } finally {
    await regler(true);
  }
  await page.goto("/fr/help");
  await expect(page.locator("#paiement")).toContainText("en espèces");
  check();
});

test("livraison offerte : l'interrupteur coupe le seuil, puis en propose un", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  await page.goto("/fr/admin/shipping");
  const offerte = page.getByRole("switch", { name: "Livraison offerte" });
  const seuil = page.getByLabel("À partir de, en Ar");
  const avant = await seuil.inputValue();
  try {
    await offerte.click();
    await expect(seuil).toHaveCount(0);
    await page.reload();
    await expect(offerte).not.toBeChecked();
    await offerte.click();
    await expect(seuil).toHaveValue("150 000");
  } finally {
    if ((await offerte.getAttribute("aria-checked")) === "false") await offerte.click();
    if ((await seuil.inputValue()) !== avant) {
      await seuil.fill(avant);
      await page.getByRole("button", { name: "Enregistrer", exact: true }).first().click();
      await expect(page.getByText("Livraison offerte enregistrée.")).toBeVisible();
    }
  }
  check();
});
