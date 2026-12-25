import { describe, expect, it } from "vitest";
import { lettreEnregistree } from "../lettre";
import { issueSchema } from "../schemas";

const enregistree = { subject: "La gourde revient", body: "Bonjour,\n\nÀ mercredi !" };

describe("lettreEnregistree", () => {
  it("vrai pour le texte enregistré tel quel", () => {
    expect(lettreEnregistree(enregistree, enregistree)).toBe(true);
  });
  it("faux dès que l'objet ou le texte change, ou tant que rien n'est enregistré", () => {
    expect(lettreEnregistree({ ...enregistree, subject: "La gourde part" }, enregistree)).toBe(false);
    expect(lettreEnregistree({ ...enregistree, body: "Bonjour,\nÀ mercredi !" }, enregistree)).toBe(false);
    expect(lettreEnregistree({ subject: "", body: "" }, undefined)).toBe(false);
  });
  it("reconnaît une saisie que l'enregistrement a nettoyée", () => {
    const saisie = { subject: "  La  gourde revient ", body: "Bonjour,\r\n\r\nÀ mercredi !\n\n" };
    const nettoyee = issueSchema((k: string) => k).parse(saisie);
    expect(nettoyee).toEqual(enregistree);
    expect(lettreEnregistree(saisie, nettoyee)).toBe(true);
  });
});
