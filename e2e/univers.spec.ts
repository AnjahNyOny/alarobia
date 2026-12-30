import { expect, test } from "@playwright/test";
import { adressePropre, attendrePeint, choisirTaille, etabli, mettreAuPanier, ouvrirEtabli, panneau, prix, relire } from "./etabli";

// Designs « univers » dans L'établi : image fabriquée à l'avance, prénom et mots écrits par-dessus.

test("un design suit le prénom, se met au panier avec ses mots exacts et se rouvre", async ({ page }) => {
  // Les grandes images ne servent qu'au fichier du vendeur : elles ne doivent pas peser sur la composition.
  const grandes: string[] = [];
  page.on("request", (r) => r.url().includes("-grand.webp") && grandes.push(r.url()));

  await adressePropre(page);
  await ouvrirEtabli(page, "/fr/products/t-shirt-essentiel-blanc?perso=Rivo");
  await panneau(page).getByRole("button", { name: "Lucha libre", exact: true }).click();
  await expect(panneau(page).getByLabel(/^Prénom/)).toHaveValue("EL RIVO");
  await expect(prix(page)).toHaveText(/30\s000/);

  await panneau(page).getByLabel("C’est pour qui ?").fill("Miora");
  await expect(panneau(page).getByLabel(/^Prénom/)).toHaveValue("EL MIORA");
  await panneau(page).getByLabel(/^Adversaire/).fill("le lundi");
  await expect(panneau(page).getByLabel(/^Adversaire/)).toHaveValue("LE LUNDI");
  expect(grandes).toEqual([]);

  await choisirTaille(page, "M");
  await relire(page);
  await expect(panneau(page)).toContainText("EL MIORA");
  const tiroir = await mettreAuPanier(page);
  await expect(tiroir).toContainText("Lucha libre");
  await expect(tiroir).toContainText("EL MIORA, LE LUNDI");
  expect(grandes.length).toBeGreaterThan(0);

  await page.goto("/fr/cart");
  await page.getByRole("main").getByRole("link", { name: "Modifier T-shirt Essentiel blanc" }).click();
  await expect(page).toHaveURL(/\/products\/t-shirt-essentiel-blanc/);
  await attendrePeint(page);
  await etabli(page).getByRole("tab", { name: "Idées", exact: true }).click();
  await expect(panneau(page).getByRole("button", { name: "Lucha libre", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(panneau(page).getByLabel(/^Adversaire/)).toHaveValue("LE LUNDI");
});

test("un prénom sans écriture japonaise sûre laisse sa place vide et le dit", async ({ page }) => {
  await ouvrirEtabli(page, "/fr/products/mug-magique-alarobia?perso=Miora");
  const tous = panneau(page).getByRole("button", { name: /^Voir les \d+ univers$/ });
  if (await tous.isVisible()) await tous.click();
  await panneau(page).getByRole("button", { name: "Regards de manga", exact: true }).click();
  await expect(panneau(page)).toContainText("ミオラ");
  await panneau(page).getByLabel("C’est pour qui ?").fill("Brigitte");
  await expect(panneau(page)).toContainText("On ne sait pas écrire ce prénom en japonais");
});
