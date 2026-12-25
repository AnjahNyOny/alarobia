import { describe, expect, it } from "vitest";
import { formatJour } from "../jour";

const now = new Date("2026-12-24T10:00:00Z");

describe("formatJour", () => {
  it("tait l'année en cours et l'écrit pour les autres", () => {
    expect(formatJour(new Date("2026-09-03T10:00:00Z"), "fr", now)).toBe("3 septembre");
    expect(formatJour(new Date("2025-09-03T10:00:00Z"), "fr", now)).toBe("3 septembre 2025");
    expect(formatJour(new Date("2025-09-03T10:00:00Z"), "mg", now)).toBe("3 Septambra 2025");
  });
  it("prend le jour et l'année de Madagascar", () => {
    expect(formatJour(new Date("2025-12-31T21:30:00Z"), "fr", now)).toBe("1 janvier");
  });
});
