import { describe, expect, it } from "vitest";
import { mmToCm, parsePrintAreas, printAreaFor } from "../print-areas";

describe("parsePrintAreas", () => {
  it("range des centimètres en millimètres et ignore une taille pas encore mesurée", () => {
    expect(parsePrintAreas([{ label: " S ", width: "28", height: "37,5" }, { label: "M", width: "", height: " " }, { label: "L", width: "32.4", height: "43" }])).toEqual({
      ok: true,
      areas: [{ label: "S", widthMm: 280, heightMm: 375 }, { label: "L", widthMm: 324, heightMm: 430 }],
    });
  });

  it("refuse une surface à moitié saisie ou hors limites, en nommant la taille", () => {
    expect(parsePrintAreas([{ label: "M", width: "30", height: "" }])).toEqual({ ok: false, error: "areaIncomplete", label: "M" });
    for (const width of ["0", "-3", "abc", "301", "28,55"]) expect(parsePrintAreas([{ label: "", width, height: "10" }])).toEqual({ ok: false, error: "areaInvalid", label: "" });
  });
});

it("mmToCm suit la langue et se relit", () => {
  expect([mmToCm(280), mmToCm(285), mmToCm(285, "en")]).toEqual(["28", "28,5", "28.5"]);
});

it("printAreaFor : la taille, sinon l'objet sans taille, sinon rien", () => {
  const areas = [{ label: "M", widthMm: 300, heightMm: 400 }];
  expect(printAreaFor(areas, "M")).toBe(areas[0]);
  expect(printAreaFor(areas, "L")).toBeNull();
  expect(printAreaFor([{ label: "" }], "L")).toEqual({ label: "" });
});
