import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { categories, customers, products, settings, shippingZones } from "../../../prisma/catalog.mjs";
import { demoAreas } from "../../../prisma/write-catalog.mjs";
import { normalizePhone, PROVINCES } from "../address";
import { COLORS, MAX_TEXT, TEMPLATES } from "../customization";
import { formatPrice, slugify } from "../format";
import { operatorOf } from "../payment";

const filled = (value: unknown) => typeof value === "string" && value.trim() !== "";

describe("catalogue de démonstration", () => {
  it("propose les six rayons du plan, chacun avec au moins un produit", () => {
    expect(categories.map((c) => c.slug)).toEqual(["cuisine", "maison", "vannerie-textile", "epicerie", "soin", "electronique"]);
    for (const c of categories) expect(products.some((p) => p.category === c.slug), `rayon vide : ${c.slug}`).toBe(true);
  });

  it("rattache chaque produit à un rayon existant", () => {
    const slugs = new Set(categories.map((c) => c.slug));
    for (const p of products) expect(slugs.has(p.category), `${p.name} → ${p.category}`).toBe(true);
  });

  it("donne des prix en ariary entiers, arrondis à la centaine comme sur un marché", () => {
    for (const p of products) {
      expect(Number.isInteger(p.priceAr) && p.priceAr >= 1000 && p.priceAr % 100 === 0, `${p.name} : ${p.priceAr}`).toBe(true);
      if (p.compareAtAr != null) expect(p.compareAtAr, `prix barré de ${p.name}`).toBeGreaterThan(p.priceAr);
    }
  });

  it("contient un gros montant pour éprouver l'affichage (point de vigilance 6)", () => {
    const big = products.filter((p) => p.priceAr >= 1_000_000);
    expect(big.length).toBeGreaterThan(0);
    expect(formatPrice(big[0].priceAr * 100, "MGA", "fr")).toMatch(/^\d\s\d{3}\s\d{3}\sAr$/);
  });

  it("traduit le nom et la description de chaque rayon en anglais et en malgache", () => {
    for (const c of categories)
      for (const locale of ["en", "mg"] as const) {
        expect(filled(c[locale]?.name), `${c.slug} : nom ${locale}`).toBe(true);
        expect(filled(c[locale]?.description), `${c.slug} : description ${locale}`).toBe(true);
      }
  });

  it("traduit le nom, l'accroche et la description de chaque produit en anglais et en malgache", () => {
    for (const p of products)
      for (const locale of ["en", "mg"] as const)
        for (const field of ["name", "tagline", "description"] as const)
          expect(filled(p[locale]?.[field]), `${p.name} : ${field} ${locale}`).toBe(true);
  });

  it("traduit les caractéristiques en anglais avec le même nombre de lignes qu'en français", () => {
    for (const p of products) expect(p.en.details.split("\n").length, p.name).toBe(p.details.split("\n").length);
  });

  it("n'utilise que des photos présentes dans public/products", () => {
    for (const p of products) {
      expect(p.images.length, p.name).toBeGreaterThan(0);
      for (const image of p.images) expect(existsSync(path.join(process.cwd(), "public/products", `${image}.jpg`)), `${p.name} : ${image}.jpg`).toBe(true);
    }
  });

  it("donne à chaque produit une adresse unique", () => {
    const slugs = products.map((p) => slugify(p.name));
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("ne parle plus d'euros", () => {
    expect(JSON.stringify({ categories, products, settings })).not.toMatch(/€|\beuros?\b/i);
  });
});

describe("produits personnalisables de démonstration", () => {
  const custom = products.flatMap((p) => (p.custom ? [{ name: p.name, priceAr: p.priceAr, custom: p.custom }] : []));
  it("comprend au moins la tasse, le t-shirt et le short", () => {
    expect(custom.map((p) => p.custom.template)).toEqual(expect.arrayContaining(["mug", "tshirt", "short"]));
  });
  it("donne à chacun un gabarit connu, des couleurs connues et un texte de longueur raisonnable", () => {
    for (const p of custom) {
      expect(TEMPLATES, p.name).toContain(p.custom.template);
      expect(p.custom.colors.length, p.name).toBeGreaterThanOrEqual(1);
      for (const color of p.custom.colors) expect(Object.keys(COLORS), `${p.name} : ${color}`).toContain(color);
      expect(p.custom.textMax, p.name).toBeGreaterThan(0);
      expect(p.custom.textMax, p.name).toBeLessThanOrEqual(MAX_TEXT);
    }
  });
  it("fixe un supplément en ariary entiers, inférieur au prix de l'article", () => {
    for (const p of custom) {
      expect(Number.isInteger(p.custom.surchargeAr) && p.custom.surchargeAr >= 0 && p.custom.surchargeAr % 100 === 0, p.name).toBe(true);
      expect(p.custom.surchargeAr, p.name).toBeLessThan(p.priceAr);
    }
  });
});

describe("variantes du catalogue de démonstration", () => {
  type WithVariants = (typeof products)[number] & { variants?: { label: string; stock: number }[] };
  const withVariants = (products as WithVariants[]).filter((p) => p.variants && p.variants.length > 0);

  it("donne les tailles S, M, L, XL au T-shirt Essentiel blanc et au Short en coton Tsara", () => {
    const tshirt = withVariants.find((p) => p.name === "T-shirt Essentiel blanc");
    const short = withVariants.find((p) => p.name === "Short en coton Tsara");
    expect(tshirt?.variants?.map((v) => v.label)).toEqual(["S", "M", "L", "XL"]);
    expect(short?.variants?.map((v) => v.label)).toEqual(["S", "M", "L", "XL"]);
  });

  it("donne au moins deux tailles uniques, des stocks entiers positifs et une somme égale au stock du produit", () => {
    for (const p of withVariants) {
      const variants = p.variants!;
      expect(variants.length, p.name).toBeGreaterThanOrEqual(2);
      const labels = variants.map((v) => v.label.trim());
      expect(labels.every(Boolean), p.name).toBe(true);
      expect(new Set(labels).size, p.name).toBe(labels.length);
      for (const v of variants) expect(Number.isInteger(v.stock) && v.stock >= 0, `${p.name} ${v.label}`).toBe(true);
      expect(variants.reduce((s, v) => s + v.stock, 0), p.name).toBe(p.stock);
    }
  });
});

describe("clients de démonstration", () => {
  it("habitent à Madagascar, avec un numéro de téléphone malgache", () => {
    expect(customers.length).toBeGreaterThanOrEqual(6);
    for (const c of customers) {
      expect(c.country, c.name).toBe("Madagascar");
      expect(normalizePhone(c.phone), c.name).toBe(c.phone);
      expect(PROVINCES, c.name).toContain(c.province);
      expect(filled(c.district), `quartier de ${c.name}`).toBe(true);
    }
  });
});

describe("zones de livraison de démonstration", () => {
  it("vont de la capitale aux localités éloignées, du moins cher au plus cher", () => {
    expect(shippingZones.length).toBeGreaterThanOrEqual(3);
    const prices = shippingZones.map((z) => z.priceCents);
    expect(prices).toEqual([...prices].sort((a, b) => a - b));
  });
  it("ont un nom dans les trois langues, un tarif en ariary entiers et un délai cohérent", () => {
    for (const z of shippingZones) {
      for (const key of ["name", "nameEn", "nameMg"] as const) expect(filled(z[key]), `${z.name} : ${key}`).toBe(true);
      expect(z.priceCents % 100, z.name).toBe(0);
      expect(z.minDays, z.name).toBeGreaterThanOrEqual(1);
      expect(z.maxDays, z.name).toBeGreaterThanOrEqual(z.minDays);
    }
  });
});

describe("réglages de démonstration", () => {
  it("sont en ariary, avec un bandeau d'annonce dans les trois langues", () => {
    expect(settings.currency).toBe("MGA");
    for (const key of ["announcement", "announcementEn", "announcementMg"] as const) expect(filled(settings[key]), key).toBe(true);
    expect(settings.freeShippingThresholdCents).toBeGreaterThan(Math.max(...shippingZones.map((z) => z.priceCents)));
  });
  it("donnent un numéro marchand à chaque opérateur Mobile Money, sur le bon réseau", () => {
    expect(operatorOf(settings.mvolaNumber)).toBe("MVOLA");
    expect(operatorOf(settings.orangeMoneyNumber)).toBe("ORANGE_MONEY");
    expect(operatorOf(settings.airtelMoneyNumber)).toBe("AIRTEL_MONEY");
    expect(filled(settings.mobileMoneyName)).toBe(true);
  });
});

describe("surfaces imprimables de démonstration", () => {
  it("donne sa mesure à chaque taille du t-shirt adulte", () => {
    expect(demoAreas("tshirt", ["S", "M", "L", "XL"])).toEqual([
      { label: "S", widthMm: 280, heightMm: 383 },
      { label: "M", widthMm: 300, heightMm: 410 },
      { label: "L", widthMm: 320, heightMm: 437 },
      { label: "XL", widthMm: 340, heightMm: 464 },
    ]);
  });
  it("laisse à mesurer les tailles et les formes sans exemple", () => {
    expect(demoAreas("tshirt", ["2-4 ans", "4-6 ans"])).toEqual([]);
    expect(demoAreas("candle", [])).toEqual([]);
  });
  it("un objet sans taille a une seule surface, un objet à surface unique la même dans toutes ses tailles", () => {
    expect(demoAreas("mug", [])).toEqual([{ label: "", widthMm: 80, heightMm: 80 }]);
    expect(demoAreas("cushion", ["40 × 40 cm", "Cœur"])).toEqual([{ label: "40 × 40 cm", widthMm: 320, heightMm: 282 }, { label: "Cœur", widthMm: 320, heightMm: 282 }]);
  });
});
