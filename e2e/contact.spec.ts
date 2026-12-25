import { expect, test } from "@playwright/test";
import { expectAccessible, readOutbox, watchErrors } from "./helpers";

/*
 * Page d'aide : le formulaire « Écrivez-nous » jusqu'à l'e-mail reçu par le vendeur (outbox du serveur de test), et la
 * question des retours, ouverte par son adresse. Limite de débit, champ piège, échec d'envoi : src/lib/__tests__/contact.test.ts.
 */

test("écrire à la boutique : champs refusés, puis message envoyé au vendeur", async ({ page }) => {
  const check = watchErrors(page);
  // Adresse propre à ce test : cinq messages par heure et par adresse.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": `198.51.100.${70 + Math.floor(Math.random() * 100)}` });
  await page.goto("/fr/help#ecrire");
  const form = page.locator("#ecrire");
  const message = form.getByLabel("Votre message");
  const contact = form.getByLabel("Votre téléphone ou e-mail");
  const texte = `Essai ${Date.now()} <b>gras</b>`;

  await message.fill(texte);
  await contact.fill("Rakoto");
  await form.getByRole("button", { name: "Envoyer" }).click();
  await expect(form.getByText("Indiquez un e-mail, ou un numéro malgache comme 034 12 345 67.")).toBeVisible();
  await expect(contact).toBeFocused();
  await expect(message).toHaveValue(texte);
  await expectAccessible(page, "aide, formulaire refusé");

  await contact.fill("rakoto@exemple.mg");
  await form.getByRole("button", { name: "Envoyer" }).click();
  await expect(form.getByRole("status")).toHaveText("Message envoyé, merci. On vous répond vite.");
  await expect(message).toHaveValue("");
  await expect(contact).toHaveValue("");
  await expectAccessible(page, "aide, message envoyé");

  const [mail, ...others] = (await readOutbox()).filter((m) => m.text.includes(texte));
  expect(others).toHaveLength(0);
  expect(mail.replyTo).toBe("rakoto@exemple.mg");
  expect(mail.subject).toMatch(/^Message reçu sur le site, /);
  expect(mail.html).toContain("&lt;b&gt;gras&lt;/b&gt;");
  check();
});

test("aide : la première question est ouverte, /help#retours ouvre les retours", async ({ page }) => {
  await page.goto("/fr/help");
  await expect(page.locator("#questions details[open]")).toHaveCount(1);
  await expect(page.locator("#questions details").first()).toHaveAttribute("open");
  await expect(page.getByText("Prévenez-nous sous 30 jours.")).toBeHidden();

  await page.goto("/fr/legal");
  await page.goto("/fr/help#retours");
  await expect(page.getByText("Prévenez-nous sous 30 jours.")).toBeInViewport();
});
