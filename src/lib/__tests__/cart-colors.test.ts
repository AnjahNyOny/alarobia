import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { createTestDatabase } from "@/test/database";
import { addToCart } from "@/actions/cart";
import { placeOrder } from "@/actions/checkout";
import { addCustomized } from "@/actions/customizer";
import { translateMail } from "../mail/translate";

/*
 * Couleur en stock, de l'ajout au panier à la commande, contre une vraie base (schéma temporaire) : case refusée quand
 * sa couleur n'est pas celle du dessin, messages selon ce qui manque, couleur traduite et enregistrée.
 */
const test = vi.hoisted(() => ({ db: null as Db | null, locale: "fr", cookies: new Map<string, string>() }));

vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T>(fn: T) => fn }));
vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("../auth", () => ({ getUser: async () => null }));
vi.mock("../storage", () => ({ uploadExists: async () => true }));
vi.mock("../mail/notify", () => ({ notifyOrderPlaced: async () => {} }));
vi.mock("@/i18n/server", () => ({ redirectTo: async (path: string) => ({ message: path }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), after: () => {} }));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ "x-forwarded-for": "203.0.113.9" }),
  cookies: async () => ({
    get: (name: string) => (test.cookies.has(name) ? { value: test.cookies.get(name) } : undefined),
    set: (name: string, value: string) => void test.cookies.set(name, value),
    delete: (name: string) => void test.cookies.delete(name),
  }),
}));
vi.mock("next-intl/server", () => ({
  getLocale: async () => test.locale,
  getTranslations: async (ns: string) => (key: string, values?: Record<string, string>) => translateMail(test.locale as "fr")(`${ns}.${key}`, values),
}));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let productId: string;
let cell: (label: string, color: string) => string;
const file = (n: number) => `perso-00000000-0000-4000-8000-00000000000${n}.png`;

beforeAll(async () => {
  database = createTestDatabase("couleurs");
  db = test.db = database.db;
  await db.storeSettings.create({ data: { id: 1 } });
  await db.shippingZone.create({ data: { id: "zone", name: "Tana", priceCents: 0, minDays: 1, maxDays: 2 } });
  const product = await db.product.create({
    data: {
      name: "T-shirt",
      slug: "t-shirt",
      sku: "TS",
      description: "",
      status: "ACTIVE",
      priceCents: 100_000,
      stock: 5,
      customTemplate: "tshirt",
      customTextMax: 20,
      category: { create: { name: "Textile", slug: "textile" } },
      variants: { create: [{ label: "S", color: "jaune", stock: 2 }, { label: "S", color: "noir", stock: 3 }, { label: "M", color: "jaune", stock: 0 }] },
    },
    include: { variants: true },
  });
  productId = product.id;
  cell = (label, color) => product.variants.find((v) => v.label === label && v.color === color)!.id;
}, 60_000);
afterAll(() => database.drop());
beforeEach(() => {
  test.cookies.clear();
  test.locale = "fr";
});

const personalise = (variantId: string, color: string) =>
  addCustomized({
    productId,
    variantId,
    quantity: 1,
    design: { side: "front", color, front: { texts: [{ id: "t", text: "Anjah" }], images: [] }, back: { texts: [], images: [] } },
    preview: file(1),
    print: file(2),
  });

describe("couleur en stock", () => {
  it("ajout sans case : dit qu'il manque la couleur et la taille", async () => {
    expect(await addToCart(productId, 1)).toEqual({ error: "Choisissez une couleur et une taille." });
  });

  it("nomme la taille et la couleur ajoutées, dans la langue du visiteur", async () => {
    expect((await addToCart(productId, 1, cell("S", "jaune"))).message).toContain("T-shirt (S, Jaune)");
    test.locale = "en";
    expect((await addToCart(productId, 1, cell("S", "jaune"))).message).toContain("T-shirt (S, Yellow)");
  });

  it("refuse une case dont la couleur n'est pas celle du dessin", async () => {
    expect(await personalise(cell("S", "jaune"), "noir")).toEqual({ error: translateMail("fr")("customizer.errors.colorMismatch") });
    expect(await db.customization.count()).toBe(0);
    expect((await personalise(cell("S", "jaune"), "jaune")).ok).toBe(true);
  });

  it("la ligne personnalisée tombe si sa case a changé de couleur", async () => {
    const { getCart } = await import("../cart");
    await personalise(cell("S", "noir"), "noir");
    expect((await getCart()).lines).toHaveLength(1);
    await db.productVariant.update({ where: { id: cell("S", "noir") }, data: { color: "bleu" } });
    expect((await getCart()).lines).toHaveLength(0);
    await db.productVariant.update({ where: { id: cell("S", "noir") }, data: { color: "noir" } });
  });

  it("la commande enregistre la clé de la couleur, et une rupture nomme la case", async () => {
    const form = new FormData();
    for (const [k, value] of Object.entries({ email: "hery@example.mg", fullName: "Hery Rasoa", phone: "034 55 666 77", line1: "Lot 14", district: "Mahamasina", city: "Antananarivo", province: "Antananarivo", postalCode: "", line2: "", shippingZoneId: "zone", paymentMethod: "COD" })) form.set(k, value);
    await addToCart(productId, 1, cell("S", "jaune"));
    const cart = test.cookies.get("cart")!;
    expect((await placeOrder({}, form)).message).toMatch(/^\/order\//);
    expect(await db.orderItem.findFirst({ select: { variantLabel: true, variantColor: true } })).toEqual({ variantLabel: "S", variantColor: "jaune" });

    test.cookies.set("cart", cart);
    await db.productVariant.update({ where: { id: cell("S", "jaune") }, data: { stock: 0 } });
    expect((await placeOrder({}, form)).error).toContain("T-shirt (S, Jaune)");
  });
});
