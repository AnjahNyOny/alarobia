import { describe, expect, it } from "vitest";
import { MAX_ORDER_CENTS } from "../constants";
import { etatPromo, remisePromo, valeurPromo } from "../promo";

describe("remisePromo", () => {
  it("calcule un pourcentage arrondi au centime et une somme fixe plafonnée au sous-total", () => {
    expect(remisePromo({ type: "PERCENT", value: 10 }, 8_000_000)).toBe(800_000);
    expect(remisePromo({ type: "PERCENT", value: 15 }, 333)).toBe(50);
    expect(remisePromo({ type: "FIXED", value: 500_000 }, 8_000_000)).toBe(500_000);
    expect(remisePromo({ type: "FIXED", value: 9_000_000 }, 8_000_000)).toBe(8_000_000);
  });
});

describe("valeurPromo", () => {
  it("lit la saisie du vendeur", () => {
    expect(valeurPromo("PERCENT", " 10 ")).toBe(10);
    expect(valeurPromo("PERCENT", "90")).toBe(90);
    expect(valeurPromo("FIXED", "5 000")).toBe(500_000);
  });
  it("refuse ce qui n'est pas une réduction", () => {
    for (const saisie of ["", "0", "91", "10,5", "-5", "abc"]) expect(valeurPromo("PERCENT", saisie)).toBeNull();
    for (const saisie of ["", "0", "-5", "abc", String(MAX_ORDER_CENTS)]) expect(valeurPromo("FIXED", saisie)).toBeNull();
  });
});

describe("etatPromo", () => {
  const now = new Date("2026-12-25T12:00:00Z");
  const promo = { active: true, expiresAt: null, maxUses: null, usedCount: 12 };
  it("dit si le code marche encore, même allumé", () => {
    expect(etatPromo(promo, now)).toBe("actif");
    expect(etatPromo({ ...promo, active: false }, now)).toBe("arrete");
    expect(etatPromo({ ...promo, expiresAt: new Date("2026-12-24T20:59:59Z") }, now)).toBe("fini");
    expect(etatPromo({ ...promo, expiresAt: new Date("2026-12-31T20:59:59Z") }, now)).toBe("actif");
    expect(etatPromo({ ...promo, maxUses: 12 }, now)).toBe("epuise");
    expect(etatPromo({ ...promo, maxUses: 13 }, now)).toBe("actif");
  });
  it("un code fini ou épuisé l'est aussi quand il est coupé", () => {
    expect(etatPromo({ ...promo, active: false, maxUses: 12 }, now)).toBe("epuise");
    expect(etatPromo({ ...promo, active: false, maxUses: 12, expiresAt: new Date("2026-01-01") }, now)).toBe("fini");
  });
});
