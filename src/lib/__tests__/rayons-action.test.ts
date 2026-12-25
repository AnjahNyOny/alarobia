import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase } from "@/test/database";
import { deleteCategory, moveCategory, saveCategory } from "@/actions/admin/categories";
import type { Db } from "../db";

/* Rayons du back-office contre une vraie base (schéma temporaire). Seuls la session, les textes et le cache sont simulés. */
const test = vi.hoisted(() => ({ db: null as Db | null }));
vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("../auth", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));
vi.stubEnv("AUTH_SECRET", "secret-de-test-de-plus-de-32-caracteres");

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
beforeAll(() => {
  database = createTestDatabase("rayons");
  db = test.db = database.db;
}, 60_000);
afterAll(() => database?.drop());
beforeEach(async () => {
  await db.product.deleteMany();
  await db.category.deleteMany();
});

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [k, v] of Object.entries(fields)) data.set(k, v);
  return data;
};
const save = (id: string | null, fields: Record<string, string>) => saveCategory(id, {}, form(fields));
const ordre = async () => (await db.category.findMany({ orderBy: { position: "asc" } })).map((c) => `${c.position} ${c.name}`);
const creer = (name: string, position: number, id = name.toLowerCase()) => db.category.create({ data: { id, name, slug: id, position } });

describe("moveCategory", () => {
  it("échange avec le voisin et renumérote tout, trous et doublons compris", async () => {
    await creer("A", 0);
    await creer("B", 4);
    await creer("C", 4);
    await creer("D", 9);
    await moveCategory("c", "up");
    expect(await ordre()).toEqual(["0 A", "1 C", "2 B", "3 D"]);
    await moveCategory("a", "down");
    expect(await ordre()).toEqual(["0 C", "1 A", "2 B", "3 D"]);
  });

  it("ne bouge pas au bout de la liste, ni pour un rayon ou un sens inconnu", async () => {
    await creer("A", 0);
    await creer("B", 1);
    await moveCategory("a", "up");
    await moveCategory("b", "down");
    await moveCategory("disparu", "up");
    await moveCategory("b", "ailleurs" as "up");
    expect(await ordre()).toEqual(["0 A", "1 B"]);
  });

  it("deux clics rapides font deux pas, sans doublon", async () => {
    for (const [i, n] of ["A", "B", "C", "D"].entries()) await creer(n, i);
    await Promise.all([moveCategory("d", "up"), moveCategory("d", "up")]);
    expect(await ordre()).toEqual(["0 A", "1 D", "2 B", "3 C"]);
  });
});

describe("saveCategory", () => {
  it("range un nouveau rayon en dernier, avec ses traductions", async () => {
    await creer("A", 0);
    await creer("B", 7);
    expect(await save(null, { name: "Bébé", description: "Petits", name_mg: "Zazakely" })).toMatchObject({ ok: true });
    const bebe = await db.category.findFirstOrThrow({ where: { name: "Bébé" }, include: { translations: true } });
    expect([bebe.slug, bebe.position]).toEqual(["bebe", 8]);
    expect(bebe.translations.map((t) => [t.locale, t.name])).toEqual([["mg", "Zazakely"]]);
  });

  it("le premier rayon a la position 0", async () => {
    await save(null, { name: "Bébé" });
    expect(await ordre()).toEqual(["0 Bébé"]);
  });

  it("un rayon renommé garde son adresse et sa place", async () => {
    await creer("Maison", 5);
    expect(await save("maison", { name: "Pour la maison" })).toMatchObject({ ok: true });
    expect(await db.category.findUnique({ where: { id: "maison" } })).toMatchObject({ name: "Pour la maison", slug: "maison", position: 5 });
  });

  it("un nom libéré par un renommage peut resservir : la nouvelle adresse se distingue", async () => {
    await creer("Maison", 0);
    await save("maison", { name: "Intérieur" });
    expect(await save(null, { name: "Maison" })).toMatchObject({ ok: true });
    expect((await db.category.findFirstOrThrow({ where: { name: "Maison" } })).slug).toBe("maison-2");
  });

  it("refuse deux rayons du même nom, à la création comme au renommage", async () => {
    await creer("Maison", 0);
    await creer("Soin", 1);
    expect(await save(null, { name: "maison" })).toMatchObject({ fieldErrors: { name: "categoryTaken" } });
    expect(await save("soin", { name: "Maison" })).toMatchObject({ fieldErrors: { name: "categoryTaken" } });
    expect(await save("maison", { name: "Maison" })).toMatchObject({ ok: true });
  });

  it("rattache l'erreur d'une traduction à son champ et n'écrit rien", async () => {
    await creer("Soin", 0);
    expect(await save("soin", { name: "Soins", name_mg: "x".repeat(61) })).toMatchObject({ fieldErrors: { name_mg: "tooLong" } });
    expect(await ordre()).toEqual(["0 Soin"]);
  });

  it("un rayon supprimé dans un autre onglet donne un message, pas une panne", async () => {
    expect(await save("disparu", { name: "Soin" })).toEqual({ error: "categoryNotFound" });
  });
});

describe("deleteCategory", () => {
  it("refuse un rayon qui contient un produit", async () => {
    await creer("Soin", 0);
    await db.product.create({ data: { name: "Savon", slug: "savon", description: "Un savon.", priceCents: 1, sku: "S", categoryId: "soin" } });
    expect(await deleteCategory("soin")).toEqual({ error: "categoryInUse" });
    expect(await db.category.count()).toBe(1);
  });

  it("supprime un rayon vide et rend de quoi le rétablir", async () => {
    await creer("Soin", 0);
    const res = await deleteCategory("soin");
    expect(res).toMatchObject({ ok: true, jeton: expect.any(String) });
    expect(await db.category.count()).toBe(0);
  });
});
