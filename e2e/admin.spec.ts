import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, test } from "@playwright/test";
import { ADMIN, expectAccessible, login, watchErrors, CART_ADD_TIMEOUT } from "./helpers";

test.beforeEach(async ({ page }) => {
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
});

test("toutes les pages du back-office s'affichent", async ({ page }) => {
  const check = watchErrors(page);
  for (const [url, title] of [
    ["/admin", /à remplir|à vérifier/],
    ["/admin/orders", "Commandes"],
    ["/admin/products", "Produits"],
    ["/admin/products/new", "Nouveau produit"],
    ["/admin/categories", "Rayons"],
    ["/admin/customers", "Clients"],
    ["/admin/newsletter", "Lettre"],
    ["/admin/wednesday", "Ce mercredi"],
    ["/admin/shipping", "Livraison"],
    ["/admin/promotions", "Codes promo"],
    ["/admin/reviews", "Avis"],
    ["/admin/settings", "Réglages"],
  ] as [string, string | RegExp][]) {
    await page.goto(url);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
  }
  check();
});

test("création d'un produit avec photo, visible en boutique", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/products/new");
  // exact : les champs traduits des onglets English et Malagasy s'appellent « Nom (anglais) »…
  await page.getByLabel("Nom", { exact: true }).fill("Plaid Test en laine");
  await page.getByLabel("Description", { exact: true }).fill("Un plaid de démonstration créé par le test automatique.");
  await page.getByLabel(/Prix de l'objet/).fill("59 900");
  await page.getByLabel("Référence", { exact: true }).fill("AL-TEST-001");
  await page.getByLabel("Quantité en stock").fill("7");
  await page.getByLabel("Rayon").selectOption({ label: "Maison" });
  // Erreur de validation côté serveur : le message s'affiche et la saisie est conservée.
  await page.getByLabel(/Ancien prix/).fill("10 000");
  await page.getByRole("button", { name: "Créer le produit" }).last().click();
  await expect(page.getByText("Le prix barré doit être supérieur au prix de vente.")).toBeVisible();
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Plaid Test en laine");
  await page.getByLabel(/Ancien prix/).fill("");

  await page.locator("input[type=file]").setInputFiles(path.join(process.cwd(), "public/products/plante.jpg"));
  await expect(page.getByText("Principale")).toBeVisible();
  await page.getByRole("button", { name: "Créer le produit" }).last().click();
  await page.waitForURL(/\/admin\/products(\?|$)/);

  await page.goto("/products/plaid-test-en-laine");
  await expect(page.getByRole("heading", { level: 1, name: "Plaid Test en laine" })).toBeVisible();
  await expect(page.getByText("59 900 Ar").first()).toBeVisible();
  check();
});

test("zones de livraison : création, validation, visible à la commande, la dernière zone ouverte est protégée", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/shipping");
  const ligne = (name: string) => page.getByRole("listitem").filter({ has: page.getByRole("heading", { level: 2, name, exact: true }) });
  await page.getByLabel("Nom", { exact: true }).fill("Nosy Be");
  await page.getByLabel("Prix, en Ar").fill("20 000");
  await page.getByLabel("De, en jours").fill("7");
  await page.getByLabel("À, en jours").fill("4");
  await page.getByRole("button", { name: "Créer la zone" }).click();
  await expect(page.getByText("Ce délai doit être au moins aussi long que le premier.")).toBeVisible();
  await expect(page.getByLabel("Nom", { exact: true })).toHaveValue("Nosy Be");
  await page.getByLabel("De, en jours").fill("4");
  await page.getByLabel("À, en jours").fill("7");
  await page.getByRole("button", { name: "Créer la zone" }).click();
  await expect(page.getByText("Zone créée.")).toBeVisible();
  await expect(ligne("Nosy Be")).toContainText("20 000 Ar");

  // Créée en dernier, elle monte d'un cran, puis redescend.
  const noms = page.getByRole("list", { name: "Zones de livraison" }).getByRole("heading", { level: 2 });
  await expect(noms.last()).toHaveText("Nosy Be");
  await page.getByRole("button", { name: "Monter Nosy Be" }).click();
  await expect(noms.last()).not.toHaveText("Nosy Be");
  await page.getByRole("button", { name: "Descendre Nosy Be" }).click();
  await expect(noms.last()).toHaveText("Nosy Be");

  // Fermée puis rouverte sans quitter la liste.
  const ouverte = page.getByRole("switch", { name: "Livrer, Nosy Be" });
  await ouverte.click();
  await expect(ligne("Nosy Be")).toContainText("Fermée pour le moment");
  await ouverte.click();
  await expect(ligne("Nosy Be")).toContainText("Au plus tard");

  // Côté boutique : la zone est proposée, sans traduction elle garde son nom français.
  await page.goto("/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await page.goto("/mg/checkout");
  await page.getByRole("radio", { name: /Nosy Be/ }).check();
  await expect(page.locator("dd[aria-live]")).toHaveText("38 000 Ar");
  await page.goto("/fr/help");
  await expect(page.locator("#livraison dl > div").filter({ hasText: "Nosy Be" })).toContainText(/20\s000\sAr\s*4 à 7 jours ouvrés/);

  // Suppression : la zone disparaît ; on ne peut pas fermer la boutique par mégarde en supprimant la dernière zone ouverte.
  await page.goto("/admin/shipping");
  for (const name of ["Nosy Be", "Autres localités", "Grandes villes de province", "Environs d'Antananarivo"]) {
    await page.getByRole("link", { name: `Modifier ${name}` }).click();
    await expect(page.getByRole("heading", { level: 2, name: `Modifier « ${name} »` })).toBeVisible();
    await page.getByRole("button", { name: "Supprimer cette zone" }).click();
    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(page.getByText("Zone supprimée.").first()).toBeVisible();
    await expect(ligne(name)).toHaveCount(0);
  }
  await page.getByRole("link", { name: "Modifier Antananarivo ville" }).click();
  await page.getByRole("button", { name: "Supprimer cette zone" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();
  await expect(page.getByText(/C'est la seule zone ouverte/)).toBeVisible();
  await expect(ligne("Antananarivo ville")).toHaveCount(1);
  check();
});

test("rayons : création, ordre, suppression puis rétablissement", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/categories");
  await page.getByRole("link", { name: "Ajouter un rayon" }).click();
  await expect(page.getByLabel("Nom en français")).toBeFocused();
  await page.getByLabel("Nom en français").fill("Rayon du test");
  await page.getByRole("tab", { name: /Malagasy/ }).click();
  await page.getByLabel("Nom en malgache").fill("Sokajy andrana");
  await page.getByRole("button", { name: "Créer le rayon" }).click();
  await expect(page.getByText("Rayon créé.")).toBeVisible();

  // Un nouveau rayon arrive en dernier ; la flèche garde le focus après le déplacement.
  const rayons = page.getByRole("main").getByRole("listitem");
  await expect(rayons.last()).toContainText("Rayon du test");
  const monter = page.getByRole("button", { name: "Monter Rayon du test" });
  await monter.click();
  await expect(rayons.last()).not.toContainText("Rayon du test");
  await expect(monter).toBeFocused();

  // Un rayon plein ne se supprime pas : c'est dit, sans bouton.
  await page.getByRole("link", { name: "Modifier Soin" }).click();
  await expect(page.getByText(/^Ce rayon contient \d+ produits?\./)).toBeVisible();
  await expect(page.getByRole("button", { name: "Supprimer ce rayon" })).toHaveCount(0);

  const supprimer = async () => {
    await page.getByRole("link", { name: "Modifier Rayon du test" }).click();
    await page.getByRole("button", { name: "Supprimer ce rayon" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
    await expect(rayons.filter({ hasText: "Rayon du test" })).toHaveCount(0);
  };
  await supprimer();
  await page.getByRole("button", { name: "Rétablir" }).click();
  await expect(rayons.filter({ hasText: "Rayon du test" })).toHaveCount(1);
  await supprimer();
  check();
});

test("codes promo : majuscules pendant la saisie, exemple calculé, création", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/admin/promotions");
  const code = page.getByLabel("Le mot à taper");
  await code.pressSequentially("tet-e2e");
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowLeft");
  await page.keyboard.type("s");
  await expect(code).toHaveValue("TEST-E2E");
  await expect(page.getByText("Un harona à 80 000 Ar passe à 72 000 Ar.")).toBeVisible();
  await page.getByLabel("Combien de fois").fill("5");
  await page.getByRole("button", { name: "Créer le code" }).click();
  await expect(page.getByText("Code TEST-E2E créé.")).toBeVisible();
  await expect(code).toHaveValue("");

  const ligne = page.getByRole("main").getByRole("listitem").filter({ hasText: "TEST-E2E" });
  await expect(ligne).toContainText("Utilisé 0 fois sur 5");
  await page.getByRole("button", { name: "Supprimer TEST-E2E" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Supprimer" }).click();
  await expect(page.getByRole("heading", { name: "TEST-E2E" })).toHaveCount(0);
  check();
});

// Point de vigilance 8, côté vendeur : le filtre de la liste des produits ignore les majuscules.
test("la recherche des produits ignore les majuscules", async ({ page }) => {
  await page.goto("/admin/products?q=TASSE");
  await expect(page.getByRole("row", { name: /Tasse en grès Vato/ })).toBeVisible();
});

test("lettre d'information : une inscription du pied de page se retrouve dans le back-office, l'export CSV, puis se retire", async ({ page, playwright, baseURL }) => {
  const check = watchErrors(page);
  // Adresse propre à ce test : l'inscription est limitée à 10 par heure et par adresse IP.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.61" });
  const email = `lettre-${Date.now()}@exemple.mg`;
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  await expect(footer.getByText("Désinscription à tout moment, par le lien de chaque lettre.")).toBeVisible();
  await footer.getByLabel("Votre e-mail pour la lettre d'information").fill(email);
  await footer.getByRole("button", { name: "S'inscrire" }).click();
  await expect(footer.getByRole("status")).toHaveText("Vérifiez votre boîte : un e-mail de confirmation vient de partir. S'il n'arrive pas, regardez dans vos indésirables.");

  await page.goto("/admin/newsletter");
  await expect(page.getByRole("heading", { level: 1, name: "Lettre" })).toBeVisible();
  await expect(page.getByText(/^\d+ adresses? confirmées? sur \d+\./)).toBeVisible();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: email });
  await expect(row).toBeVisible();
  // Pas encore confirmée : la confirmation se fait par le lien de l'e-mail (lettre.spec.ts).
  await expect(row).toContainText("Pas confirmée");
  // accessibilite.spec.ts contrôle la page vide (le seed n'inscrit personne) ; ici, avec une ligne et son bouton.
  await expectAccessible(page, "admin lettre d'information, avec une adresse");

  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Télécharger la liste" }).click()]);
  expect(download.suggestedFilename()).toMatch(/^lettre-inscrits-\d{4}-\d{2}-\d{2}\.csv$/);
  const csv = await readFile(await download.path(), "utf8");
  const lines = csv.split("\r\n");
  expect(lines[0]).toBe("email,inscription,confirmee");
  expect(lines).toContainEqual(expect.stringMatching(new RegExp(`^${email.replaceAll(".", "\\.")},\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}\\+03:00,non$`)));
  expect(csv.endsWith("\r\n")).toBe(true);

  // Sans session administrateur, l'export ne révèle rien.
  const anonymous = await playwright.request.newContext({ baseURL });
  const res = await anonymous.get("/api/admin/newsletter", { maxRedirects: 0 });
  expect(res.status()).toBe(404);
  expect(await res.text()).not.toContain(email);
  await anonymous.dispose();

  // Demande de désinscription : on peut renoncer, puis on confirme.
  await row.getByRole("button", { name: `Retirer ${email}` }).click();
  const dialog = page.getByRole("dialog", { name: `Retirer ${email} de la lettre ?` });
  await dialog.getByRole("button", { name: "Garder" }).click();
  await expect(dialog).toBeHidden();
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: `Retirer ${email}` }).click();
  await dialog.getByRole("button", { name: "Retirer", exact: true }).click();
  await expect(page.getByText("Adresse retirée de la lettre d'information.")).toBeVisible();
  await expect(row).toHaveCount(0);
  check();
});
