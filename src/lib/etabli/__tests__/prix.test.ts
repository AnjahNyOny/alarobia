import { describe, expect, it } from "vitest";
import type { CreationClient } from "@/lib/creations/format";
import { devis } from "../prix";
import type { ProduitEtabli } from "../produit";

const jours = { minDays: 1, maxDays: 1 };
const produit: ProduitEtabli = {
  id: "p", slug: "p", nom: "T-shirt", objet: "tshirt", priceCents: 1000, stock: 5, couleurs: ["blanc"], tailles: [], cases: [], surfaces: [{ label: "", widthMm: 300, heightMm: 400 }], texteMax: 24, photos: true, photoCents: 70,
  techniques: { impression: { cents: 500, ...jours }, broderie: { cents: 900, ...jours, areaCm2: 1000, colors: 9, areaCents: 1, colorCents: 1 }, tressage: null },
};
type Calques = CreationClient["devant"]["calques"];
const face = (broderie: boolean, ...calques: Calques) => ({ broderie, calques });
const creation = (devant: CreationClient["devant"], dos = face(false)): CreationClient => ({ couleur: "blanc", tressage: null, devant, dos });
const design: Calques[number] = { type: "univers", design: "manga-regards", textes: ["MIORA", ""], taille: 80, x: 50, y: 50 };
const photo: Calques[number] = { type: "photo", source: "perso-00000000-0000-4000-8000-000000000001.png", decoupe: "libre", taille: 40, x: 50, y: 50 };
const coeur: Calques[number] = { type: "forme", forme: "coeur", couleur: "#f0378f", taille: 20, x: 50, y: 50 };

describe("prix d'un design « univers »", () => {
  it("coûte une impression, sans supplément de photo", () => {
    expect(devis(produit, creation(face(false, design, design)), "")).toMatchObject({ unitaireCents: 1500, lignes: [{ cle: "objet" }, { cle: "impression", photo: false }], fil: {} });
    expect(devis(produit, creation(face(false, design, photo)), "").unitaireCents).toBe(1500);
  });
  it("sur une face brodée, s'ajoute à la broderie du reste, sans compter dans le fil", () => {
    const seul = devis(produit, creation(face(true, coeur)), "");
    const deux = devis(produit, creation(face(true, design, coeur)), "");
    expect(deux.fil).toEqual(seul.fil);
    expect(deux.unitaireCents).toBe(seul.unitaireCents + 500);
    expect(deux.lignes).toContainEqual({ cle: "impression", photo: false, cents: 500 });
    expect(devis(produit, creation(face(true, design)), "").unitaireCents).toBe(1500);
  });
  it("garde « Photo imprimée » à une face brodée qui n'imprime que des photos", () => {
    expect(devis(produit, creation(face(true, photo, coeur)), "").lignes).toContainEqual({ cle: "impression", photo: true, cents: 500 });
  });
});
