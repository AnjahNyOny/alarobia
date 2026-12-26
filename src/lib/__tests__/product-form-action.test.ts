import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase } from "@/test/database";
import { saveProduct } from "@/actions/admin/products";
import type { Db } from "../db";
import type { FormState } from "../form";

/*
 * Enregistrement de la fiche produit contre une vraie base (schéma temporaire) : cases de stock, surfaces imprimables,
 * techniques. Seuls la session, les textes et la navigation sont simulés.
 */
const test = vi.hoisted(() => ({ db: null as Db | null }));
vi.mock("../db", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../db")>()),
  get db() {
    return test.db;
  },
}));
vi.mock("../auth", () => ({ requireAdmin: async () => ({ id: "admin" }) }));
vi.mock("../settings", () => ({ getSettings: async () => ({ currency: "MGA" }) }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next-intl/server", () => ({ getTranslations: async () => (key: string) => key, getLocale: async () => "fr" }));
// La redirection lève une erreur, comme dans Next : c'est la preuve que l'enregistrement est allé au bout.
vi.mock("@/i18n/server", () => ({
  redirectTo: async (href: string) => {
    throw new Error(`REDIRECT ${href}`);
  },
}));

let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let categoryId: string;

beforeAll(async () => {
  database = createTestDatabase("fiche_produit");
  db = test.db = database.db;
  categoryId = (await db.category.create({ data: { name: "À porter", slug: "a-porter" } })).id;
}, 60_000);
afterAll(() => database.drop());
beforeEach(() => db.product.deleteMany());

type Cell = [label: string, color: string, stock: number | string];
type Area = [label: string, width: string, height: string];
const SHIRT = { customTemplate: "tshirt", customTextMax: "40", customPrint: "on", customPrintDays: "1", customSurcharge: "5 000" };

function form(fields: Record<string, string> = {}, cells: Cell[] = [], areas: Area[] = []) {
  const data = new FormData();
  const base = { name: "T-shirt Essentiel", description: "Un T-shirt qui garde sa forme.", price: "25 000", sku: "TSH", categoryId, status: "ACTIVE" };
  for (const [name, value] of Object.entries({ ...base, ...fields })) data.set(name, value);
  for (const [label, color, stock] of cells) {
    data.append("variantLabel", label);
    data.append("variantColor", color);
    data.append("variantStock", String(stock));
  }
  for (const [label, width, height] of areas) {
    data.append("areaLabel", label);
    data.append("areaWidth", width);
    data.append("areaHeight", height);
  }
  return data;
}

/** Enregistre et rend le produit relu ; un refus fait échouer le test. */
async function save(id: string | null, data: FormData) {
  await expect(saveProduct(id, {}, data)).rejects.toThrow(/^REDIRECT/);
  return db.product.findFirstOrThrow({ include: { variants: { orderBy: { position: "asc" } }, printAreas: { orderBy: { label: "asc" } } } });
}
const refused = (id: string | null, data: FormData): Promise<FormState> => saveProduct(id, {}, data);
const cells = (p: { variants: { label: string; color: string; stock: number }[] }) => p.variants.map((v) => `${v.label}/${v.color}:${v.stock}`);
const ids = (p: { variants: { id: string; label: string; color: string }[] }) => Object.fromEntries(p.variants.map((v) => [`${v.label}/${v.color}`, v.id]));

describe("cases de stock", () => {
  it("sans case, le stock saisi est enregistré tel quel", async () => {
    const p = await save(null, form({ stock: "14" }));
    expect([p.stock, p.variants]).toEqual([14, []]);
  });

  it("crée tailles × couleurs, le stock est leur somme", async () => {
    const p = await save(null, form({}, [["S", "blanc", 6], ["M", "blanc", 9], ["S", "noir", 0], ["M", "noir", 2]]));
    expect(cells(p)).toEqual(["S/blanc:6", "M/blanc:9", "S/noir:0", "M/noir:2"]);
    expect(p.stock).toBe(17);
  });

  it("un nouvel enregistrement garde l'identifiant de chaque case", async () => {
    const before = await save(null, form({}, [["S", "", 1], ["M", "", 2]]));
    const after = await save(before.id, form({}, [["M", "", 5], ["S", "", 1], ["L", "", 3]]));
    expect(ids(after)).toMatchObject(ids(before));
    expect(cells(after)).toEqual(["M/:5", "S/:1", "L/:3"]);
    expect(after.stock).toBe(9);
  });

  it("des tailles aux tailles × couleurs : la case d'une taille devient sa couleur la mieux fournie", async () => {
    const before = await save(null, form({}, [["S", "", 1], ["M", "", 2]]));
    const after = await save(before.id, form({}, [["S", "jaune", 1], ["M", "jaune", 2], ["S", "noir", 4], ["M", "noir", 0]]));
    expect(ids(after)["S/noir"]).toBe(ids(before)["S/"]);
    expect(ids(after)["M/jaune"]).toBe(ids(before)["M/"]);
    expect(after.variants).toHaveLength(4);
    expect(after.stock).toBe(7);
  });

  it("couleurs seules, puis retour au stock unique", async () => {
    const before = await save(null, form({}, [["", "blanc", 3], ["", "vert", 4]]));
    expect([before.stock, cells(before)]).toEqual([7, ["/blanc:3", "/vert:4"]]);
    const after = await save(before.id, form({ stock: "7" }));
    expect([after.stock, after.variants]).toEqual([7, []]);
  });

  it("un refus dit quelle case est en cause et n'écrit rien", async () => {
    const before = await save(null, form({}, [["S", "", 1], ["M", "", 2]]));
    const badStock = await refused(before.id, form({}, [["S", "", 1], ["M", "", "deux"]]));
    expect(badStock.fieldErrors).toEqual({ cells: "variants.stockInvalid", cellIndex: "1" });
    const twice = await refused(before.id, form({}, [["S", "", 1], ["s", "", 2]]));
    expect(twice.fieldErrors).toEqual({ sizes: "variants.duplicate", cellIndex: "1" });
    expect(cells(await db.product.findFirstOrThrow({ include: { variants: { orderBy: { position: "asc" } } } }))).toEqual(["S/:1", "M/:2"]);
  });
});

describe("surfaces imprimables", () => {
  const sized: Cell[] = [["S", "", 1], ["M", "", 2]];
  const rows = (p: { printAreas: { label: string; widthMm: number; heightMm: number }[] }) => p.printAreas.map((a) => [a.label, a.widthMm, a.heightMm]);

  it("sont remplacées, sans les tailles retirées ni celles à mesurer", async () => {
    const before = await save(null, form(SHIRT, sized, [["S", "28", "37,5"], ["M", "", ""]]));
    expect(rows(before)).toEqual([["S", 280, 375]]);
    const after = await save(before.id, form(SHIRT, [["M", "", 2]], [["M", "30", "40"], ["S", "28", "37"]]));
    expect(rows(after)).toEqual([["M", 300, 400]]);
  });

  it("une seule ligne pour un objet sans taille", async () => {
    expect(rows(await save(null, form({ ...SHIRT, customTemplate: "mug" }, [["", "blanc", 1]], [["", "20", "9"]])))).toEqual([["", 200, 90]]);
  });

  it("restent quand l'objet passe en « Se vend tel quel »", async () => {
    const before = await save(null, form(SHIRT, sized, [["S", "28", "37"]]));
    const after = await save(before.id, form({ customTemplate: "" }, sized));
    expect([after.customTemplate, rows(after)]).toEqual(["", [["S", 280, 370]]]);
  });

  it("une surface à moitié saisie est refusée, avec sa taille", async () => {
    const state = await refused(null, form(SHIRT, sized, [["S", "28", "37"], ["M", "30", ""]]));
    expect(state.fieldErrors).toEqual({ areas: "areas.areaIncomplete", areaLabel: "M" });
  });
});

describe("techniques", () => {
  const EMBROIDERY = {
    customEmbroidery: "on", customEmbroideryPrice: "6 000", customEmbroideryDays: "2 à 4", customThreadArea: "120", customThreadColors: "2",
    customThreadAreaPrice: "2 500", customThreadColorPrice: "1 500",
  };

  it("enregistre leurs prix et leurs jours", async () => {
    const p = await save(null, form({ ...SHIRT, ...EMBROIDERY, customWeaving: "on", customWeavingPrice: "", customWeavingDays: "2" }));
    expect(p).toMatchObject({
      customSurchargeCents: 500_000, customPrint: true, customEmbroidery: true, customEmbroideryCents: 600_000, customEmbroideryMinDays: 2,
      customEmbroideryMaxDays: 4, customThreadAreaCm2: 120, customThreadColors: 2, customWeaving: true, customWeavingCents: null,
    });
  });

  it("une technique coupée garde ses réglages, prix de l'impression et supplément des photos compris", async () => {
    const before = await save(null, form({ ...SHIRT, ...EMBROIDERY, customImage: "on", customImageSurcharge: "2 000" }));
    // Champs désactivés dans la page : ni la broderie, ni l'impression, ni les photos n'envoient leurs réglages.
    const after = await save(before.id, form({ customTemplate: "tshirt", customTextMax: "40", customWeaving: "on", customWeavingPrice: "", customWeavingDays: "2" }));
    expect(after).toMatchObject({
      customPrint: false, customSurchargeCents: 500_000, customEmbroidery: false, customEmbroideryCents: 600_000, customEmbroideryMaxDays: 4,
      customImage: false, customImageSurchargeCents: 200_000,
    });
  });

  it("garde la couleur de départ de l'objet, que la page n'envoie pas", async () => {
    const before = await save(null, form(SHIRT));
    await db.product.update({ where: { id: before.id }, data: { customColors: "indigo,blanc" } });
    expect((await save(before.id, form(SHIRT))).customColors).toBe("indigo,blanc");
  });

  it("refuse un objet personnalisable sans aucune technique, et des jours illisibles, près de leur champ", async () => {
    expect((await refused(null, form({ customTemplate: "tshirt", customTextMax: "40" }))).fieldErrors).toEqual({ customTechniques: "custom.noTechnique" });
    expect((await refused(null, form({ ...SHIRT, customPrintDays: "bientôt" }))).fieldErrors).toEqual({ customPrintDays: "custom.days" });
  });
});
