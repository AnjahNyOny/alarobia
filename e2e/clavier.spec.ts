import { expect, test, type Locator, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { adressePropre, attendrePeint, boutonMettre, boutonRelire, champTexte, etabli, panneau, prix } from "./etabli";
import { ADMIN, CART_ADD_TIMEOUT, confirmedOrderId, expectFocusShown, login, orderEmail, orderState, tabTo } from "./helpers";

// Parcours au clavier seul : Tab, Maj+Tab, Entrée, Espace, flèches, Échap et la frappe de texte.
// Les sélecteurs ne servent qu'à vérifier où est le focus ; aucun click() ni fill() pour agir.
// `page.goto` place seulement le visiteur au début d'un parcours. Chaque élément traversé par `tabTo`
// doit montrer son focus (contour ou ombre calculés sur `:focus-visible`).
// Produit acheté : le sac à dos Transit (40 en stock), qu'aucun autre parcours ne vérifie.

const focused = (locator: Locator) => expect(locator).toBeFocused();

/** Le focus est-il à l'intérieur de `container` ? */
const focusInside = (container: Locator) => container.evaluate((el) => el.contains(document.activeElement));

/** Attend (au plus 1 s) que le focus soit entré dans `container` : Base UI le déplace à l'image suivante. */
const expectFocusInside = (container: Locator, message = "le focus entre dans la fenêtre") =>
  expect.poll(() => focusInside(container), { message, timeout: 2000 }).toBe(true);

/**
 * Retient le texte de la fenêtre au moment où elle entre dans la page. Après un ajout, le tiroir doit s'ouvrir sur le panier
 * à jour : s'il s'ouvrait d'abord sur l'état d'avant (panier vide), Base UI viserait pour le focus un lien aussitôt remplacé,
 * et le focus resterait derrière le tiroir.
 */
const recordDialogOpening = (page: Page) =>
  page.addInitScript(() => {
    new MutationObserver((mutations) => {
      for (const mutation of mutations)
        for (const node of mutation.addedNodes) {
          const dialog = node instanceof Element ? (node.matches('[role="dialog"]') ? node : node.querySelector('[role="dialog"]')) : null;
          if (dialog) document.documentElement.dataset.dialogOnOpen = dialog.textContent ?? "";
        }
    }).observe(document, { childList: true, subtree: true });
  });
const dialogOnOpen = (page: Page) => page.evaluate(() => document.documentElement.dataset.dialogOnOpen ?? null);

/**
 * Tabule `n` fois en vérifiant que le focus reste dans `container` (piège de focus d'un tiroir ou d'un menu).
 * Aux deux bouts, Base UI fait passer le focus par une sentinelle placée hors de la fenêtre, qui le renvoie
 * à l'autre bout à l'image suivante : on attend donc qu'il soit revenu. La limite est large (2 s) parce que, machine chargée, c'est la lecture du focus
 * par Playwright qui tarde, pas le focus : un focus réellement sorti le reste et fait échouer le test quand même.
 */
async function expectTrapped(page: Page, container: Locator, n = 25) {
  for (let i = 0; i < n; i++) {
    await page.keyboard.press(i % 3 === 2 ? "Shift+Tab" : "Tab");
    await expect.poll(() => focusInside(container), { message: `tabulation ${i + 1} : le focus est sorti`, timeout: 2000 }).toBe(true);
  }
}

/** Écrit un texte dans L'établi, puis le relit, sans la souris. Laisse le focus sur le bouton d'achat, rendu. */
async function creerAuClavier(page: Page, texte: string) {
  await attendrePeint(page);
  await tabTo(page, etabli(page).getByRole("tab", { name: "Idées" }), { step: "onglets de L'établi" });
  await page.keyboard.press("ArrowRight");
  await focused(etabli(page).getByRole("tab", { name: "Texte" }));
  await expectFocusShown(page, "onglet Texte");
  await tabTo(page, panneau(page).getByRole("button", { name: "Ajouter un texte" }), { step: "ajouter un texte" });
  await page.keyboard.press("Enter");
  // Le nouveau texte attend qu'on l'écrive.
  await focused(champTexte(page));
  await page.keyboard.type(texte);
  await tabTo(page, boutonRelire(page), { step: "relire", max: 80 });
  await page.keyboard.press("Enter");
  // Le bouton a disparu : le focus va au panneau relu, au lieu de retomber sur la page.
  await focused(panneau(page));
  const mettre = boutonMettre(page);
  await tabTo(page, mettre, { step: "mettre au panier" });
  return mettre;
}

test.describe("lien d'évitement", () => {
  test("boutique : premier arrêt, visible, mène au contenu principal", async ({ page }) => {
    await page.goto("/fr/products");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await focused(skip);
    await expect(skip).toBeInViewport();
    expect((await skip.boundingBox())?.width ?? 0).toBeGreaterThan(20);
    await expectFocusShown(page, "lien d'évitement");
    await page.keyboard.press("Enter");
    expect(await focusInside(page.getByRole("main"))).toBe(true);
    // La tabulation suivante reste dans le contenu, au lieu de repasser par l'en-tête.
    await page.keyboard.press("Tab");
    expect(await focusInside(page.getByRole("main"))).toBe(true);
  });

  test("back-office : premier arrêt, visible, mène au contenu principal", async ({ page }) => {
    await page.goto("/fr/login?next=%2Fadmin");
    await tabTo(page, page.getByLabel("Adresse e-mail"), { step: "connexion" });
    await page.keyboard.type(ADMIN.email);
    await page.keyboard.press("Tab");
    await page.keyboard.type(ADMIN.password);
    await page.keyboard.press("Enter");
    await page.waitForURL("**/fr/admin");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Aller au contenu" });
    await focused(skip);
    await expect(skip).toBeInViewport();
    await expectFocusShown(page, "lien d'évitement du back-office");
    await page.keyboard.press("Enter");
    expect(await focusInside(page.getByRole("main"))).toBe(true);
  });
});

test("achat complet au clavier : recherche, fiche, panier, commande, confirmation", async ({ page }) => {
  await adressePropre(page);
  await page.goto("/fr");
  await tabTo(page, page.getByRole("button", { name: "Rechercher", exact: true }), { step: "accueil" });
  await page.keyboard.press("Enter");
  await focused(page.getByRole("searchbox", { name: "Rechercher un objet" }));
  await page.keyboard.type("transit");
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/fr\/products\?q=transit/);

  await tabTo(page, page.getByRole("main").getByRole("link", { name: /Sac à dos Transit/ }).first(), { step: "résultats" });
  await page.keyboard.press("Enter");
  await page.waitForURL("**/products/sac-a-dos-transit");

  await creerAuClavier(page, "Rindra");
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  await expectFocusInside(drawer, "le focus entre dans le tiroir");
  await tabTo(page, drawer.getByRole("link", { name: "Voir le harona" }), { step: "tiroir" });
  await page.keyboard.press("Enter");
  await page.waitForURL("**/fr/cart");

  await tabTo(page, page.getByRole("link", { name: "Commander", exact: true }), { step: "panier" });
  await page.keyboard.press("Enter");
  await page.waitForURL("**/fr/checkout");

  const type = async (field: Locator, text: string) => {
    await tabTo(page, field, { step: `commande, ${field}` });
    await page.keyboard.type(text);
  };
  await type(page.getByLabel("Prénom et nom", { exact: true }), "Rindra Clavier");
  // Un numéro français : refusé par le serveur, le focus doit aller sur le champ fautif.
  await type(page.getByLabel("Téléphone", { exact: true }), "06 11 22 33 44");
  // La case cadeau se coche à la barre d'espace ; ses champs suivent dans l'ordre de tabulation, puis repartent avec elle.
  const gift = page.getByRole("checkbox", { name: /C'est un cadeau/ });
  await tabTo(page, gift, { step: "commande, cadeau" });
  await page.keyboard.press("Space");
  await expect(gift).toBeChecked();
  await page.keyboard.press("Tab");
  await focused(page.getByLabel("Votre prénom"));
  await tabTo(page, gift, { step: "retour à la case cadeau", back: true });
  await page.keyboard.press("Space");
  await expect(page.getByLabel("Votre prénom")).toBeHidden();
  await type(orderEmail(page), "rindra.clavier@example.com");

  // Zones et moyens de paiement : un groupe de boutons radio, on entre par Tab et on choisit aux flèches.
  // Les zones sont prises telles qu'elles sont : dans la suite complète, admin.spec.ts a supprimé toutes celles
  // du seed sauf « Antananarivo ville ». Les flèches sont alors vérifiées sur les seuls moyens de paiement.
  const zones = page.getByRole("group", { name: "Zone de livraison" }).getByRole("radio");
  await tabTo(page, zones.first(), { step: "zone de livraison" });
  if ((await zones.count()) > 1) {
    await page.keyboard.press("ArrowDown");
    await expect(zones.nth(1)).toBeChecked();
    await focused(zones.nth(1));
    await expectFocusShown(page, "zone choisie aux flèches");
    await page.keyboard.press("ArrowUp");
    await expect(zones.first()).toBeChecked();
  }

  await type(page.getByLabel("Quartier ou ville"), "Ampefiloha");
  await type(page.getByLabel(/^Un repère pour le livreur/), "Lot III A 7");

  const cod = page.getByRole("radio", { name: "En espèces, à la livraison" });
  await page.keyboard.press("Tab");
  await expectFocusShown(page, "moyen de paiement");
  for (let i = 0; i < 5 && !(await cod.isChecked()); i++) await page.keyboard.press("ArrowDown");
  await expect(cod).toBeChecked();
  await focused(cod);

  await tabTo(page, page.getByRole("button", { name: "Commander, payer à la livraison" }), { step: "envoi" });
  await page.keyboard.press("Enter");
  const phone = page.getByLabel("Téléphone", { exact: true });
  await expect(page.getByText("Indiquez un numéro malgache, par exemple 034 12 345 67.")).toBeVisible();
  // Après le refus, le focus est sur le champ fautif : on corrige sans chercher.
  await focused(phone);
  await expect(phone).toHaveAttribute("aria-invalid", "true");
  await page.keyboard.press("ControlOrMeta+A");
  await page.keyboard.type("034 11 222 33");

  await tabTo(page, page.getByRole("button", { name: "Commander, payer à la livraison" }), { step: "nouvel envoi" });
  await page.keyboard.press("Enter");
  await confirmedOrderId(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Misaotra, Rindra !");
  await tabTo(page, page.getByRole("main").getByRole("link").first(), { step: "confirmation" });
});

test.describe("tiroir et menus", () => {
  test("tiroir du panier : le focus y entre, y reste, Échap ferme et rend le focus au bouton", async ({ page }) => {
    await adressePropre(page);
    await recordDialogOpening(page);
    await page.goto("/fr/products/sac-a-dos-transit");
    const cart = page.getByRole("button", { name: /^Panier/ });
    await tabTo(page, cart, { step: "bouton du panier" });
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expectFocusInside(drawer, "le focus entre dans le tiroir");
    await expectTrapped(page, drawer);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await focused(cart);

    // Ouvert par « Mettre dans mon harona » : le focus revient sur ce bouton.
    const add = await creerAuClavier(page, "Rindra");
    await page.keyboard.press("Enter");
    await expect(drawer.getByRole("heading", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
    expect(await dialogOnOpen(page), "le tiroir s'ouvre sur le panier à jour, pas sur le panier vide").toContain("Sac à dos Transit");
    await expectFocusInside(drawer, "le focus entre dans le tiroir");
    await expectTrapped(page, drawer);
    await page.keyboard.press("Escape");
    await expect(drawer).toHaveCount(0);
    await focused(add);
  });

  test("recherche de l'en-tête : le focus entre dans le champ, Échap ferme et rend le focus au bouton", async ({ page }) => {
    await page.goto("/fr/products");
    const opener = page.getByRole("button", { name: "Rechercher", exact: true });
    const box = page.getByRole("banner").getByRole("searchbox", { name: "Rechercher un objet" });
    await tabTo(page, opener, { step: "bouton de la recherche" });
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("Enter");
    await expect(opener).toHaveAttribute("aria-expanded", "true");
    await focused(box);
    await expectFocusShown(page, "champ de recherche");
    await page.keyboard.press("Escape");
    await expect(box).toHaveCount(0);
    await expect(opener).toHaveAttribute("aria-expanded", "false");
    await focused(opener);
  });

  test.describe("écran étroit", () => {
    test.use({ viewport: { width: 800, height: 900 } });

    test("menu de la boutique : le focus y entre, y reste, Échap ferme et rend le focus au bouton", async ({ page }) => {
      await page.goto("/fr");
      const opener = page.getByRole("button", { name: "Ouvrir le menu" });
      await tabTo(page, opener, { step: "bouton du menu" });
      await page.keyboard.press("Enter");
      const menu = page.getByRole("dialog");
      await expect(menu).toBeVisible();
      await expectFocusInside(menu);
      await expectTrapped(page, menu);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await focused(opener);
    });

    test("menu du back-office : le focus y entre, y reste, Échap ferme et rend le focus au bouton", async ({ page }) => {
      await page.goto("/fr/login?next=%2Fadmin");
      await tabTo(page, page.getByLabel("Adresse e-mail"));
      await page.keyboard.type(ADMIN.email);
      await page.keyboard.press("Tab");
      await page.keyboard.type(ADMIN.password);
      await page.keyboard.press("Enter");
      await page.waitForURL("**/fr/admin");
      // Après un changement de page, Tab repart parfois du contenu : on recharge pour partir du haut, comme sur la boutique.
      await page.reload();
      const opener = page.getByRole("button", { name: "Ouvrir le menu" });
      await tabTo(page, opener, { step: "bouton du menu" });
      await page.keyboard.press("Enter");
      const menu = page.getByRole("dialog");
      await expect(menu).toBeVisible();
      await expectFocusInside(menu);
      await expectTrapped(page, menu);
      await page.keyboard.press("Escape");
      await expect(menu).toHaveCount(0);
      await focused(opener);
    });
  });
});

test("L'établi au clavier : onglets, calque déplacé aux flèches, police, curseur, taille manquante, ajout", async ({ page }) => {
  await adressePropre(page);
  await recordDialogOpening(page);
  await page.goto("/fr/products/t-shirt-essentiel-blanc?perso=Fara");
  await attendrePeint(page);
  const onglet = (name: string) => etabli(page).getByRole("tab", { name, exact: true });
  await tabTo(page, onglet("Idées"), { step: "onglets" });
  // Un seul onglet dans l'ordre de tabulation ; les flèches, Début et Fin passent aux autres.
  await page.keyboard.press("End");
  await focused(onglet("Taille"));
  await page.keyboard.press("ArrowRight");
  await focused(onglet("Idées"));
  await page.keyboard.press("ArrowRight");
  await focused(onglet("Texte"));
  await expect(onglet("Texte")).toHaveAttribute("aria-selected", "true");
  await expectFocusShown(page, "onglet Texte");

  // Le texte posé sur l'objet se prend au clavier : flèches pour le déplacer, plus et moins pour sa taille.
  const cadre = etabli(page).getByRole("group", { name: "Fara : flèches pour le déplacer, plus et moins pour sa taille" });
  const calque = etabli(page).locator('[data-calque="texte"]');
  const taille = panneau(page).getByRole("slider", { name: "Taille" });
  await tabTo(page, cadre, { step: "cadre du texte", back: true });
  const [avant, depart] = [(await calque.boundingBox())!, Number(await taille.inputValue())];
  for (let i = 0; i < 5; i++) await page.keyboard.press("ArrowUp");
  await expect.poll(async () => (await calque.boundingBox())!.y).toBeLessThan(avant.y - 5);
  await page.keyboard.press("-");
  await expect(taille).toHaveValue(String(depart - 2));

  await tabTo(page, champTexte(page), { step: "texte" });
  // Arrivé par Tab, tout le texte est sélectionné. La flèche passe à la fin partout ; sur Mac, « Fin » fait défiler la page.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.type(" B");
  await expect(champTexte(page)).toHaveValue("Fara B");
  const police = panneau(page).getByRole("button", { name: "Groovy, Fara B", exact: true });
  await tabTo(page, police, { step: "police" });
  await page.keyboard.press("Space");
  await expect(police).toHaveAttribute("aria-pressed", "true");
  await tabTo(page, taille, { step: "curseur de taille" });
  await page.keyboard.press("ArrowRight");
  await expect(taille).toHaveValue(String(depart - 1));

  // Sans taille, le bouton principal mène à l'onglet et dit ce qui manque.
  const suite = etabli(page).getByRole("button", { name: "Choisir la taille" });
  await tabTo(page, suite, { step: "suite" });
  await page.keyboard.press("Enter");
  await expect(panneau(page).getByRole("alert")).toContainText("Il manque la taille");
  const m = panneau(page).getByRole("button", { name: "M", exact: true });
  await tabTo(page, m, { step: "taille M", back: true });
  await page.keyboard.press("Enter");
  await expect(m).toHaveAttribute("aria-pressed", "true");
  await expect(prix(page)).toHaveText("30 000 Ar");

  await tabTo(page, boutonRelire(page), { step: "relire" });
  await page.keyboard.press("Enter");
  await focused(panneau(page));
  const add = boutonMettre(page);
  await tabTo(page, add, { step: "ajout" });
  await page.keyboard.press("Enter");
  const drawer = page.getByRole("dialog");
  await expect(drawer.getByText("Personnalisé : devant imprimé, « Fara B »")).toBeVisible({ timeout: CART_ADD_TIMEOUT });
  // Même enchaînement que sur une fiche ordinaire : le tiroir s'ouvre sur l'objet ajouté, le focus y entre, Échap le rend au bouton.
  expect(await dialogOnOpen(page), "le tiroir s'ouvre sur le panier à jour, pas sur le panier vide").toMatch(/«\sFara B\s»/);
  await expectFocusInside(drawer, "le focus entre dans le tiroir");
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await focused(add);
});

test("back-office au clavier : barre latérale, onglets de langue, enregistrement, paiement reçu", async ({ page }) => {
  await page.goto("/fr/login?next=%2Fadmin");
  await tabTo(page, page.getByLabel("Adresse e-mail"), { step: "connexion" });
  await page.keyboard.type(ADMIN.email);
  await page.keyboard.press("Tab");
  await page.keyboard.type(ADMIN.password);
  await page.keyboard.press("Enter");
  await page.waitForURL("**/fr/admin");

  const sidebar = page.getByRole("navigation", { name: "Administration" });
  await tabTo(page, sidebar.getByRole("link", { name: "Produits" }), { step: "barre latérale" });
  await page.keyboard.press("Enter");
  await page.waitForURL("**/fr/admin/products");
  await expect(page.getByRole("heading", { level: 1, name: "Produits" })).toBeVisible();

  // Recherche dans la liste, puis ouverture du produit.
  await tabTo(page, page.getByRole("main").getByRole("searchbox").first(), { step: "recherche produit" });
  await page.keyboard.type("Tabouret haut Oslo");
  await page.keyboard.press("Enter");
  await page.waitForURL(/q=Tabouret/);
  const link = page.getByRole("main").getByRole("link", { name: "Tabouret haut Oslo", exact: true });
  await tabTo(page, link, { step: "liste des produits" });
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Tabouret haut Oslo" })).toBeVisible();

  // Onglets de langue : Tab entre sur l'onglet ouvert, les flèches passent aux autres.
  const french = page.getByRole("tab", { name: /Français/ });
  await tabTo(page, french, { step: "onglets de langue" });
  await page.keyboard.press("ArrowRight");
  const english = page.getByRole("tab", { name: /English/ });
  await focused(english);
  await expect(english).toHaveAttribute("aria-selected", "true");
  await expectFocusShown(page, "onglet anglais");
  await page.keyboard.press("End");
  await focused(page.getByRole("tab", { name: /Malagasy/ }));
  await page.keyboard.press("Home");
  await focused(french);

  // « Enregistrer » est aussi en tête de page : celui du bas demande de traverser tout le formulaire.
  await tabTo(page, page.getByRole("button", { name: "Enregistrer" }).last(), { step: "enregistrer", max: 80 });
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/fr\/admin\/products(\?|$)/);
  // La confirmation est annoncée : les toasts sont dans une région live.
  const toast = page.getByText("Produit enregistré.");
  await expect(toast).toBeVisible();
  expect(await toast.evaluate((el) => !!el.closest('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]'))).toBe(true);

  // Paiement reçu sur une commande Mobile Money en attente. On vise une ligne dont le paiement est à confirmer :
  // la première commande en attente peut être celle, payable à la livraison, d'un parcours d'achat lancé avant.
  await page.goto("/fr/admin/orders?status=PENDING");
  const order = page.getByRole("main").getByRole("row").filter({ hasText: /Pas encore payée|Paiement à vérifier/ }).first().getByRole("link");
  await tabTo(page, order, { step: "liste des commandes", max: 80 });
  await page.keyboard.press("Enter");
  await page.waitForURL(/\/fr\/admin\/orders\/c/);
  // Le bouton agit sans fenêtre et disparaît : le focus va au titre du panneau, qui dit le nouvel état.
  await tabTo(page, page.getByRole("button", { name: "C'est arrivé" }), { step: "paiement reçu", max: 80 });
  await page.keyboard.press("Enter");
  await expect(orderState(page)).toHaveText(/^À (fabriquer|emballer)$/);
  await focused(orderState(page));
  await expectFocusShown(page, "état de la commande");
});

test("« Aujourd'hui » au clavier : un paiement confirmé après une fenêtre, les ventes jour par jour", async ({ page }) => {
  // Une commande à vérifier plus ancienne que les autres : elle est en tête de la rangée.
  const db = createDb(E2E_DATABASE_URL);
  const { id } = await db.order.create({
    data: { number: "AL-900001", status: "PENDING", paymentMethod: "MVOLA", paymentReference: "CLAVIER01", createdAt: new Date(Date.now() - 20 * 86_400_000), shippingZone: "Antananarivo ville", subtotalCents: 1_800_000, shippingCents: 300_000, totalCents: 2_100_000, email: "", fullName: "Zo Clavier", phone: "034 21 654 98", line1: "", city: "", district: "Isoraka", items: { create: [{ name: "Café", imageUrl: "/products/cafe.jpg", priceCents: 1_800_000, quantity: 1 }] } },
  });
  try {
    await login(page, ADMIN.email, ADMIN.password);
    await page.waitForURL("**/admin");
    await page.goto("/fr/admin");
    await tabTo(page, page.getByRole("button", { name: /^C'est arrivé, paiement de Zo/ }), { step: "paiement à vérifier", max: 80 });
    await page.keyboard.press("Enter");
    const dialog = page.getByRole("dialog", { name: /^L'argent de Zo.* est arrivé \?$/ });
    await expect(dialog).toContainText("CLAVIER01");
    await expectFocusInside(dialog);
    await tabTo(page, dialog.getByRole("button", { name: "C'est arrivé" }), { step: "confirmation" });
    await page.keyboard.press("Enter");
    const done = page.getByText("Paiement confirmé : la commande est à préparer.");
    await expect(done).toBeVisible();
    expect(await done.evaluate((el) => !!el.closest('[aria-live="polite"], [aria-live="assertive"], [role="status"], [role="alert"]'))).toBe(true);
    await expect(page.getByRole("button", { name: /paiement de Zo/ })).toHaveCount(0);
    // Le bouton a disparu : le focus va au titre, qui dit ce qu'il reste à faire.
    await focused(page.getByRole("heading", { level: 1 }));

    // Le graphique se lit aux flèches, un jour à la fois.
    const jours = page.getByRole("slider", { name: "Ventes par jour" });
    await tabTo(page, jours, { step: "ventes", max: 80 });
    const dernier = await jours.getAttribute("aria-valuetext");
    expect(dernier).toMatch(/Ar, \d+ commandes?$/);
    await page.keyboard.press("ArrowLeft");
    await expect(jours).not.toHaveAttribute("aria-valuetext", dernier!);
    await page.keyboard.press("End");
    await expect(jours).toHaveAttribute("aria-valuetext", dernier!);
  } finally {
    await db.order.delete({ where: { id } });
    await db.$disconnect();
  }
});

test("connexion refusée : le message est annoncé et le focus n'est pas perdu", async ({ page }) => {
  await page.goto("/fr/login");
  await tabTo(page, page.getByLabel("Adresse e-mail"), { step: "connexion" });
  await page.keyboard.type("client@alarobia.example");
  await page.keyboard.press("Tab");
  await page.keyboard.type("mauvais");
  await page.keyboard.press("Enter");
  const alert = page.getByRole("alert").filter({ hasText: "E-mail ou mot de passe incorrect." });
  await expect(alert).toBeVisible();
  // Pas d'erreur de champ : le focus va sur le message lui-même, qui est lu.
  await focused(alert);
});

test.describe("moins d'animations", () => {
  test.use({ reducedMotion: "reduce" });

  test("le tiroir s'ouvre sans transition", async ({ page }) => {
    await page.goto("/fr/products/tasse-en-gres-vato");
    await tabTo(page, page.getByRole("button", { name: /^Panier/ }));
    await page.keyboard.press("Enter");
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    const longest = await drawer.evaluate((el) => Math.max(...getComputedStyle(el).transitionDuration.split(",").map((d) => parseFloat(d) * (d.trim().endsWith("ms") ? 1 : 1000))));
    expect(longest, "durée de transition du tiroir (ms)").toBeLessThanOrEqual(10);
  });
});
