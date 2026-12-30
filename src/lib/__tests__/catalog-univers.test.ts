import { spawnSync } from "node:child_process";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categories, products } from "../../../prisma/catalog.mjs";
import { universProducts } from "../../../prisma/catalog-univers.mjs";
import { addMissingProducts, EMBROIDERED, trierParPhoto, writeCatalog } from "../../../prisma/write-catalog.mjs";
import { createTestDatabase, ROOT } from "@/test/database";
import { objetDuModele, TOUS_OBJETS } from "../creations/objets";
import { COLORS, MAX_TEXT, TEMPLATES } from "../customization";
import { slugify } from "../format";

/** Les produits que `ajouter-produits.mjs` accepte : leur photo existe. */
const { prets } = trierParPhoto(universProducts);

const rempli = (v: unknown) => typeof v === "string" && v.trim() !== "";

describe("produits de la collection « univers »", () => {
  it("ont un rayon connu, un prix rond, et une adresse que le catalogue n'a pas déjà", () => {
    const adresses = [...products, ...universProducts].map((p) => slugify(p.name));
    expect(new Set(adresses).size).toBe(adresses.length);
    for (const p of universProducts) {
      expect(categories.map((c) => c.slug), p.name).toContain(p.category);
      for (const montant of [p.priceAr, p.custom.surchargeAr, p.custom.imageSurchargeAr]) expect(montant > 0 && montant % 100, `${p.name} : ${montant}`).toBe(0);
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
      for (const champ of ["name", "tagline", "description", "details"] as const) expect(rempli(p[champ]), `${p.name} : ${champ} fr`).toBe(true);
      for (const langue of ["en", "mg"] as const) for (const champ of ["name", "tagline", "description"] as const) expect(rempli(p[langue][champ]), `${p.name} : ${champ} ${langue}`).toBe(true);
      expect(p.en.details.split("\n").length, p.name).toBe(p.details.split("\n").length);
    }
  });
  it("ont tous leur photo et se personnalisent dans L'établi, chacun avec son objet", () => {
    expect(prets.map((p) => [p.images[0], p.custom.template, objetDuModele(p.custom.template, p.custom.colors)])).toEqual([
      ["tshirt-ample", "loosetshirt", "tshirtAmple"],
      ["sweat-col-rond", "crewneck", "colRond"],
      ["affiche", "poster", "affiche"],
      ["bob", "buckethat", "bob"],
      ["bonnet", "beanie", "bonnet"],
      ["gobelet", "tumbler", "gobelet"],
      ["trousse", "pouch", "trousse"],
      ["plaid", "blanket", "plaid"],
      ["sous-verre", "coaster", "sousVerre"],
      ["badge", "badge", "badge"],
      ["tapis-bureau", "deskmat", "tapisBureau"],
    ]);
    for (const p of prets) expect(TEMPLATES, p.name).toContain(p.custom.template);
  });
  it("ne promettent le dos que si l'objet en a un", () => {
    for (const p of prets) {
      const aDos = TOUS_OBJETS[objetDuModele(p.custom.template)!].dos !== undefined;
      expect(/\bdos\b/.test(`${p.tagline} ${p.description} ${p.details}`), `${p.name} fr`).toBe(aDos);
      expect(/\bback\b/.test(`${p.en.tagline} ${p.en.description} ${p.en.details}`.replace("comes back", "")), `${p.name} en`).toBe(aDos);
      expect(/lamosina/.test(`${p.mg.tagline} ${p.mg.description}`), `${p.name} mg`).toBe(aDos);
    }
  });
  it("sont mis de côté si une de leurs photos manque", () => {
    const [un, deux] = universProducts;
    const sansPhoto = { ...deux, images: [...deux.images, "photo-absente"] };
    expect(trierParPhoto([un, sansPhoto])).toEqual({ prets: [un], attente: [sansPhoto] });
  });
  it("ne sont pas brodés au départ : au vendeur de l'activer", () => {
    for (const p of prets) expect(EMBROIDERED, p.name).not.toContain(p.custom.template);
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
    expect(ajoutes.find((p) => p.slug === "t-shirt-ample-lalana")).toMatchObject({ priceCents: 3_500_000, customTemplate: "loosetshirt", customSurchargeCents: 500_000, customEmbroidery: false });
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

  it("le script, sans --ecrire, propose les onze produits, n'en laisse aucun de côté et n'écrit rien", async () => {
    const n = await base.db.product.count();
    const out = spawnSync(process.execPath, ["prisma/ajouter-produits.mjs"], { cwd: ROOT, env: { ...process.env, DATABASE_URL: base.url, DATABASE_URL_UNPOOLED: base.url }, encoding: "utf8", timeout: 60_000 });
    expect(out.status, out.stderr).toBe(0);
    expect(out.stdout).toMatch(/Base visée/);
    expect(out.stdout).not.toMatch(/laissés de côté/);
    expect(out.stdout).toContain(`Déjà dans la base : 11.`);
    expect(await base.db.product.count()).toBe(n);
  });
});
