import { describe, expect, it } from "vitest";
import { COLORS } from "../colors";
import { STOCK_COLORS } from "../constants";
import { canEmbroider, embroideryCents, makingDays, parseDays, parseTechniques, techniquesOf, type TechniqueFields } from "../techniques";

/** Valeurs par défaut du schéma, sur un T-shirt imprimé 5 000 Ar. */
const PRODUCT: TechniqueFields & { customTemplate: string } = {
  customTemplate: "tshirt",
  customSurchargeCents: 500_000,
  customPrint: true, customPrintMinDays: 1, customPrintMaxDays: 1,
  customEmbroidery: true, customEmbroideryCents: 500_000, customEmbroideryMinDays: 2, customEmbroideryMaxDays: 3,
  customThreadAreaCm2: 100, customThreadColors: 3, customThreadAreaCents: 200_000, customThreadColorCents: 100_000,
  customWeaving: true, customWeavingCents: null, customWeavingMinDays: 2, customWeavingMaxDays: 2,
};

describe("techniquesOf", () => {
  it("sans prix propre, le tressage coûte une impression ; zéro reste un prix", () => {
    expect(techniquesOf(PRODUCT).tressage?.cents).toBe(500_000);
    expect(techniquesOf({ ...PRODUCT, customWeavingCents: 0 }).tressage?.cents).toBe(0);
  });

  it("ne brode que les textiles, et rien sur un objet vendu tel quel", () => {
    expect(techniquesOf({ ...PRODUCT, customTemplate: "mug" }).broderie).toBeNull();
    expect(techniquesOf({ ...PRODUCT, customTemplate: "" })).toEqual({ impression: null, broderie: null, tressage: null });
    expect(["tshirt", "babybody", "totebag", "cap", "cushion", "loosetshirt", "crewneck", "buckethat", "beanie", "pouch", "blanket", "kidstshirt", "longpolo"].filter((t) => !canEmbroider(t))).toEqual([]);
    expect(["mug", "bottle", "phonecase", "keychain", "tumbler", "poster", "coaster", "badge", "deskmat", ""].filter(canEmbroider)).toEqual([]);
  });
});

describe("embroideryCents (barème du propriétaire, 24/12/2026)", () => {
  const broderie = techniquesOf(PRODUCT).broderie!;
  it.each([
    [1, 1, 5_000],
    [100, 3, 5_000],
    [101, 3, 7_000],
    [200, 3, 7_000],
    [250, 5, 11_000],
  ])("%i cm² en %i couleurs : %i Ar", (areaCm2, colors, ariary) => {
    expect(embroideryCents(broderie, { areaCm2, colors })).toBe(ariary * 100);
  });
});

describe("makingDays", () => {
  const t = techniquesOf(PRODUCT);
  it("retient la technique la plus longue parmi celles employées", () => {
    expect(makingDays(t, ["impression"])).toEqual({ minDays: 1, maxDays: 1 });
    expect(makingDays(t, ["impression", "broderie"])).toEqual({ minDays: 2, maxDays: 3 });
    expect(makingDays(t, [])).toEqual({ minDays: 0, maxDays: 0 });
  });
});

describe("parseDays", () => {
  it.each(["2 à 3", "2-3", "2 – 3", "2 to 3", " 2  3 "])("lit « %s »", (raw) => expect(parseDays(raw)).toEqual({ minDays: 2, maxDays: 3 }));
  it("lit un seul nombre", () => expect(parseDays("1")).toEqual({ minDays: 1, maxDays: 1 }));
  it.each(["", "abc", "3 à 2", "1,5", "1.5", "61", "-2", "2 à"])("refuse « %s »", (raw) => expect(parseDays(raw)).toBeNull());
});

describe("parseTechniques", () => {
  const INPUT = {
    template: "tshirt", print: true, embroidery: true, weaving: true,
    customPrintDays: "1", customEmbroideryPrice: "5 000", customEmbroideryDays: "2 à 3", customThreadArea: "100", customThreadColors: "3",
    customThreadAreaPrice: "2 000", customThreadColorPrice: "1 000", customWeavingPrice: "", customWeavingDays: "2",
  };

  it("relit ce que techniquesOf rend", () => {
    const parsed = parseTechniques(INPUT, 2_500_000);
    expect(parsed).toMatchObject({ ok: true });
    if (parsed.ok) expect(techniquesOf({ ...PRODUCT, ...parsed.data })).toEqual(techniquesOf(PRODUCT));
  });

  it("n'écrit que l'interrupteur d'une technique coupée, sans valider ses champs", () => {
    expect(parseTechniques({ ...INPUT, embroidery: false, weaving: false, customEmbroideryPrice: "", customWeavingDays: "" }, 0)).toEqual({
      ok: true,
      data: { customPrint: true, customEmbroidery: false, customWeaving: false, customPrintMinDays: 1, customPrintMaxDays: 1 },
    });
  });

  it("refuse un prix de broderie vide, une surface décimale, aucune couleur comprise et des jours illisibles", () => {
    expect(parseTechniques({ ...INPUT, customEmbroideryPrice: "", customThreadArea: "1,5", customThreadColors: "0", customWeavingDays: "bientôt" }, 0)).toEqual({
      ok: false,
      errors: { customEmbroideryPrice: "surcharge", customThreadArea: "threadArea", customThreadColors: "threadColors", customWeavingDays: "days" },
    });
  });

  it("refuse un objet personnalisable sans technique ; la broderie seule ne compte pas sur une tasse", () => {
    const only = { ...INPUT, print: false, weaving: false };
    expect(parseTechniques(only, 0)).toMatchObject({ ok: true });
    expect(parseTechniques({ ...only, template: "mug" }, 0)).toEqual({ ok: false, errors: { customTechniques: "noTechnique" } });
  });

  it("refuse un total au-delà du plafond", () => {
    expect(parseTechniques({ ...INPUT, customWeavingPrice: "2" }, 2_000_000_000)).toMatchObject({ ok: false, errors: { customWeavingPrice: "surchargeTooHigh" } });
  });
});

it("chaque couleur de stock a sa teinte", () => {
  for (const color of STOCK_COLORS) expect(COLORS[color]).toMatch(/^#[0-9a-f]{6}$/);
});
