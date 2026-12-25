import { expect, test, type Page } from "@playwright/test";
import { expectAccessible, login, readOutbox, watchErrors } from "./helpers";

/*
 * « Mot de passe oublié ? », de la demande au nouveau mot de passe, par l'e-mail reçu (outbox du serveur de test). Compte
 * créé ici, jamais celui de démonstration. Limites de débit, envois simultanés, jetons falsifiés :
 * src/lib/__tests__/password-*.test.ts.
 */

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const received = async (email: string) => (await readOutbox()).filter((m) => m.to === email);
const SENT = "Si un compte existe à cette adresse, le lien vient de partir. Il est valable une heure. Pensez à regarder dans les indésirables.";

async function ask(page: Page, email: string) {
  await page.goto("/fr/password/forgot");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("button", { name: "Recevoir le lien" }).click();
  await expect(page.locator("main").getByRole("status")).toHaveText(SENT);
}

test.beforeEach(async ({ page }) => {
  // Adresse propre à chaque test : ni les comptes créés ni les demandes ne pèsent sur les limites des autres fichiers.
  // Seulement vers le site : envoyé aussi à fonts.gstatic.com, l'en-tête ferait refuser les polices (voir `adressePropre`, etabli.ts).
  const adresse = `198.51.100.${170 + Math.floor(Math.random() * 80)}`;
  await page.route(/^http:\/\/localhost:\d+\//, (route) => route.continue({ headers: { ...route.request().headers(), "x-forwarded-for": adresse } }));
});

test("mot de passe oublié : lien reçu, nouveau mot de passe, ancien refusé, lien à usage unique", async ({ page }) => {
  const check = watchErrors(page);
  const email = `oubli.${Date.now()}@example.com`;
  await page.goto("/fr/register");
  await page.getByLabel("Votre prénom").fill("Fanja");
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Mot de passe").fill("ancien-mdp-1");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL("**/fr/account");
  await page.context().clearCookies({ name: "session" });

  await page.goto("/fr/login");
  await page.getByRole("link", { name: "Mot de passe oublié ?" }).click();
  await expect(page).toHaveURL(/\/fr\/password\/forgot$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Mot de passe oublié ?");
  await ask(page, email);
  await expectAccessible(page, "mot de passe oublié, lien envoyé");

  await expect.poll(async () => (await received(email)).length).toBe(1);
  const [mail] = await received(email);
  const link = mail.text.match(/https?:\/\/\S+\/fr\/password\/reset#\S+/)![0];
  const token = link.split("#")[1];

  // Le jeton ne part ni dans une adresse demandée au serveur, ni dans l'en-tête Referer.
  const leaks: string[] = [];
  page.on("request", (r) => {
    if (r.url().split("#")[0].includes(token) || (r.headers().referer ?? "").includes(token)) leaks.push(r.url());
  });
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Choisissez un nouveau mot de passe.");
  await expect(page).toHaveURL(/\/fr\/password\/reset$/);
  const field = page.getByLabel("Nouveau mot de passe");
  const submit = page.getByRole("button", { name: "Modifier le mot de passe" });
  await expect(field).toHaveAttribute("autocomplete", "new-password");
  await expectAccessible(page, "nouveau mot de passe");

  // Trop court (contrôle du navigateur levé) : refusé sur le champ, le lien sert encore.
  await field.evaluate((input: HTMLInputElement) => (input.form!.noValidate = true));
  await field.fill("court");
  await submit.click();
  await expect(field).toHaveAttribute("aria-invalid", "true");
  await field.fill("nouveau-mdp-1");
  await submit.click();
  await expect(page).toHaveURL(/\/fr\/login\?reset=1$/);
  await expect(page.locator("main").getByRole("status")).toHaveText("Votre mot de passe est changé. Connectez-vous avec le nouveau.");
  await expectAccessible(page, "connexion après le changement");
  expect(leaks).toEqual([]);

  await login(page, email, "ancien-mdp-1");
  await expect(page.getByText("E-mail ou mot de passe incorrect.")).toBeVisible();
  await login(page, email, "nouveau-mdp-1");
  await page.waitForURL("**/fr/account");

  // Même lien une seconde fois.
  await page.goto(link);
  await field.fill("encore-un-autre");
  await submit.click();
  await expect(page.locator("main").getByRole("alert")).toContainText("Ce lien est périmé, incomplet ou déjà utilisé.");
  await expect(field).toHaveCount(0);
  await expectAccessible(page, "lien déjà utilisé");
  await page.locator("main").getByRole("link", { name: "Demander un nouveau lien" }).click();
  await expect(page).toHaveURL(/\/fr\/password\/forgot$/);
  check();
});

test("mot de passe oublié : adresse inconnue, même message et aucun e-mail", async ({ page }) => {
  const check = watchErrors(page);
  const unknown = `personne.${Date.now()}@example.com`;
  await ask(page, unknown);
  // Témoin : une demande faite après, pour un compte connu, est arrivée ; celle-ci aurait donc eu le temps de l'être.
  const known = `temoin.${Date.now()}@example.com`;
  await page.goto("/fr/register");
  await page.getByLabel("Votre prénom").fill("Hery");
  await page.getByLabel("Adresse e-mail").fill(known);
  await page.getByLabel("Mot de passe").fill("motdepasse1");
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await page.waitForURL("**/fr/account");
  await ask(page, known);
  await expect.poll(async () => (await received(known)).length).toBe(1);
  expect(await received(unknown)).toHaveLength(0);
  check();
});

test("mot de passe oublié : rien ne déborde à 320 px, lien sans jeton compris", async ({ page }) => {
  const check = watchErrors(page);
  await page.setViewportSize({ width: 320, height: 700 });
  for (const locale of ["fr", "en", "mg"]) {
    await page.goto(`/${locale}/password/forgot`);
    expect(await overflow(page), `${locale}, demande`).toBeLessThanOrEqual(0);
    await page.goto(`/${locale}/password/reset#jeton`);
    await expect(page.locator('input[name="password"]')).toBeVisible();
    expect(await overflow(page), `${locale}, nouveau mot de passe`).toBeLessThanOrEqual(0);
    await page.goto(`/${locale}/login?reset=1`);
    expect(await overflow(page), `${locale}, connexion`).toBeLessThanOrEqual(0);
    await page.goto(`/${locale}/password/reset`);
    await expect(page.locator("main").getByRole("alert")).toBeVisible();
    expect(await overflow(page), `${locale}, lien sans jeton`).toBeLessThanOrEqual(0);
    await expectAccessible(page, `lien sans jeton (${locale})`);
  }
  check();
});
