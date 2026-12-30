import { describe, expect, it } from "vitest";
import { COLORS } from "@/lib/colors";
import { reliefDe } from "../relief";

describe("relief des tissus sombres", () => {
  it("ne touche qu'aux couleurs sombres du catalogue", () => {
    const sombres = Object.entries(COLORS).filter(([, hex]) => reliefDe(hex)).map(([cle]) => cle);
    expect(sombres.sort()).toEqual(["bordeaux", "charbon", "foret", "indigo", "noir"]);
  });
  it("est le plus fort sur le noir, et s'éteint sans saut vers les couleurs claires", () => {
    expect(reliefDe("#000000")!.force).toBeCloseTo(0.16);
    expect(reliefDe(COLORS.noir)!.force).toBeGreaterThan(reliefDe(COLORS.indigo)!.force);
    expect(reliefDe(COLORS.indigo)!.force).toBeGreaterThan(reliefDe(COLORS.foret)!.force);
    expect(reliefDe("#ffffff")).toBeNull();
  });
  it("garde la teinte de l'objet : blanc sur un noir, bleu sur un bleu nuit", () => {
    expect(reliefDe("#000000")!.teinte).toBe("rgb(255,255,255)");
    expect(reliefDe(COLORS.noir)!.teinte).toBe("rgb(255,255,255)");
    expect(reliefDe("#1f2547")!.teinte).toBe("rgb(111,133,255)");
  });
});
