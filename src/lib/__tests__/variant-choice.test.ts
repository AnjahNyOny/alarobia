import { describe, expect, it } from "vitest";
import { chooseColor, chosenVariant, missingChoice, requiredError, sameColor, stockSummary, stockOf, variantLine, withStockColors } from "../variant-choice";

const v = (label: string, color: string, stock: number) => ({ id: `${label}-${color}`, label, color, stock });
const sizes = [v("S", "", 0), v("M", "", 3)];
const colors = [v("", "jaune", 2), v("", "noir", 0)];
const both = [v("S", "jaune", 1), v("M", "jaune", 0), v("S", "noir", 0), v("M", "noir", 4), v("S", "bordeaux", 0)];

describe("case choisie", () => {
  it("tailles seules : il manque la taille, puis la case est complète", () => {
    expect(missingChoice(sizes, { size: "", color: "" })).toEqual(["size"]);
    expect(chosenVariant(sizes, { size: "", color: "" })).toBeUndefined();
    expect(chosenVariant(sizes, { size: "M", color: "" })?.id).toBe("M-");
  });

  it("couleurs seules : il manque la couleur, puis la case est complète", () => {
    expect(missingChoice(colors, { size: "", color: "" })).toEqual(["color"]);
    expect(chosenVariant(colors, { size: "", color: "" })).toBeUndefined();
    expect(chosenVariant(colors, { size: "", color: "jaune" })?.id).toBe("-jaune");
  });

  it("tailles et couleurs : dit ce qui manque et n'annonce pas de case à moitié choisie", () => {
    expect(missingChoice(both, { size: "", color: "" })).toEqual(["color", "size"]);
    expect(missingChoice(both, { size: "S", color: "" })).toEqual(["color"]);
    expect(missingChoice(both, { size: "", color: "noir" })).toEqual(["size"]);
    expect(chosenVariant(both, { size: "S", color: "" })).toBeUndefined();
    expect(chosenVariant(both, { size: "M", color: "noir" })?.id).toBe("M-noir");
  });

  it("sans aucune case, rien ne manque", () => {
    expect(missingChoice([], { size: "", color: "" })).toEqual([]);
  });

  it("message du serveur selon ce que le produit demande", () => {
    expect([sizes, colors, both].map(requiredError)).toEqual(["variantRequired", "colorRequired", "colorSizeRequired"]);
  });
});

describe("stock d'un choix", () => {
  it("compte la taille dans la couleur choisie, ou dans toutes tant qu'aucune ne l'est", () => {
    expect(stockOf(both, { size: "S", color: "noir" })).toBe(0);
    expect(stockOf(both, { size: "S", color: "" })).toBe(1);
    expect(stockOf(both, { size: "", color: "bordeaux" })).toBe(0);
    // Case qui n'existe pas : épuisée.
    expect(stockOf(both, { size: "M", color: "bordeaux" })).toBe(0);
  });

  it("changer de couleur garde la taille si elle y est en stock, sinon la vide", () => {
    expect(chooseColor(both, { size: "M", color: "" }, "noir")).toEqual({ size: "M", color: "noir" });
    expect(chooseColor(both, { size: "M", color: "noir" }, "jaune")).toEqual({ size: "", color: "jaune" });
    expect(chooseColor(colors, { size: "", color: "" }, "jaune")).toEqual({ size: "", color: "jaune" });
  });
});

describe("personnalisation", () => {
  const options = { colors: ["blanc" as const], template: "tshirt" as const, textMax: 20, allowImage: true, surchargeCents: 0, imageSurchargeCents: 0 };

  it("les couleurs du stock remplacent celles des réglages, une couleur disponible d'abord", () => {
    expect(withStockColors(options, both)?.colors).toEqual(["jaune", "noir", "bordeaux"]);
    expect(withStockColors(options, [v("", "jaune", 0), v("", "noir", 1)])?.colors).toEqual(["noir", "jaune"]);
    expect(withStockColors(options, sizes)).toBe(options);
    expect(withStockColors(null, both)).toBeNull();
  });

  it("le dessin et la case ont la même couleur ; sans suivi par couleur, toutes conviennent", () => {
    expect(sameColor("jaune", "jaune")).toBe(true);
    expect(sameColor("#ffc933", "jaune")).toBe(true);
    expect(sameColor("#23479c", "jaune")).toBe(false);
    expect(sameColor("noir", "jaune")).toBe(false);
    expect(sameColor("#23479c", "")).toBe(true);
  });
});

describe("libellés", () => {
  const t = (key: string, values: Record<string, string>) => `${key}:${Object.values(values).join("/")}`;
  it("écrit la taille, la couleur, les deux, ou rien", () => {
    expect(variantLine(t, "M", null)).toBe("size:M");
    expect(variantLine(t, null, "Jaune")).toBe("color:Jaune");
    expect(variantLine(t, "M", "Jaune")).toBe("sizeColor:M/Jaune");
    expect(variantLine(t, "", null)).toBeNull();
  });
});

describe("colonne stock de l'administration", () => {
  it("total par taille et couleurs épuisées partout", () => {
    expect(stockSummary(sizes)).toEqual({ sizes: [{ label: "S", stock: 0 }, { label: "M", stock: 3 }], soldOut: [] });
    expect(stockSummary(both)).toEqual({ sizes: [{ label: "S", stock: 1 }, { label: "M", stock: 4 }], soldOut: ["bordeaux"] });
    expect(stockSummary(colors)).toEqual({ sizes: [], soldOut: ["noir"] });
  });
});
