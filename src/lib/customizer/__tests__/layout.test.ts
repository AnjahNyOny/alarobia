import { describe, expect, it } from "vitest";
import { TEMPLATES } from "../../customization";
import { PRINT_ZONES, printPixels } from "../layout";

describe("printPixels", () => {
  it("donne au fichier d'impression 1600 pixels de grand côté, aux proportions de la zone", () => {
    for (const template of TEMPLATES) {
      const p = printPixels(template);
      const z = PRINT_ZONES[template];
      expect(Math.max(p.width, p.height)).toBe(1600);
      expect(p.width / p.height).toBeCloseTo(z.width / z.height, 2);
    }
  });
  it("imprime la tasse à 300 points par pouce au moins", () => {
    expect(printPixels("mug").width / (PRINT_ZONES.mug.width / 25.4)).toBeGreaterThanOrEqual(300);
  });
});
