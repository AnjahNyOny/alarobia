import { describe, expect, it } from "vitest";
import type { CreationClient } from "@/lib/creations/format";
import { decrireSupplement } from "../resume";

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
