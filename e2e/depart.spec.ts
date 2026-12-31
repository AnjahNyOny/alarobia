import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, login, watchErrors } from "./helpers";

/*
 * Tâche 7.4b : la boutique telle que `prisma/init-production.mjs` la laisse au départ (presque tous les produits en brouillon,
 * aucun numéro Mobile Money, aucune commande). Chaque test met la base dans l'état voulu, puis la rend exactement comme il l'a
 * trouvée, même en cas d'échec : la suite partage la base et ne fait tourner qu'un test à la fois (`workers: 1`).
 */

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

type Numbers = { mvolaNumber: string; orangeMoneyNumber: string; airtelMoneyNumber: string };

/** Numéros Mobile Money du vendeur remplacés le temps de `run`, puis ceux qui étaient en base (`paiement.spec.ts` en change un). */
async function withNumbers(numbers: Numbers, run: () => Promise<void>) {
  const before = await db.storeSettings.findUniqueOrThrow({ where: { id: 1 }, select: { mvolaNumber: true, orangeMoneyNumber: true, airtelMoneyNumber: true } });
  await db.storeSettings.update({ where: { id: 1 }, data: numbers });
  try {
    await run();
  } finally {
    await db.storeSettings.update({ where: { id: 1 }, data: before });
  }
}

/** « En trois gestes », sur l'accueil, dans toutes les langues. */
const steps = (page: Page) => page.locator('section[aria-labelledby="etapes-titre"]');
/** Section « Paiement » de l'aide. */
const paymentAnswer = (page: Page) => page.locator("#paiement p");

test("seuls les opérateurs dont le numéro est saisi sont annoncés", async ({ page }) => {
  const check = watchErrors(page);
  await withNumbers({ mvolaNumber: "034 00 123 45", orangeMoneyNumber: "", airtelMoneyNumber: "033 00 123 45" }, async () => {
    await page.goto("/fr");
    await expect(steps(page)).toContainText("Par MVola ou Airtel Money, ou à la livraison.");
    await expect(steps(page)).not.toContainText("Orange Money");

    await page.goto("/fr/help");
    await expect(paymentAnswer(page)).toHaveText(/^MVola ou Airtel Money\s: vous envoyez la somme, on commence à fabriquer\./);
    await expect(paymentAnswer(page)).toContainText("Ou en espèces, au livreur, en échange du harona.");
    await expect(paymentAnswer(page)).not.toContainText("Orange Money");

    await page.goto("/fr/about");
    await expect(page.getByText("Vous payez par MVola ou Airtel Money, ou en espèces quand le colis arrive.")).toBeVisible();

    await page.goto("/fr/gifts");
    await expect(page.getByText("Vous êtes loin ?")).toBeVisible();

    await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
    await expect(page.getByText("Paiement par MVola ou Airtel Money, ou à la livraison.")).toBeVisible();

    // La liste se forme dans chaque langue.
    await page.goto("/en");
    await expect(steps(page)).toContainText("By MVola or Airtel Money, or on delivery.");
    await page.goto("/mg");
    await expect(steps(page)).toContainText("Amin'ny MVola na Airtel Money, na rehefa tonga ny entana.");
  });
  check();
});

test("sans numéro Mobile Money, seul le paiement à la livraison est annoncé", async ({ page }) => {
  const check = watchErrors(page);
  await withNumbers({ mvolaNumber: "", orangeMoneyNumber: "", airtelMoneyNumber: "" }, async () => {
    const operators = /Mobile Money|MVola|Orange Money|Airtel Money/;
    await page.goto("/fr");
    await expect(steps(page)).toContainText("En espèces, à la livraison.");
    await expect(steps(page)).not.toContainText(operators);

    await page.goto("/fr/help");
    await expect(paymentAnswer(page)).toHaveText("En espèces, au livreur, en échange du harona.");
    // Les remboursements passent par Mobile Money : seule la section du paiement ne doit citer aucun opérateur.
    await expect(paymentAnswer(page)).not.toContainText(operators);

    await page.goto("/fr/about");
    await expect(page.getByText("Vous payez en espèces, quand le colis arrive.")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText(operators);

    // Offrir : payer de loin n'est promis qu'avec un Mobile Money ouvert.
    await page.goto("/fr/gifts");
    await expect(page.getByText("c’est la personne qui reçoit le colis qui paie")).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText("Vous êtes loin ?");

    await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
    await expect(page.getByText("Paiement à la livraison.", { exact: true })).toBeVisible();
    await expect(page.getByRole("main")).not.toContainText(operators);
    // L'établi ne parle pas du paiement.
    await page.goto("/fr/products/tasse-en-gres-vato");
    await expect(page.getByRole("main")).not.toContainText(operators);

    await page.goto("/en");
    await expect(steps(page)).toContainText("Cash on delivery.");
    await page.goto("/mg");
    await expect(steps(page)).toContainText("Vola eny an-tanana, rehefa tonga ny entana.");
  });
  check();
});

test("un rayon sans article le dit, et renvoie vers tous les produits ; avec un filtre, le message reste celui d'une recherche", async ({ page }) => {
  const check = watchErrors(page);
  const aisle = await db.category.create({ data: { name: "Rayon d'essai", slug: "rayon-d-essai-e2e", position: 99, translations: { create: [{ locale: "en", name: "Test aisle" }] } } });
  try {
    await page.goto(`/fr/products?category=${aisle.slug}`);
    const main = page.getByRole("main");
    await expect(main.getByText("Ce rayon est encore vide", { exact: true })).toBeVisible();
    await expect(main.getByText("Aucun article n'y est en vente pour le moment.", { exact: true })).toBeVisible();
    await expect(main.getByText("Aucun article ne correspond")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveAttribute("href", "/fr/products");

    // Le tri ne filtre rien : le rayon reste « vide ».
    await page.goto(`/fr/products?category=${aisle.slug}&sort=newest`);
    await expect(main.getByText("Ce rayon est encore vide", { exact: true })).toBeVisible();

    await page.goto(`/en/products?category=${aisle.slug}`);
    await expect(main.getByText("This aisle is still empty", { exact: true })).toBeVisible();
    await expect(main.getByRole("link", { name: "View all products" })).toHaveAttribute("href", "/en/products");

    // Un filtre actif : c'est lui qui peut expliquer l'absence de résultat.
    await page.goto(`/fr/products?category=${aisle.slug}&stock=1`);
    await expect(main.getByText("Aucun article ne correspond", { exact: true })).toBeVisible();
    await expect(main.getByText("Essayez un autre mot ou retirez un filtre.", { exact: true })).toBeVisible();
    await expect(main.getByText("Ce rayon est encore vide")).toHaveCount(0);
  } finally {
    await db.category.delete({ where: { id: aisle.id } });
  }
  check();
});

test("une recherche sans résultat garde son message", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/products?q=introuvable-e2e");
  const main = page.getByRole("main");
  await expect(main.getByText("Aucun article ne correspond", { exact: true })).toBeVisible();
  await expect(main.getByText("Essayez un autre mot ou retirez un filtre.", { exact: true })).toBeVisible();
  await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveAttribute("href", "/fr/products");
  check();
});

test("sans article à prix réduit, la page Promotions le dit ; avec un autre filtre, le message reste celui d'une recherche", async ({ page }) => {
  const check = watchErrors(page);
  // SQL brut : `updatedAt` ne bouge pas. Chaque prix barré est remis tel quel à la fin.
  const onSale = await db.$queryRaw<{ id: string; compareAtCents: number }[]>`SELECT id, "compareAtCents" FROM "Product" WHERE "compareAtCents" IS NOT NULL`;
  expect(onSale.length).toBeGreaterThan(0);
  await db.$executeRaw`UPDATE "Product" SET "compareAtCents" = NULL WHERE "compareAtCents" IS NOT NULL`;
  try {
    await page.goto("/fr/products?sale=1");
    const main = page.getByRole("main");
    await expect(main.getByText("Aucune promotion en ce moment", { exact: true })).toBeVisible();
    await expect(main.getByText("Les articles à prix réduit apparaîtront ici.", { exact: true })).toBeVisible();
    await expect(main.getByText("Aucun article ne correspond")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveAttribute("href", "/fr/products");

    await page.goto("/en/products?sale=1");
    await expect(main.getByText("No deals right now", { exact: true })).toBeVisible();

    // Promotions et un autre filtre : c'est ce filtre qui peut expliquer l'absence de résultat.
    await page.goto("/fr/products?sale=1&stock=1");
    await expect(main.getByText("Aucun article ne correspond", { exact: true })).toBeVisible();
    await expect(main.getByText("Aucune promotion en ce moment")).toHaveCount(0);
  } finally {
    for (const p of onSale) await db.$executeRaw`UPDATE "Product" SET "compareAtCents" = ${p.compareAtCents} WHERE id = ${p.id}`;
  }
  check();
});

test("un catalogue sans article en ligne le dit, sans lien vers lui-même", async ({ page }) => {
  const check = watchErrors(page);
  // SQL brut : `updatedAt` ne bouge pas, le reste de la suite retrouve la base telle quelle.
  const online = await db.$queryRaw<{ id: string }[]>`SELECT id FROM "Product" WHERE status = 'ACTIVE'`;
  await db.$executeRaw`UPDATE "Product" SET status = 'DRAFT' WHERE status = 'ACTIVE'`;
  try {
    await page.goto("/fr/products");
    const main = page.getByRole("main");
    await expect(main.getByText("Aucun article en vente pour le moment", { exact: true })).toBeVisible();
    await expect(main.getByText("Le catalogue est en préparation. Revenez bientôt.", { exact: true })).toBeVisible();
    await expect(main.getByText("Aucun article ne correspond")).toHaveCount(0);
    await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveCount(0);

    // L'accueil garde sa promesse et son harona, avec le mot du visiteur ; tout ce qui montre un objet à vendre disparaît.
    await page.goto("/fr");
    await expect(page.getByRole("heading", { level: 1, name: "Remplissez votre harona." })).toBeVisible();
    await main.getByLabel("Votre prénom, ou celui de quelqu'un").fill("Tsiky");
    await expect(main.getByText("Tsiky", { exact: true })).toBeVisible();
    await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveAttribute("href", "/fr/products");
    await expect(main.getByRole("heading", { level: 2 })).toHaveText(["Mercredi, jour de marché.", "En trois gestes", "Partout sur l’île"]);
    await expect(main.locator('a[href*="/products/"]')).toHaveCount(0);
    await expect(main.getByRole("button")).toHaveCount(0);
    await expect(main.getByText(/Un T-shirt imprimé commandé aujourd'hui/)).toHaveCount(0);
  } finally {
    const ids = online.map((p) => p.id);
    await db.$executeRaw`UPDATE "Product" SET status = 'ACTIVE' WHERE id = ANY(${ids})`;
  }
  check();
});

test("« Aujourd'hui » : des commandes, puis aucune", async ({ page }) => {
  const check = watchErrors(page);
  await login(page, ADMIN.email, ADMIN.password);
  await page.waitForURL("**/admin");
  const ventes = page.getByRole("region", { name: "Les ventes" });
  const graphique = ventes.getByRole("slider", { name: "Ventes par jour" });
  const chiffre = (nom: string) => ventes.locator("dt").getByText(nom, { exact: true }).locator("xpath=following-sibling::dd[1]");
  const meilleurs = page.getByRole("region", { name: "Ce qui part le mieux" });

  // Avec les commandes du seed : un harona par commande à préparer, des ventes, et les objets qui partent.
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/haronas? ?à remplir\.$/);
  await expect(page.getByRole("main").getByRole("link", { name: /^Pour / })).not.toHaveCount(0);
  await expect(graphique).toHaveCount(1);
  await expect(chiffre("Encaissé")).toHaveText(/^[1-9][\d\s]*Ar$/);
  await expect(meilleurs.getByRole("listitem")).not.toHaveCount(0);

  // Sans commande : les commandes partent dans un schéma de sauvegarde, puis reviennent telles quelles (seule la table OrderItem en dépend).
  await db.$executeRawUnsafe(`DROP SCHEMA IF EXISTS e2e_depart_commandes CASCADE`);
  await db.$executeRawUnsafe(`CREATE SCHEMA e2e_depart_commandes`);
  await db.$executeRawUnsafe(`CREATE TABLE e2e_depart_commandes."Order" AS SELECT * FROM public."Order"`);
  await db.$executeRawUnsafe(`CREATE TABLE e2e_depart_commandes."OrderItem" AS SELECT * FROM public."OrderItem"`);
  const saved = await db.order.count();
  try {
    await db.$executeRawUnsafe(`DELETE FROM public."Order"`);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/^Rien à remplir ?aujourd'hui\.$/);
    await expect(page.getByText("Tous les paiements sont vérifiés.")).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: /^Pour / })).toHaveCount(0);
    await expect(ventes.getByText("Aucune vente encaissée sur la période.", { exact: true })).toBeVisible();
    await expect(graphique).toHaveCount(0);
    await expect(meilleurs).toHaveCount(0);
    // Des zéros, jamais « NaN » ni un pourcentage sans base.
    for (const [nom, valeur] of [["Encaissé", "0 Ar"], ["Commandes payées", "0"], ["Harona moyen", "0 Ar"]]) await expect(chiffre(nom)).toHaveText(valeur);
    await expect(ventes).not.toContainText(/NaN|Infinity/);
    // La liste des commandes aussi dit qu'il n'y en a pas encore.
    await page.goto("/admin/orders");
    await expect(page.getByText("Aucune commande", { exact: true })).toBeVisible();
    await expect(page.getByText("Les commandes apparaîtront ici dès le premier achat.", { exact: true })).toBeVisible();
    await expect(page.getByRole("table")).toHaveCount(0);
  } finally {
    await db.$transaction([
      db.$executeRawUnsafe(`DELETE FROM public."Order"`),
      db.$executeRawUnsafe(`INSERT INTO public."Order" SELECT * FROM e2e_depart_commandes."Order"`),
      db.$executeRawUnsafe(`INSERT INTO public."OrderItem" SELECT * FROM e2e_depart_commandes."OrderItem"`),
    ]);
    await db.$executeRawUnsafe(`DROP SCHEMA e2e_depart_commandes CASCADE`);
  }
  expect(await db.order.count()).toBe(saved);
  check();
});
