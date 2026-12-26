import { describe, expect, it } from "vitest";
import { placer, repeter, rond, symetrique } from "../traces";

describe("placer", () => {
  it("agrandit autour de l'origine, tourne, puis pose", () => {
    expect(placer("M0 0L10 0", { x: 5, y: 5, echelle: 2, angle: 90 })).toBe("M5 5L5 25");
  });

  it("retourne de gauche à droite, sens des arcs compris", () => {
    expect(placer("M0 0H10V5Z", { x: 100, miroir: true })).toBe("M100 0L90 0L90 5Z");
    expect(placer("M0 0A5 5 0 0 1 10 0", { miroir: true })).toBe("M0 0A5 5 0 0 0 -10 0");
  });

  it("lit les coordonnées répétées et les nombres collés", () => {
    expect(placer("M1 1 2 2 3-3L.5 4", {})).toBe("M1 1L2 2L3 -3L0.5 4");
    expect(placer("M0 0C1 1 2 2 3 3 4 4 5 5 6 6", {})).toBe("M0 0C1 1 2 2 3 3C4 4 5 5 6 6");
  });

  it("garde un cercle sans inclinaison : le calcul du fil refuse les ellipses penchées", () => {
    expect(placer(rond(0, 0, 3), { angle: 45 })).not.toMatch(/A3 3 45/);
  });
});

it("repeter et symetrique ajoutent des tracés", () => {
  expect(repeter("M0 0L1 0", [{ x: 1 }, { y: 2 }])).toBe("M1 0L2 0M0 2L1 2");
  expect(symetrique("M50 0L60 0")).toBe("M50 0L60 0M50 0L40 0");
});
