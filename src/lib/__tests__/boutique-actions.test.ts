import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "../db";
import { createTestDatabase } from "@/test/database";
import { saveSettings } from "@/actions/admin/settings";
import { moveZone, saveFreeShipping, saveZone, setZoneActive } from "@/actions/admin/shipping";

/* Réglages et zones de livraison dans le back-office, contre une vraie base (schéma temporaire). La session est simulée. */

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

beforeAll(() => {
  database = createTestDatabase("boutique");
  db = test.db = database.db;
}, 60_000);
afterAll(() => database.drop());
beforeEach(async () => {
  test.admin = true;
  await db.shippingZone.deleteMany();
  await db.storeSettings.deleteMany();
});

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};
const reglages = () => db.storeSettings.findUniqueOrThrow({ where: { id: 1 } });

describe("saveSettings", () => {
  const save = (fields: Record<string, string> = {}) =>
    saveSettings({}, form({ storeName: "Alarobia", contactEmail: "a@b.mg", currency: "MGA", mvolaNumber: "", orangeMoneyNumber: "", airtelMoneyNumber: "", mobileMoneyName: "", ...fields }));

  it("éteindre un moyen garde son numéro", async () => {
    expect(await save({ mvolaNumber: "0341122233", mvolaOpen: "on", codOpen: "on" })).toMatchObject({ ok: true });
    expect(await reglages()).toMatchObject({ mvolaNumber: "034 11 222 33", mvolaOpen: true, orangeMoneyOpen: false, codOpen: true });
    expect(await save({ mvolaNumber: "034 11 222 33", codOpen: "on" })).toMatchObject({ ok: true });
    expect(await reglages()).toMatchObject({ mvolaNumber: "034 11 222 33", mvolaOpen: false });
  });

  it("refuse un moyen allumé sans numéro, au champ, et n'écrit rien", async () => {
    expect((await save({ mvolaOpen: "on", codOpen: "on" })).fieldErrors).toEqual({ mvolaNumber: "numberMissing" });
    expect(await db.storeSettings.count()).toBe(0);
  });

  it("refuse un numéro du mauvais réseau, même éteint", async () => {
    expect((await save({ mvolaNumber: "032 11 222 33", codOpen: "on" })).fieldErrors).toEqual({ mvolaNumber: "numberWrongNetwork" });
  });

  it("garde au moins un moyen de paiement", async () => {
    expect((await save({ mvolaNumber: "034 11 222 33" })).fieldErrors).toEqual({ codOpen: "noPayment" });
    expect(await save({ mvolaNumber: "034 11 222 33", mvolaOpen: "on" })).toMatchObject({ ok: true });
    expect(await reglages()).toMatchObject({ codOpen: false, mobileMoneyName: "" });
  });

  it("enregistre le numéro WhatsApp sous sa forme nationale, de n'importe quel réseau, et accepte de le vider", async () => {
    expect(await save({ whatsappNumber: "+261 33 11 222 33", codOpen: "on" })).toMatchObject({ ok: true });
    expect((await reglages()).whatsappNumber).toBe("033 11 222 33");
    expect(await save({ whatsappNumber: "  ", codOpen: "on" })).toMatchObject({ ok: true });
    expect((await reglages()).whatsappNumber).toBe("");
  });

  it.each(["12", "+33 6 12 34 56 78", "bonjour"])("refuse le numéro WhatsApp « %s », au champ, et n'écrit rien", async (whatsappNumber) => {
    expect((await save({ whatsappNumber, codOpen: "on" })).fieldErrors).toEqual({ whatsappNumber: "numberInvalid" });
    expect(await db.storeSettings.count()).toBe(0);
  });

  it("ne touche pas au seuil de livraison offerte", async () => {
    await db.storeSettings.create({ data: { id: 1, freeShippingThresholdCents: 777_00 } });
    await save({ codOpen: "on" });
    expect((await reglages()).freeShippingThresholdCents).toBe(777_00);
  });
});

describe("saveFreeShipping", () => {
  const save = (fields: Record<string, string>) => saveFreeShipping({}, form(fields));
  it("allumée, enregistre le seuil ; éteinte, l'annule", async () => {
    expect(await save({ open: "on", threshold: "150 000" })).toMatchObject({ ok: true });
    expect((await reglages()).freeShippingThresholdCents).toBe(15_000_000);
    expect(await save({ threshold: "n'importe quoi" })).toMatchObject({ ok: true });
    expect((await reglages()).freeShippingThresholdCents).toBe(0);
  });
  it.each(["", "0", "-5", "abc", "99 000 000 000"])("refuse le seuil « %s »", async (threshold) => {
    expect((await save({ open: "on", threshold })).fieldErrors).toEqual({ threshold: "thresholdInvalid" });
  });
});

describe("zones", () => {
  const champs = { name: "Nosy Be", nameEn: "", nameMg: "", price: "25 000", minDays: "6", maxDays: "10" };
  const trois = async () => {
    await db.shippingZone.createMany({ data: ["A", "B", "C"].map((name) => ({ id: name, name, priceCents: 0, minDays: 1, maxDays: 2, position: 0 })) });
  };
  const ordre = async () => (await db.shippingZone.findMany({ orderBy: { position: "asc" } })).map((z) => `${z.name}${z.position}`);

  it("une zone créée est ouverte et va en dernier", async () => {
    await db.shippingZone.create({ data: { name: "A", priceCents: 0, minDays: 1, maxDays: 2, position: 7 } });
    expect(await saveZone(null, {}, form(champs))).toMatchObject({ ok: true });
    expect(await db.shippingZone.findFirst({ where: { name: "Nosy Be" } })).toMatchObject({ position: 8, active: true, priceCents: 2_500_000 });
  });

  it("modifier une zone ne la rouvre pas et ne la déplace pas", async () => {
    const { id } = await db.shippingZone.create({ data: { name: "A", priceCents: 0, minDays: 1, maxDays: 2, position: 3, active: false } });
    expect(await saveZone(id, {}, form(champs))).toMatchObject({ ok: true });
    expect(await db.shippingZone.findUnique({ where: { id } })).toMatchObject({ name: "Nosy Be", position: 3, active: false });
    expect(await saveZone("inconnue", {}, form({ ...champs, name: "Autre" }))).toEqual({ error: "zoneNotFound" });
  });

  it("monte et descend en renumérotant, sans rien faire au bord", async () => {
    await trois();
    await moveZone("C", "up");
    expect(await ordre()).toEqual(["A0", "C1", "B2"]);
    await moveZone("A", "down");
    expect(await ordre()).toEqual(["C0", "A1", "B2"]);
    expect(await moveZone("C", "up")).toMatchObject({ ok: true });
    expect(await ordre()).toEqual(["C0", "A1", "B2"]);
    expect(await moveZone("X", "up")).toEqual({ error: "zoneNotFound" });
  });

  it("deux déplacements en même temps gardent un ordre sans doublon", async () => {
    await trois();
    await Promise.all([moveZone("C", "up"), moveZone("B", "up"), moveZone("A", "down")]);
    expect((await ordre()).map((z) => z.slice(1))).toEqual(["0", "1", "2"]);
  });

  it("ferme et rouvre, mais refuse de fermer la dernière zone ouverte", async () => {
    await trois();
    await setZoneActive("A", false);
    // Fermées ensemble, l'une des deux doit rester.
    const res = await Promise.all([setZoneActive("B", false), setZoneActive("C", false)]);
    expect(res.filter((r) => r.error === "lastZone")).toHaveLength(1);
    expect(await db.shippingZone.count({ where: { active: true } })).toBe(1);
    await setZoneActive("A", true);
    expect(await db.shippingZone.findUnique({ where: { id: "A" } })).toMatchObject({ active: true });
    expect(await setZoneActive("X", true)).toEqual({ error: "zoneNotFound" });
  });

  it("vérifie la session", async () => {
    test.admin = false;
    await expect(setZoneActive("A", false)).rejects.toThrow("NEXT_REDIRECT");
    await expect(moveZone("A", "up")).rejects.toThrow("NEXT_REDIRECT");
    await expect(saveFreeShipping({}, form({}))).rejects.toThrow("NEXT_REDIRECT");
  });
});
