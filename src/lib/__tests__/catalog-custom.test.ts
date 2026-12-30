import { describe, expect, it } from "vitest";
import en from "../../../messages/en.json";
import fr from "../../../messages/fr.json";
import mg from "../../../messages/mg.json";
import { baseProducts, categories } from "../../../prisma/catalog.mjs";
import { EMBROIDERED } from "../../../prisma/write-catalog.mjs";
import { applyCustomCatalog, newCustomProducts, upgradedCustomProducts } from "../../../prisma/catalog-custom.mjs";
import { COLORS, MAX_TEXT, TEMPLATES } from "../customization";
import { PRINT_ZONES } from "../customizer/layout";
import { objetDuModele } from "../creations/objets";
import { slugify } from "../format";

const filled = (value: unknown) => typeof value === "string" && value.trim() !== "";

describe("catalogue personnalisable (catalog-custom.mjs)", () => {
  it("déclare les 34 gabarits dans TEMPLATES, PRINT_ZONES, les objets de L'établi et les traductions FR/EN/MG", () => {
    expect(TEMPLATES.length).toBe(34);
    for (const t of TEMPLATES) {
      expect(PRINT_ZONES[t], `PRINT_ZONES.${t}`).toBeDefined();
      expect(objetDuModele(t), `objet ${t}`).not.toBeNull();
      expect(filled(fr.admin.customization.templates[t as keyof typeof fr.admin.customization.templates]), `fr template ${t}`).toBe(true);
      expect(filled(en.admin.customization.templates[t as keyof typeof en.admin.customization.templates]), `en template ${t}`).toBe(true);
      expect(filled(mg.admin.customization.templates[t as keyof typeof mg.admin.customization.templates]), `mg template ${t}`).toBe(true);
    }
  });

  it("enrichit exactement 4 produits existants de catalog.mjs avec un gabarit et un supplément valides", () => {
    const entries = Object.entries(upgradedCustomProducts);
    expect(entries).toHaveLength(4);
    for (const [name, upgrade] of entries) {
      const base = baseProducts.find((p) => p.name === name);
      expect(base, `produit existant manquant : ${name}`).toBeDefined();
      expect(TEMPLATES, name).toContain(upgrade.custom.template);
      for (const c of upgrade.custom.colors) expect(Object.keys(COLORS), `${name} : ${c}`).toContain(c);
      expect(upgrade.custom.textMax, name).toBeGreaterThan(0);
      expect(upgrade.custom.textMax, name).toBeLessThanOrEqual(MAX_TEXT);
      expect(upgrade.custom.surchargeAr % 100, name).toBe(0);
      expect(upgrade.custom.surchargeAr, name).toBeLessThan(base!.priceAr);
    }
  });

  it("définit 17 nouveaux produits valides, traduits en fr/en/mg, avec prix ariary et variantes cohérentes", () => {
    expect(newCustomProducts).toHaveLength(17);
    const categorySlugs = new Set(categories.map((c) => c.slug));
    const existingSlugs = new Set(baseProducts.map((p) => slugify(p.name)));
    const newSlugs = new Set<string>();

    for (const p of newCustomProducts) {
      expect(categorySlugs.has(p.category), `${p.name} → ${p.category}`).toBe(true);
      const slug = slugify(p.name);
      expect(existingSlugs.has(slug), `collision avec catalog.mjs : ${slug}`).toBe(false);
      expect(newSlugs.has(slug), `doublon dans catalog-custom.mjs : ${slug}`).toBe(false);
      newSlugs.add(slug);

      expect(Number.isInteger(p.priceAr) && p.priceAr >= 1000 && p.priceAr % 100 === 0, p.name).toBe(true);
      expect(TEMPLATES, p.name).toContain(p.custom.template);
      for (const c of p.custom.colors) expect(Object.keys(COLORS), `${p.name} : ${c}`).toContain(c);
      expect(p.custom.textMax, p.name).toBeGreaterThan(0);
      expect(p.custom.textMax, p.name).toBeLessThanOrEqual(MAX_TEXT);
      expect(p.custom.surchargeAr % 100, p.name).toBe(0);
      expect(p.custom.surchargeAr, p.name).toBeLessThan(p.priceAr);
      expect(p.custom.imageSurchargeAr % 100, p.name).toBe(0);

      for (const locale of ["en", "mg"] as const) {
        for (const field of ["name", "tagline", "description"] as const) {
          expect(filled(p[locale]?.[field]), `${p.name} : ${field} ${locale}`).toBe(true);
        }
      }
      expect(p.en.details.split("\n").length, p.name).toBe(p.details.split("\n").length);

      if ("variants" in p && p.variants) {
        expect(p.variants.length, p.name).toBeGreaterThanOrEqual(2);
        const labels = p.variants.map((v) => v.label.trim());
        expect(new Set(labels).size, p.name).toBe(labels.length);
        expect(p.variants.reduce((sum, v) => sum + v.stock, 0), p.name).toBe(p.stock);
      }
    }

    expect(JSON.stringify({ upgradedCustomProducts, newCustomProducts })).not.toMatch(/€|\beuros?\b/i);
  });

  it("donne au T-shirt enfant sa propre forme, toujours brodée comme avant", () => {
    const kely = newCustomProducts.find((p) => p.name === "T-shirt enfant Kely")!;
    expect(kely.custom.template).toBe("kidstshirt");
    expect(objetDuModele(kely.custom.template, kely.custom.colors)).toBe("tshirtEnfant");
    expect(EMBROIDERED).toContain("kidstshirt");
  });

  it("produit 24 articles personnalisables une fois fusionné avec le catalogue de base", () => {
    const merged = applyCustomCatalog(baseProducts);
    expect(merged).toHaveLength(baseProducts.length + newCustomProducts.length);
    const customCount = merged.filter((p) => "custom" in p && p.custom).length;
    expect(customCount).toBe(24);
  });
});
