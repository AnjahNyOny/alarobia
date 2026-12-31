import { expect, test, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { formatDate } from "../src/lib/format";
import { madagascarTime } from "../src/lib/shipping";
import { ecrireJour, jourAffichable, jourEnBase } from "../src/lib/wednesday";
import { E2E_DATABASE_URL } from "./database";
import { ADMIN, expectAccessible, expectFocusShown, login, readOutbox, watchErrors } from "./helpers";

// « Offrir » (/gifts) et « Ce mercredi » (/wednesday). Prix du seed, création comprise : tasse 15 000, coussin 36 000,
// tote bag brodé 25 000, casquette brodée 29 000, gourde 49 000 Ar.

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

/** Mercredi courant à Madagascar, tel que la base le range ; `semaines` avant (négatif) ou après. */
const mercredi = (semaines = 0) => {
  const jour = jourEnBase(madagascarTime());
  return new Date(jour.getTime() + (semaines * 7 - ((jour.getUTCDay() + 4) % 7)) * 864e5);
};

/** Rend la table des mercredis telle qu'elle était, quoi que fasse le test. */
async function mercredisRendus(test: () => Promise<void>) {
  const avant = await db.wednesdayPick.findMany();
  try {
    await test();
  } finally {
    await db.wednesdayPick.deleteMany();
    await db.wednesdayPick.createMany({ data: avant });
  }
}

const atelier = (page: Page) => page.getByRole("region", { name: "À son nom" });
const objets = (page: Page) => atelier(page).getByRole("list", { name: "Les objets de ce harona" }).getByRole("listitem");
const perso = (href: string | null) => new URL(href!, "http://localhost").searchParams.get("perso");

test("offrir : choisir un harona y mène, changer le nom change tous les liens", async ({ page }) => {
  const check = watchErrors(page);
  await page.goto("/fr/gifts");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Un harona rempli, à son nom.");
  await expect(objets(page)).toHaveCount(3);
  await expect(atelier(page).getByText("76 000 Ar", { exact: true })).toBeVisible();
  // Le mot et le colis sans prix, demandés à la commande.
  await expect(atelier(page).getByRole("heading", { name: "Un mot de vous, pas de prix" })).toBeVisible();

  await page.getByRole("region", { name: "Idées de haronas à offrir" }).getByRole("link", { name: "Pour Dada" }).click();
  await expect(atelier(page)).toBeFocused();
  await expect(atelier(page).getByRole("heading", { level: 2 })).toBeInViewport();
  await expect(page.getByLabel("Le nom sur le harona")).toHaveValue("Dada");
  await expect(objets(page)).toHaveText([/Casquette en coton Masoandro\s*29\s000\sAr/, /Tasse en grès Vato\s*15\s000\sAr/]);
  await expect(atelier(page).getByText("44 000 Ar", { exact: true })).toBeVisible();

  const liens = atelier(page).getByRole("link", { name: /^Personnaliser/ });
  await page.getByLabel("Le nom sur le harona").fill("Zoé d'Ivato");
  await expect(liens).toHaveCount(2);
  for (const lien of await liens.all()) await expect.poll(async () => perso(await lien.getAttribute("href"))).toBe("Zoé d'Ivato");

  // Nom effacé : le harona invite à écrire, les liens n'ont plus de texte.
  await page.getByLabel("Le nom sur le harona").fill("");
  await expect(atelier(page).getByText("Votre nom", { exact: true })).toBeVisible();
  await expect(liens.last()).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato?idee=foot");

  await page.getByLabel("Le nom sur le harona").fill("Fara");
  await atelier(page).getByRole("link", { name: "Personnaliser Tasse en grès Vato" }).click();
  await page.waitForURL("**/fr/products/tasse-en-gres-vato?perso=Fara&idee=foot");
  check();
});

test("offrir au clavier : le harona choisi avec Entrée donne le focus à la section, qui se voit", async ({ page }) => {
  await page.goto("/fr/gifts");
  await page.getByRole("link", { name: "Pour Zoky" }).focus();
  await page.keyboard.press("Enter");
  await expect(atelier(page)).toBeFocused();
  await expectFocusShown(page, "section « À son nom »");
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Le nom sur le harona")).toBeFocused();
});

test.describe("sans JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("offrir : le lien d'un harona ouvre la page sur celui-là", async ({ page }) => {
    await page.goto("/fr/gifts");
    await page.getByRole("link", { name: "Pour Bebe" }).click();
    await page.waitForURL("**/fr/gifts?pour=Bebe#a-son-nom");
    await expect(page.getByLabel("Le nom sur le harona")).toHaveValue("Bebe");
    await expect(atelier(page).getByRole("link", { name: /^Personnaliser/ }).first()).toHaveAttribute("href", /\?perso=Bebe&idee=tresseb$/);
  });
});

test("offrir : un produit retiré de la vente disparaît, un harona vide aussi, et la page tient sans aucun objet", async ({ page }) => {
  const check = watchErrors(page);
  const retirer = async (slugs: string[], suite: () => Promise<void>) => {
    // SQL brut : `updatedAt` ne bouge pas, la base est rendue telle quelle.
    await db.$executeRaw`UPDATE "Product" SET status = 'DRAFT' WHERE slug = ANY(${slugs}) AND status = 'ACTIVE'`;
    try {
      await page.goto("/fr/gifts");
      await suite();
    } finally {
      await db.$executeRaw`UPDATE "Product" SET status = 'ACTIVE' WHERE slug = ANY(${slugs})`;
    }
  };
  const main = page.getByRole("main");
  await retirer(["coussin-personnalise-fialana"], async () => {
    await expect(page.getByRole("link", { name: /Pour Neny/ })).toContainText("un sac et une tasse");
    await expect(objets(page)).toHaveCount(2);
    await expect(atelier(page).getByText("40 000 Ar", { exact: true })).toBeVisible();
    await expect(main.getByText(/coussin/i)).toHaveCount(0);
  });
  const gabarits = await db.product.findMany({ where: { status: "ACTIVE", customTemplate: { not: "" } }, select: { slug: true } });
  await retirer(
    gabarits.map((p) => p.slug).filter((slug) => slug !== "tasse-en-gres-vato"),
    async () => {
      // Zoky n'a ni T-shirt ni gourde.
      await expect(main.getByRole("link", { name: /Pour / })).toHaveCount(3);
      await expect(objets(page)).toHaveCount(1);
      await expect(main.getByText("Personnalisez-les l'un après l'autre")).toHaveCount(0);
    },
  );
  await retirer(
    gabarits.map((p) => p.slug),
    async () => {
      await expect(main.getByRole("link", { name: /Pour / })).toHaveCount(0);
      await expect(atelier(page)).toHaveCount(0);
      await expect(main.getByRole("link", { name: "Voir tous les produits" })).toHaveAttribute("href", "/fr/products");
      await expect(main.getByRole("link", { name: "Voir les délais et les prix" })).toHaveAttribute("href", "/fr/help#livraison");
    },
  );
  check();
});

test("mercredi : le choix fait dans le back-office s'affiche en boutique, le futur reste caché", async ({ page }) => {
  const check = watchErrors(page);
  await mercredisRendus(async () => {
    await db.wednesdayPick.deleteMany({ where: { date: { gte: mercredi() } } });
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
    await page.getByRole("link", { name: "Ce mercredi" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Ce mercredi" })).toBeVisible();
    await expectAccessible(page, "admin, ce mercredi");

    const ajouter = async (date: Date, produit: string, phrase: string) => {
      await page.getByLabel("Date").fill(ecrireJour(date));
      await page.getByLabel("Produit", { exact: true }).selectOption({ label: produit });
      await page.getByLabel("Phrase", { exact: true }).fill(phrase);
      await page.getByRole("button", { name: "Ajouter ce mercredi" }).click();
    };
    // Un mardi : refusé au champ, la saisie reste.
    await ajouter(new Date(mercredi().getTime() - 864e5), "Tasse en grès Vato", "La tasse du matin.");
    await expect(page.getByLabel("Date")).toHaveAccessibleDescription("Cette date n'est pas un mercredi.");
    await expect(page.getByLabel("Phrase", { exact: true })).toHaveValue("La tasse du matin.");
    await ajouter(mercredi(), "Tasse en grès Vato", "La tasse du matin.");
    await expect(page.getByText("Mercredi ajouté.")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "La tasse du matin" })).toContainText("En cours");
    // Le formulaire propose le mercredi libre suivant.
    await expect(page.getByLabel("Date")).toHaveValue(ecrireJour(mercredi(1)));
    await ajouter(mercredi(), "Bougie Veillée", "");
    await expect(page.getByLabel("Date")).toHaveAccessibleDescription("Un objet est déjà choisi pour ce mercredi.");
    await ajouter(mercredi(1), "Bougie Veillée", "Une surprise à venir.");
    await expect(page.getByRole("listitem").filter({ hasText: "Une surprise à venir" })).toContainText("À venir");

    await page.goto("/fr/wednesday");
    const main = page.getByRole("main");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("La tasse du matin.");
    await expect(main.getByText("15 000 Ar", { exact: true })).toBeVisible();
    await expect(main.getByRole("link", { name: "Mettre un prénom dessus" })).toHaveAttribute("href", "/fr/products/tasse-en-gres-vato?perso=Dada&idee=foot");
    await expect(main.getByText(/surprise|Bougie/)).toHaveCount(0);
    // Sans traduction, la phrase reste en français.
    await page.goto("/mg/wednesday");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("La tasse du matin.");

    // Modifier puis supprimer.
    const jour = formatDate(jourAffichable(mercredi()), "fr");
    await page.goto("/fr/admin/wednesday");
    await page.getByRole("link", { name: `Modifier le ${jour}` }).click();
    // Le formulaire du choix remplace celui de création : l'attendre avant d'écrire.
    await expect(page.getByLabel("Phrase", { exact: true })).toHaveValue("La tasse du matin.");
    await page.getByLabel("Phrase", { exact: true }).fill("");
    await page.getByRole("button", { name: "Enregistrer" }).click();
    await expect(page.getByText("Mercredi modifié.")).toBeVisible();
    await page.goto("/fr/wednesday");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Ce mercredi, au marché.");
    await page.goto("/fr/admin/wednesday");
    await page.getByRole("link", { name: `Modifier le ${jour}` }).click();
    await page.getByRole("button", { name: "Supprimer ce mercredi" }).click();
    await page.getByRole("button", { name: "Supprimer", exact: true }).click();
    await expect(page.getByText("Mercredi supprimé.")).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Tasse en grès Vato" }).filter({ hasText: "En cours" })).toHaveCount(0);
  });
  check();
});

test("mercredi : les précédents mènent à leur fiche ; sans choix ou produit retiré, la dernière nouveauté", async ({ page }) => {
  const check = watchErrors(page);
  const main = page.getByRole("main");
  const avant = page.getByRole("region", { name: "Les mercredis d’avant" }).filter({ has: page.getByRole("list") }).last();
  const titre = page.getByRole("heading", { level: 1 });
  await mercredisRendus(async () => {
    const produit = async (slug: string) => (await db.product.findUniqueOrThrow({ where: { slug }, select: { id: true } })).id;
    await db.wednesdayPick.deleteMany();
    await db.wednesdayPick.createMany({
      data: [
        { date: mercredi(), productId: await produit("gourde-isotherme-foret"), title: "Elle tient debout." },
        { date: mercredi(-1), productId: await produit("tote-bag-en-coton-lamba") },
        { date: mercredi(-2), productId: await produit("cafe-en-grains-des-hautes-terres") },
      ],
    });
    await page.goto("/fr/wednesday");
    await expect(titre).toHaveText("Elle tient debout.");
    await expect(avant.getByRole("link")).toHaveText([/Tote bag en coton Lamba$/, /Café en grains des Hautes Terres$/i]);
    await expect(avant.getByRole("link").first()).toHaveAttribute("href", "/fr/products/tote-bag-en-coton-lamba?perso=Soa&idee=letchi");

    // Retirés de la vente : ni choix en cours, ni précédent.
    const slugs = ["gourde-isotherme-foret", "tote-bag-en-coton-lamba"];
    await db.$executeRaw`UPDATE "Product" SET status = 'DRAFT' WHERE slug = ANY(${slugs})`;
    try {
      await page.goto("/fr/wednesday");
      await expect(titre).toHaveText("Les nouveautés du marché.");
      await expect(avant.getByRole("link")).toHaveCount(1);
      const { slug } = await db.product.findFirstOrThrow({ where: { status: "ACTIVE", stock: { gt: 0 } }, orderBy: { createdAt: "desc" } });
      await expect(main.locator(`a[href^="/fr/products/${slug}"]`)).toBeVisible();
      await expect(main.getByRole("link", { name: "Voir toutes les nouveautés" })).toHaveAttribute("href", "/fr/products?sort=newest");
    } finally {
      await db.$executeRaw`UPDATE "Product" SET status = 'ACTIVE' WHERE slug = ANY(${slugs})`;
    }

    await db.wednesdayPick.deleteMany();
    await page.goto("/fr/wednesday");
    await expect(titre).toHaveText("Les nouveautés du marché.");
    await expect(page.getByRole("heading", { name: "Les mercredis d’avant" })).toHaveCount(0);
  });
  check();
});

test("mercredi : inscription depuis la page, sans se confondre avec le pied de page", async ({ page }) => {
  const check = watchErrors(page);
  // Adresse propre à ce test : l'inscription est limitée à 10 par heure et par adresse IP.
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.83" });
  const email = `mercredi-${Date.now()}@exemple.mg`;
  await page.goto("/fr/wednesday");
  const main = page.getByRole("main");
  await page.getByLabel("Votre e-mail", { exact: true }).fill(email);
  await main.getByRole("button", { name: "M'inscrire" }).click();
  await expect(main.getByRole("status")).toContainText("un e-mail de confirmation vient de partir");
  await expect(page.getByRole("contentinfo").getByLabel("Votre e-mail pour la lettre d'information")).toBeVisible();
  await expect.poll(async () => (await readOutbox()).some((m) => m.to === email)).toBe(true);
  await db.newsletterSubscriber.deleteMany({ where: { email } });
  check();
});
