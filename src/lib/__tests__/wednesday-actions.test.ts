import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { createTestDatabase } from "@/test/database";
import { deleteWednesday, saveWednesday } from "@/actions/admin/wednesday";

/*
 * Choix du mercredi dans le back-office, contre une vraie base (schéma temporaire). La session est simulée :
 * `requireAdmin` lève une erreur comme le ferait la redirection de Next pour un visiteur qui n'est pas administrateur.
 */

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
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key }));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let visible: string;
let brouillon: string;

beforeAll(async () => {
  database = createTestDatabase("mercredi");
  db = test.db = database.db;
  const { id: categoryId } = await db.category.create({ data: { slug: "r", name: "Rayon" } });
  const produit = (slug: string, status: string) => db.product.create({ data: { slug, status, name: slug, description: "", sku: slug, priceCents: 100, stock: 1, categoryId } });
  visible = (await produit("gourde", "ACTIVE")).id;
  brouillon = (await produit("brouillon", "DRAFT")).id;
}, 60_000);
afterAll(() => database.drop());
beforeEach(async () => {
  test.admin = true;
  await db.wednesdayPick.deleteMany();
});

const form = (fields: Record<string, string> = {}) => {
  const data = new FormData();
  for (const [name, value] of Object.entries({ date: "2026-12-23", productId: visible, title: "", titleEn: "", titleMg: "", ...fields })) data.set(name, value);
  return data;
};
const jours = async () => (await db.wednesdayPick.findMany({ orderBy: { date: "asc" } })).map((p) => p.date.toISOString());

describe("saveWednesday", () => {
  it("enregistre le jour choisi, sans décalage de fuseau", async () => {
    expect(await saveWednesday(null, {}, form({ title: "Elle tient debout." }))).toEqual({ ok: true, message: "wednesday.created" });
    expect(await jours()).toEqual(["2026-12-23T00:00:00.000Z"]);
  });

  it("date déjà prise : message au champ, à la création comme à la modification", async () => {
    await saveWednesday(null, {}, form());
    expect((await saveWednesday(null, {}, form())).fieldErrors).toEqual({ date: "wednesday.errors.dateTaken" });
    await saveWednesday(null, {}, form({ date: "2026-12-30" }));
    const { id } = await db.wednesdayPick.findFirstOrThrow({ where: { date: new Date("2026-12-30") } });
    expect((await saveWednesday(id, {}, form())).fieldErrors).toEqual({ date: "wednesday.errors.dateTaken" });
    expect(await jours()).toHaveLength(2);
  });

  it("modifie sans buter sur sa propre date", async () => {
    await saveWednesday(null, {}, form());
    const { id } = await db.wednesdayPick.findFirstOrThrow();
    expect(await saveWednesday(id, {}, form({ title: "Nouvelle phrase" }))).toEqual({ ok: true, message: "wednesday.updated" });
    expect((await db.wednesdayPick.findUniqueOrThrow({ where: { id } })).title).toBe("Nouvelle phrase");
  });

  it("refuse un produit absent de la boutique, un autre jour que le mercredi et une ligne disparue", async () => {
    for (const productId of [brouillon, "inconnu"]) expect((await saveWednesday(null, {}, form({ productId }))).fieldErrors).toEqual({ productId: "wednesday.errors.productRequired" });
    expect((await saveWednesday(null, {}, form({ date: "2026-12-24" }))).fieldErrors).toEqual({ date: "wednesday.errors.notWednesday" });
    expect(await saveWednesday("inconnu", {}, form())).toEqual({ error: "wednesday.errors.notFound" });
    expect(await jours()).toEqual([]);
  });
});

describe("deleteWednesday", () => {
  it("supprime, et le dit si la ligne n'existe plus", async () => {
    await saveWednesday(null, {}, form());
    const { id } = await db.wednesdayPick.findFirstOrThrow();
    expect(await deleteWednesday(id)).toEqual({ ok: true, message: "deleted" });
    expect(await deleteWednesday(id)).toEqual({ error: "errors.notFound" });
  });
});

it("les deux actions exigent un administrateur", async () => {
  test.admin = false;
  await expect(saveWednesday(null, {}, form())).rejects.toThrow("NEXT_REDIRECT");
  await expect(deleteWednesday("x")).rejects.toThrow("NEXT_REDIRECT");
  expect(await jours()).toEqual([]);
});
