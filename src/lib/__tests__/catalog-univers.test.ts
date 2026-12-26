import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categories, products } from "../../../prisma/catalog.mjs";
import { universProducts } from "../../../prisma/catalog-univers.mjs";
import { addMissingProducts, writeCatalog } from "../../../prisma/write-catalog.mjs";
import { createTestDatabase, ROOT } from "@/test/database";
import { COLORS, MAX_TEXT } from "../customization";
import { slugify } from "../format";

const rempli = (v: unknown) => typeof v === "string" && v.trim() !== "";

describe("produits de la collection « univers »", () => {
  it("ont un rayon connu, un prix rond, et une adresse que le catalogue n'a pas déjà", () => {
    const adresses = [...products, ...universProducts].map((p) => slugify(p.name));
    expect(new Set(adresses).size).toBe(adresses.length);
    for (const p of universProducts) {
      expect(categories.map((c) => c.slug), p.name).toContain(p.category);
      expect(p.priceAr % 100, p.name).toBe(0);
      expect(p.custom.surchargeAr, p.name).toBeLessThan(p.priceAr);
      expect(p.custom.textMax, p.name).toBeLessThanOrEqual(MAX_TEXT);
      for (const c of p.custom.colors) expect(Object.keys(COLORS), p.name).toContain(c);
    }
  });
  it("n'ont pas de stock tant que le vendeur n'a pas de fournisseur", () => {
    for (const p of universProducts) expect([p.stock, ...(p.variants ?? []).map((v) => v.stock)].every((n) => n === 0), p.name).toBe(true);
  });
  it("sont traduits en anglais et en malgache", () => {
    for (const p of universProducts) {
      for (const langue of ["en", "mg"] as const) for (const champ of ["name", "tagline", "description"] as const) expect(rempli(p[langue][champ]), `${p.name} : ${champ} ${langue}`).toBe(true);
      expect(p.en.details.split("\n").length, p.name).toBe(p.details.split("\n").length);
    }
  });
});

describe("ajout à une base en service", () => {
  let base: ReturnType<typeof createTestDatabase>;
  beforeAll(async () => {
    base = createTestDatabase("univers");
    await writeCatalog(base.db);
  }, 90_000);
  afterAll(() => base?.drop());

  it("montre sans écrire, puis ajoute en brouillon sans toucher au reste, et ne recommence pas", async () => {
    const { db } = base;
    const photo = () => db.product.findMany({ where: { NOT: { slug: { in: universProducts.map((p) => slugify(p.name)) } } }, orderBy: { id: "asc" } });
    const avant = await photo();
    expect((await addMissingProducts(db, universProducts, { essai: true })).ajoutes).toHaveLength(universProducts.length);
    expect(await db.product.count()).toBe(avant.length);

    await addMissingProducts(db, universProducts);
    const ajoutes = await db.product.findMany({ where: { slug: { in: universProducts.map((p) => slugify(p.name)) } }, include: { variants: true, translations: true } });
    expect(ajoutes).toHaveLength(universProducts.length);
    for (const p of ajoutes) expect([p.status, p.stock, p.translations.length], p.name).toEqual(["DRAFT", 0, 2]);
    expect(ajoutes.find((p) => p.slug === "t-shirt-ample-lalana")).toMatchObject({ priceCents: 3_500_000, customTemplate: "tshirt", customSurchargeCents: 500_000 });
    expect(await photo()).toEqual(avant);

    const encore = await addMissingProducts(db, universProducts);
    expect(encore.ajoutes).toEqual([]);
    expect(encore.deja).toHaveLength(universProducts.length);
  });

  it("refuse un rayon que la base n'a pas, sans rien ajouter", async () => {
    const n = await base.db.product.count();
    await expect(addMissingProducts(base.db, [{ ...universProducts[0], name: "Autre", category: "inconnu" }])).rejects.toThrow(/inconnu/);
    expect(await base.db.product.count()).toBe(n);
  });

  it("le script, sans --ecrire, laisse de côté les produits sans photo et n'écrit rien", async () => {
    const n = await base.db.product.count();
    const out = spawnSync(process.execPath, ["prisma/ajouter-produits.mjs"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: base.url, DATABASE_URL_UNPOOLED: base.url }, encoding: "utf8", timeout: 60_000 });
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toMatch(/Base visée/);
    expect(await base.db.product.count()).toBe(n);
  });
});
