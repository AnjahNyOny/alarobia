import { describe, expect, it } from "vitest";
import { itemDisplayName, MAX_VARIANT_LABEL, MAX_VARIANTS, parseVariants } from "../variants";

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
        { label: "S", stock: 25, position: 0 },
        { label: "M XL", stock: 40, position: 1 },
        { label: "L", stock: 0, position: 2 },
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
