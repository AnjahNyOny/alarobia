import { describe, expect, it } from "vitest";
import { describeDesign, readOrderDesign } from "@/lib/customization";
import type { CreationClient } from "@/lib/creations/format";
import { itemFile, listItemFiles } from "@/lib/order-files";
import { decrireArticle, figerCreation, lireCreationCommandee } from "../commande";
import { phrasesResume, resumer, techniqueDe } from "../resume";

const fichier = (n: number) => `perso-00000000-0000-4000-8000-${String(n).padStart(12, "0")}.png`;
const texte = (mot: string) => ({ type: "texte" as const, texte: mot, police: "groovy" as const, couleur: "#ff5a36", taille: 30, x: 50, y: 50, contour: "#ffffff", epaisseur: 12 });
const photo = (n: number) => ({ type: "photo" as const, source: fichier(n), decoupe: "coeur" as const, taille: 60, x: 50, y: 50 });
const coeur = { type: "forme" as const, forme: "coeur" as const, couleur: "#f0378f", taille: 20, x: 20, y: 20 };
const zebu = { type: "dessin" as const, dessin: "zebu" as const, taille: 40, x: 50, y: 70 };
const vide = { calques: [], broderie: false };
const creation = (plus: Partial<CreationClient>): CreationClient => ({ couleur: "blanc", tressage: null, devant: vide, dos: vide, ...plus });

const complete = creation({ tressage: "rose", devant: { calques: [texte("Anjah"), photo(1)], broderie: true }, dos: { calques: [coeur, zebu, photo(2)], broderie: false } });
const figee = figerCreation({
  template: "tshirt",
  creation: complete,
  surface: { widthMm: 300, heightMm: 410 },
  fil: { devant: { cm2: 82, couleurs: 2 } },
  print: fichier(3),
  printBack: fichier(4),
  previewBack: fichier(5),
});

describe("copie figée d'une création", () => {
  it("se relit à l'identique", () => {
    expect(lireCreationCommandee(figee)).toEqual({
      template: "tshirt",
      creation: complete,
      surface: { widthMm: 300, heightMm: 410 },
      fil: { devant: { cm2: 82, couleurs: 2 } },
      printFront: fichier(3),
      printBack: fichier(4),
      previewBack: fichier(5),
    });
  });

  it("range au dos le fichier d'une création dessinée seulement au dos", () => {
    const dos = figerCreation({ template: "tshirt", creation: creation({ dos: { calques: [coeur], broderie: false } }), surface: null, fil: {}, print: fichier(3), printBack: null, previewBack: null });
    expect(lireCreationCommandee(dos)).toMatchObject({ printFront: null, printBack: fichier(3), surface: null });
  });

  it("n'a pas de fichier d'impression pour un objet seulement tressé", () => {
    const tresse = figerCreation({ template: "mug", creation: creation({ tressage: "bleu" }), surface: null, fil: {}, print: null, printBack: null, previewBack: null });
    expect(lireCreationCommandee(tresse)).toMatchObject({ printFront: null, printBack: null, creation: { tressage: "bleu" } });
    expect(listItemFiles({ printUrl: null, customization: tresse })).toEqual([]);
  });

  it("ne confond pas les deux formats", () => {
    const ancienne = JSON.stringify({ template: "mug", color: "blanc", text: "Anjah" });
    expect(lireCreationCommandee(ancienne)).toBeNull();
    expect(readOrderDesign(figee)).toBeNull();
    expect(describeDesign(figee)).toBeNull();
    expect(decrireArticle(ancienne)).toMatchObject({ texts: ["Anjah"] });
    expect(decrireArticle(figee)).toMatchObject({ format: 2, textes: ["Anjah"] });
  });

  it("rend null pour une copie illisible, sans lever", () => {
    for (const brut of [null, "", "{cassé", "null", '{"format":2}', '{"format":2,"template":"tshirt","couleur":"blanc"}']) expect(lireCreationCommandee(brut), String(brut)).toBeNull();
  });

  it("écarte un nom de fichier qui n'est pas celui d'un envoi", () => {
    const brut = JSON.stringify({ ...JSON.parse(figee), printFront: "../.env" });
    expect(lireCreationCommandee(brut)?.printFront).toBeNull();
  });
});

describe("fichiers d'une création commandée", () => {
  const item = { printUrl: `/uploads/${fichier(3)}`, customization: figee };
  it("propose l'impression de chaque face et chaque photo", () => {
    expect(listItemFiles(item)).toEqual([
      { kind: "print-front", side: "front" },
      { kind: "print-back", side: "back" },
      { kind: "image-0", side: "front", index: 1 },
      { kind: "image-1", side: "back", index: 2 },
    ]);
    expect([itemFile(item, "print"), itemFile(item, "print-front"), itemFile(item, "print-back"), itemFile(item, "image-0"), itemFile(item, "image-1"), itemFile(item, "image-2")]).toEqual([fichier(3), fichier(3), fichier(4), fichier(1), fichier(2), null]);
  });
});

describe("résumé d'une création", () => {
  it("compte faces, techniques, textes, photos et dessins", () => {
    expect(resumer(complete)).toEqual({ format: 2, faces: { devant: "mixte", dos: "impression" }, tressage: "rose", textes: ["Anjah"], photos: 2, dessins: 2, univers: [] });
  });

  it("une face brodée qui ne porte qu'une photo est imprimée", () => {
    expect(techniqueDe({ calques: [photo(1)], broderie: true })).toBe("impression");
    expect(techniqueDe({ calques: [coeur], broderie: true })).toBe("broderie");
    expect(techniqueDe({ calques: [], broderie: true })).toBeNull();
  });

  it("s'écrit dans l'ordre : faces, tressage, textes, photos, dessins", () => {
    const t = (cle: string, valeurs?: Record<string, string | number>) => (valeurs ? `${cle}(${Object.values(valeurs).join()})` : cle);
    expect(phrasesResume(t, resumer(complete))).toEqual(["devant.mixte", "dos.impression", "tressage.rose", "texte(Anjah)", "photos(2)", "dessins(2)"]);
    expect(phrasesResume(t, resumer(creation({ tressage: "bleu" })))).toEqual(["tressage.bleu"]);
  });
});

it("relit une commande dont le design a changé depuis : les textes payés restent tels quels", () => {
  const univers = { type: "univers" as const, design: "anime-heroine" as const, textes: ["UN PRÉNOM BEAUCOUP PLUS LONG", "B", "C"], taille: 90, x: 50, y: 50 };
  const copie = figerCreation({ template: "tshirt", creation: creation({ devant: { calques: [univers], broderie: false } }), surface: null, fil: {}, print: fichier(3), printBack: null, previewBack: null });
  expect(lireCreationCommandee(copie)?.creation.devant.calques).toEqual([univers]);
});
