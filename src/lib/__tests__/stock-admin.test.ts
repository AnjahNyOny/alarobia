import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { setStock } from "@/actions/admin/stock";
import { createTestDatabase } from "@/test/database";
import type { Db } from "../db";
import { reserveStock } from "../stock";

/* Stock changé depuis la liste des produits, contre une vraie base (schéma temporaire). La session et les textes sont simulés. */
const test = vi.hoisted(() => ({ db: null as Db | null, admin: true }));
vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("../auth", () => ({
  requireAdmin: async () => {
    if (!test.admin) throw new Error("NEXT_REDIRECT");
  },
}));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string, values?: object) => (values ? `${key} ${JSON.stringify(values)}` : key) }));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let simple: string;
let colore: string;
let blanc: string;
let noir: string;

beforeAll(async () => {
  database = createTestDatabase("stock_admin");
  db = test.db = database.db;
  await db.category.create({ data: { id: "r", slug: "r", name: "Rayon" } });
}, 60_000);
afterAll(() => database.drop());
beforeEach(async () => {
  test.admin = true;
  await db.product.deleteMany();
  const base = { description: "", priceCents: 100, categoryId: "r" };
  simple = (await db.product.create({ data: { ...base, slug: "simple", name: "Simple", sku: "S", stock: 10 } })).id;
  const p = await db.product.create({
    data: { ...base, slug: "colore", name: "Coloré", sku: "C", stock: 12, variants: { create: [{ label: "", color: "blanc", stock: 8 }, { label: "", color: "noir", stock: 4 }] } },
    include: { variants: true },
  });
  colore = p.id;
  blanc = p.variants.find((v) => v.color === "blanc")!.id;
  noir = p.variants.find((v) => v.color === "noir")!.id;
});

const lire = async (id: string) => {
  const p = await db.product.findUniqueOrThrow({ where: { id }, include: { variants: true } });
  return { total: p.stock, ...Object.fromEntries(p.variants.map((v) => [v.color, v.stock])) };
};

describe("setStock", () => {
  it("écrit la quantité saisie", async () => {
    expect(await setStock({ productId: simple, stock: 25, avant: 10 })).toEqual({ ok: true, stock: 25 });
    expect(await lire(simple)).toEqual({ total: 25 });
  });

  it("une case de couleur change, et le total du produit avec elle", async () => {
    expect(await setStock({ productId: colore, variantId: noir, stock: 0, avant: 4 })).toEqual({ ok: true, stock: 0 });
    expect(await lire(colore)).toEqual({ total: 8, blanc: 8, noir: 0 });
    expect(await setStock({ productId: colore, variantId: blanc, delta: 2 })).toEqual({ ok: true, stock: 10 });
    expect(await lire(colore)).toEqual({ total: 10, blanc: 10, noir: 0 });
  });

  it("remet le total d'aplomb s'il ne suivait plus ses cases", async () => {
    await db.product.update({ where: { id: colore }, data: { stock: 99 } });
    await setStock({ productId: colore, variantId: blanc, delta: 1 });
    expect(await lire(colore)).toEqual({ total: 13, blanc: 9, noir: 4 });
  });

  it("une commande passée entre-temps : la saisie est refusée, avec la nouvelle valeur", async () => {
    await db.$transaction((tx) => reserveStock(tx, [{ productId: colore, variantId: blanc, quantity: 3 }]));
    expect(await setStock({ productId: colore, variantId: blanc, stock: 20, avant: 8 })).toEqual({ error: 'stockChanged {"stock":5}', stock: 5 });
    expect(await lire(colore)).toEqual({ total: 9, blanc: 5, noir: 4 });
  });

  it("un écart s'ajoute au stock du moment, sans refus, et s'arrête à zéro", async () => {
    await db.product.update({ where: { id: simple }, data: { stock: 7 } });
    expect(await setStock({ productId: simple, delta: 1 })).toEqual({ ok: true, stock: 8 });
    expect(await setStock({ productId: simple, delta: -50 })).toEqual({ ok: true, stock: 0 });
  });

  it("clics et commandes en même temps : rien ne se perd", async () => {
    const commander = () => db.$transaction((tx) => reserveStock(tx, [{ productId: colore, variantId: blanc, quantity: 1 }]));
    await Promise.all([...Array(5)].flatMap(() => [setStock({ productId: colore, variantId: blanc, delta: 2 }), commander()]));
    expect(await lire(colore)).toEqual({ total: 17, blanc: 13, noir: 4 });
  });

  it("refuse ce qui n'est pas une quantité, sans rien écrire", async () => {
    for (const stock of [-1, 1.5, 1_000_001, NaN]) expect((await setStock({ productId: simple, stock, avant: 10 })).error).toBe("stockRefused");
    expect((await setStock({ productId: simple } as never)).error).toBe("stockRefused");
    expect((await setStock({ productId: simple, delta: 0.5 })).error).toBe("stockRefused");
    expect(await lire(simple)).toEqual({ total: 10 });
  });

  it("une case disparue, ou un produit passé au stock par couleur, se dit", async () => {
    expect(await setStock({ productId: "inconnu", delta: 1 })).toEqual({ error: "stockGone" });
    expect(await setStock({ productId: simple, variantId: noir, delta: 1 })).toEqual({ error: "stockGone" });
    expect(await setStock({ productId: colore, delta: 1 })).toEqual({ error: "stockGone" });
    expect(await lire(colore)).toEqual({ total: 12, blanc: 8, noir: 4 });
  });

  it("réservé à l'administration", async () => {
    test.admin = false;
    await expect(setStock({ productId: simple, delta: 1 })).rejects.toThrow("NEXT_REDIRECT");
    expect(await lire(simple)).toEqual({ total: 10 });
  });
});
