import { describe, expect, it } from "vitest";
import type { CreationClient } from "@/lib/creations/format";
import { decrireSupplement, phrasesResume, premierMot, resumer, techniqueDe } from "../resume";

const forme = { type: "forme", forme: "coeur", couleur: "#f0378f", taille: 40, x: 50, y: 50 } as const;
const photo = { type: "photo", source: "perso-00000000-0000-4000-8000-000000000001.png", decoupe: "libre", taille: 40, x: 50, y: 50 } as const;
type Face = CreationClient["devant"];
const face = (broderie: boolean, ...calques: Face["calques"]): Face => ({ broderie, calques });
const creation = (devant: Face, dos: Face = face(false), tressage: CreationClient["tressage"] = null): CreationClient => ({ couleur: "blanc", tressage, devant, dos });

describe("decrireSupplement", () => {
  it("nomme la technique, et les deux faces quand elles sont faites pareil", () => {
    expect(decrireSupplement(creation(face(false, forme)))).toEqual({ quoi: "impression", faces: "" });
    expect(decrireSupplement(creation(face(true, forme), face(true, forme)))).toEqual({ quoi: "broderie", faces: "deux" });
  });
  it("devant brodé, photo seule au dos : impression et broderie", () => {
    expect(decrireSupplement(creation(face(true, forme), face(true, photo)))).toEqual({ quoi: "impressionBroderie", faces: "" });
    expect(decrireSupplement(creation(face(true, forme, photo)))).toEqual({ quoi: "impressionBroderie", faces: "" });
  });
  it("compte le tressage", () => {
    expect(decrireSupplement(creation(face(false), face(false), "bleu")).quoi).toBe("tressage");
    expect(decrireSupplement(creation(face(false, forme), face(false), "bleu")).quoi).toBe("tressageImpression");
    expect(decrireSupplement(creation(face(true, forme), face(false), "bleu")).quoi).toBe("mixte");
  });
});

describe("un design « univers »", () => {
  const design = { type: "univers", design: "manga-regards", textes: ["MIORA", "ÉPISODE 03 : LE DUEL"], taille: 80, x: 50, y: 50 } as const;
  const univers = { ...design, textes: [...design.textes] };

  it("est imprimé, même sur une face brodée", () => {
    expect(techniqueDe(face(true, univers))).toBe("impression");
    expect(techniqueDe(face(true, univers, forme))).toBe("mixte");
    expect(techniqueDe(face(false, univers))).toBe("impression");
  });
  it("porte son nom et ses textes dans le résumé, à part des autres", () => {
    const r = resumer(creation(face(false, univers, photo)));
    expect(r).toMatchObject({ textes: [], photos: 1, dessins: 0, univers: [{ design: "manga-regards", textes: ["MIORA", "ÉPISODE 03 : LE DUEL"] }] });
    const t = (cle: string, valeurs?: Record<string, string | number>) => (valeurs ? `${cle}(${Object.values(valeurs).join(" / ")})` : cle);
    expect(phrasesResume(t, r)).toEqual(["devant.impression", "design(univers.manga-regards / MIORA, ÉPISODE 03 : LE DUEL)", "photos(1)"]);
    expect(premierMot(r)).toBe("MIORA");
  });
  it("ne cite pas un texte laissé vide", () => {
    expect(resumer(creation(face(false, { ...univers, textes: ["MIORA", ""] }))).univers[0].textes).toEqual(["MIORA"]);
  });
  it("se lit dans un résumé d'avant, qui n'en avait pas", () => {
    expect(premierMot({ textes: ["Soa"] })).toBe("Soa");
    expect(premierMot({ textes: [] })).toBeUndefined();
  });
});
