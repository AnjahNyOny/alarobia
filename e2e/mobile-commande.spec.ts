import { expect, test, type Locator, type Page } from "@playwright/test";
import { createDb } from "../src/lib/db";
import { E2E_DATABASE_URL } from "./database";
import { CART_ADD_TIMEOUT, confirmedOrderId, expectAccessible, fillOrder, watchErrors } from "./helpers";

/*
 * Panier, commande, confirmation, suivi et recherche d'une commande sur téléphone : la barre du bas, 320 px dans les trois
 * langues, axe et cibles tactiles. Le reste est dans commande.spec.ts.
 */

const db = createDb(E2E_DATABASE_URL);
test.afterAll(() => db.$disconnect());

async function coffeeInCart(page: Page) {
  await page.goto("/fr/products/cafe-en-grains-des-hautes-terres");
  await page.getByRole("button", { name: /^Mettre dans mon harona/ }).click();
  await expect(page.getByRole("dialog", { name: "Votre harona" })).toBeVisible({ timeout: CART_ADD_TIMEOUT });
}

/** Le bouton de la barre et sa barre, entière dans l'écran et collée à son bord. */
async function expectBar(page: Page, action: Locator, amount: string, note: string) {
  const bar = action.locator("xpath=..");
  await expect(action).toBeInViewport({ ratio: 1 });
  await expect(bar.getByText(amount, { exact: true })).toBeInViewport({ ratio: 1 });
  await expect(bar).toContainText(note);
  expect((await action.boundingBox())!.height, "cible tactile").toBeGreaterThanOrEqual(44);
}

test("barre du téléphone : total et bouton toujours visibles, du panier à la commande passée", async ({ page }) => {
  const check = watchErrors(page);
  await coffeeInCart(page);
  await page.goto("/fr/cart");
  const toCheckout = page.getByRole("main").getByRole("link", { name: "Commander", exact: true });
  await expectBar(page, toCheckout, "18 000 Ar", "sans la livraison");
  await page.getByRole("button", { name: "Augmenter la quantité" }).click();
  await expectBar(page, toCheckout, "36 000 Ar", "sans la livraison");
  await toCheckout.click();
  await page.waitForURL("**/fr/checkout");

  const submit = page.getByRole("button", { name: "Commander", exact: true });
  await expectBar(page, submit, "39 000 Ar", "par MVola");
  await page.getByRole("radio", { name: "En espèces, à la livraison" }).check();
  await expectBar(page, submit, "39 000 Ar", "en espèces, au livreur");
  // Au clavier du téléphone comme au doigt, un champ rempli n'est pas caché sous la barre.
  await fillOrder(page, { name: "Tiana Rabe", phone: "034 22 111 00", district: "Mahajanga" });
  const field = page.getByLabel(/^Un repère pour le livreur/);
  await field.focus();
  const [box, bar] = [(await field.boundingBox())!, (await submit.locator("xpath=../..").boundingBox())!];
  expect(box.y + box.height, "champ au-dessus de la barre").toBeLessThanOrEqual(bar.y);
  await submit.click();
  await confirmedOrderId(page);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Misaotra, Tiana !");
  check();
});

/**
 * Ce qui dépasse de l'écran. Les sections cachent leur débordement : `scrollWidth` de la page ne le verrait pas, on mesure
 * aussi chaque texte et chaque champ visible. Une rangée qui défile au doigt n'est pas un défaut.
 */
const overflowing = (page: Page) =>
  page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const found = document.documentElement.scrollWidth > width + 1 ? [`page : ${document.documentElement.scrollWidth} px`] : [];
    const slides = (el: Element | null): boolean => !!el && el !== document.body && (/auto|scroll/.test(getComputedStyle(el).overflowX) || slides(el.parentElement));
    for (const el of document.querySelectorAll("main *")) {
      if (!el.checkVisibility() || el.closest(".sr-only, [aria-hidden=true]") || slides(el)) continue;
      const boxes = el.matches("input, button, a") ? [el.getBoundingClientRect()] : [];
      for (const node of el.childNodes)
        if (node.nodeType === Node.TEXT_NODE && node.textContent!.trim()) {
          const range = document.createRange();
          range.selectNodeContents(node);
          boxes.push(range.getBoundingClientRect());
        }
      const left = Math.min(...boxes.map((b) => b.left));
      const right = Math.max(...boxes.map((b) => b.right));
      if (left < -1 || right > width + 1) found.push(`${el.tagName.toLowerCase()} « ${el.textContent!.trim().slice(0, 40)} » : ${Math.round(left)} à ${Math.round(right)} px`);
    }
    return found;
  });

test.describe("les cinq pages, avec un cadeau et un nom long", () => {
  let id = "";

  test.beforeAll(async () => {
    const mug = await db.product.findUniqueOrThrow({ where: { slug: "tasse-en-gres-vato" } });
    const order = await db.order.create({
      data: {
        number: `AL-${100_000 + Math.floor(Math.random() * 900_000)}`,
        status: "PENDING",
        paymentMethod: "ORANGE_MONEY",
        shippingZone: "Antananarivo ville",
        estimatedDelivery: new Date(2099, 11, 30, 12),
        subtotalCents: 123_400_000,
        shippingCents: 300_000,
        totalCents: 123_700_000,
        email: "",
        gift: true,
        senderName: "Andriamihajamanana",
        senderPhone: "033 45 678 90",
        fullName: "Razafindrakotoarimanana Voahirana",
        phone: "034 21 654 98",
        line1: "",
        city: "",
        district: "Ambohimanarina",
        items: { create: [{ productId: mug.id, name: mug.name, imageUrl: "/products/mug.jpg", priceCents: 61_700_000, quantity: 2 }] },
      },
    });
    id = order.id;
  });
  test.afterAll(() => db.order.delete({ where: { id } }));

  /** Chaque page dans l'état où elle montre le plus de choses. */
  const pages = (): [string, ((page: Page) => Promise<void>)?][] => [
    ["/cart", (page) => page.locator("main details summary").click()],
    ["/checkout", (page) => page.locator('input[name="gift"]').check()],
    [`/order/${id}/thanks`, (page) => page.locator("main details summary").click()],
    [`/order/${id}`, (page) => page.locator("main details summary").click()],
    ["/order"],
  ];

  test("rien ne déborde à 320 px, dans les trois langues", async ({ page }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 320, height: 640 });
    await coffeeInCart(page);
    for (const locale of ["fr", "en", "mg"])
      for (const [path, open] of pages()) {
        await page.goto(`/${locale}${path}`);
        await open?.(page);
        expect.soft(await overflowing(page), `/${locale}${path}`).toEqual([]);
      }
  });

  test("axe et cibles tactiles", async ({ page }) => {
    test.setTimeout(90_000);
    await coffeeInCart(page);
    for (const [path, open] of pages()) {
      await page.goto(`/fr${path}`);
      await open?.(page);
      await expectAccessible(page, path);
      await expectAccessible(page, `${path}, cibles tactiles`, { rules: ["target-size"] });
    }
  });
});
