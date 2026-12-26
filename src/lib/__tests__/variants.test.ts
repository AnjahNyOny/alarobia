import { describe, expect, it } from "vitest";
import { colorsOf, findVariant, itemDisplayName, MAX_SIZES, MAX_VARIANT_LABEL, MAX_VARIANTS, parseVariants, planVariants, sizesOf } from "../variants";

describe("parseVariants", () => {
  it("ignore une liste vide ou des lignes entièrement vides (produit sans tailles)", () => {
    expect(parseVariants([])).toEqual({ ok: true, variants: [], totalStock: 0 });
    expect(parseVariants([{ label: "   ", stock: "" }, { label: "", stock: "  " }])).toEqual({ ok: true, variants: [], totalStock: 0 });
  });

  it("valide des tailles, normalise les espaces, numérote les positions et calcule le stock total", () => {
    expect(
      parseVariants([
        { label: "  S ", stock: "25" },
        { label: "M  XL", stock: " 40 " },
        { label: "L", stock: "0" },
      ]),
    ).toEqual({
      ok: true,
      variants: [
        { label: "S", color: "", stock: 25, position: 0 },
        { label: "M XL", color: "", stock: 40, position: 1 },
        { label: "L", color: "", stock: 0, position: 2 },
      ],
      totalStock: 65,
    });
  });

  it("refuse une ligne avec stock mais sans nom de taille", () => {
    expect(parseVariants([{ label: "S", stock: "10" }, { label: "  ", stock: "5" }])).toEqual({
      ok: false,
      error: "labelRequired",
      index: 1,
    });
  });

  it("refuse un nom de taille dépassant MAX_VARIANT_LABEL", () => {
    expect(parseVariants([{ label: "A".repeat(MAX_VARIANT_LABEL + 1), stock: "5" }])).toEqual({
      ok: false,
      error: "labelTooLong",
      index: 0,
    });
  });

  it("refuse deux tailles identiques, sans tenir compte de la casse", () => {
    expect(parseVariants([{ label: "M", stock: "10" }, { label: "m", stock: "5" }])).toEqual({
      ok: false,
      error: "duplicate",
      index: 1,
    });
  });

  it("refuse un stock négatif, décimal, non numérique ou vide sur une ligne nommée", () => {
    expect(parseVariants([{ label: "S", stock: "-1" }])).toEqual({ ok: false, error: "stockNegative", index: 0 });
    expect(parseVariants([{ label: "S", stock: "2.5" }])).toEqual({ ok: false, error: "stockInvalid", index: 0 });
    expect(parseVariants([{ label: "S", stock: "abc" }])).toEqual({ ok: false, error: "stockInvalid", index: 0 });
    expect(parseVariants([{ label: "S", stock: "" }])).toEqual({ ok: false, error: "stockInvalid", index: 0 });
    expect(parseVariants([{ label: "S", stock: "1000001" }])).toEqual({ ok: false, error: "stockInvalid", index: 0 });
  });

  it("refuse au-delà de MAX_VARIANTS lignes non vides", () => {
    const tooMany = Array.from({ length: MAX_VARIANTS + 1 }, (_, i) => ({ label: `T${i}`, stock: "1" }));
    expect(parseVariants(tooMany)).toEqual({ ok: false, error: "tooMany" });
  });
});

describe("itemDisplayName", () => {
  it("ajoute la taille entre parenthèses quand elle est présente", () => {
    expect(itemDisplayName("T-shirt Essentiel blanc", "M")).toBe("T-shirt Essentiel blanc (M)");
    expect(itemDisplayName("Tasse en grès Vato", null)).toBe("Tasse en grès Vato");
    expect(itemDisplayName("Tasse en grès Vato")).toBe("Tasse en grès Vato");
  });
});

describe("cases par couleur", () => {
  it("accepte des tailles dans des couleurs, ou des couleurs seules", () => {
    expect(parseVariants([{ label: "S", color: "jaune", stock: "2" }, { label: "S", color: "noir", stock: "5" }])).toMatchObject({ ok: true, totalStock: 7 });
    expect(parseVariants([{ label: "", color: "jaune", stock: "2" }, { label: "", color: "noir", stock: "0" }])).toMatchObject({ ok: true, totalStock: 2 });
  });

  it("refuse une couleur inconnue, un mélange avec et sans couleur ou taille, et une case en double", () => {
    expect(parseVariants([{ label: "S", color: "indigo", stock: "1" }])).toMatchObject({ error: "colorInvalid", index: 0 });
    expect(parseVariants([{ label: "S", color: "jaune", stock: "1" }, { label: "M", stock: "1" }])).toMatchObject({ error: "colorInvalid", index: 1 });
    expect(parseVariants([{ label: "S", stock: "1" }, { label: "M", color: "jaune", stock: "1" }])).toMatchObject({ error: "colorInvalid", index: 1 });
    expect(parseVariants([{ label: "S", color: "jaune", stock: "1" }, { label: "", color: "noir", stock: "1" }])).toMatchObject({ error: "labelRequired", index: 1 });
    expect(parseVariants([{ label: "S", color: "jaune", stock: "1" }, { label: "s", color: "jaune", stock: "1" }])).toMatchObject({ error: "duplicate", index: 1 });
  });

  it("borne le nombre de tailles", () => {
    expect(parseVariants(Array.from({ length: MAX_SIZES + 1 }, (_, i) => ({ label: `T${i}`, stock: "1" })))).toEqual({ ok: false, error: "tooMany" });
  });
});

describe("planVariants", () => {
  const cell = (label: string, color: string, stock = 1) => ({ label, color, stock, position: 0 });

  it("garde l'identifiant d'une case retrouvée, crée les nouvelles, retire les autres", () => {
    const plan = planVariants([{ id: "b", label: "S", color: "" }, { id: "a", label: "M", color: "" }], [cell("s", "", 4), cell("L", "")]);
    expect(plan).toEqual({ update: [{ id: "b", ...cell("s", "", 4) }], create: [cell("L", "")], remove: ["a"] });
  });

  it("au passage à la couleur, la case de la taille devient la couleur la mieux fournie", () => {
    const plan = planVariants([{ id: "s", label: "S", color: "" }], [cell("S", "blanc", 0), cell("S", "jaune", 25)]);
    expect(plan).toEqual({ update: [{ id: "s", ...cell("S", "jaune", 25) }], create: [cell("S", "blanc", 0)], remove: [] });
  });
});

it("tailles et couleurs d'un produit, sans répétition et dans l'ordre", () => {
  const cells = [{ label: "M", color: "noir" }, { label: "S", color: "noir" }, { label: "M", color: "jaune" }];
  expect(sizesOf(cells)).toEqual(["M", "S"]);
  expect(colorsOf(cells)).toEqual(["jaune", "noir"]);
  expect(findVariant(cells, "M", "jaune")).toBe(cells[2]);
  expect(sizesOf([{ label: "" }])).toEqual([]);
  expect(itemDisplayName("Body", "", "Jaune")).toBe("Body (Jaune)");
});
