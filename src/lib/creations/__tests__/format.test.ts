import { describe, expect, it } from "vitest";
import { FORMAT_CREATION, facePourMoteur, lireCreation, MAX_CALQUES, nombreDePhotos, techniquesEmployees, type ReglagesCreation } from "../format";

const PHOTO = "perso-0a1b2c3d-1111-4222-8333-444455556666.webp";
const texte = (mot: string) => ({ type: "texte", texte: mot, police: "festival", couleur: "#F0378F", taille: 44, x: 50, y: 66 });
const photo = { type: "photo", source: PHOTO, decoupe: "fleur", taille: 78, x: 50, y: 42 };
const vide = { calques: [], broderie: false };
const creation = (plus: object = {}) => ({ couleur: "lilas", devant: { calques: [photo, texte("Miora")] }, dos: vide, ...plus });
const TOUT: ReglagesCreation = { techniques: { impression: {}, broderie: {}, tressage: {} }, texteMax: 40, photos: true };
const lire = (brut: unknown, reglages = TOUT) => lireCreation(brut, reglages);

describe("lireCreation", () => {
  it("accepte une création, complète les valeurs absentes et se relit à l'identique", () => {
    const lue = lire(creation());
    expect(lue).toMatchObject({ ok: true, creation: { couleur: "lilas", tressage: null, devant: { broderie: false } } });
    if (lue.ok) expect(lire(JSON.parse(JSON.stringify(lue.creation)))).toEqual(lue);
    expect(FORMAT_CREATION).toBe(2);
  });

  it("refuse une adresse à la place d'un fichier du serveur, une police, une couleur ou une place inconnues", () => {
    for (const calque of [{ ...photo, source: "https://exemple.org/a.png" }, { ...photo, source: "../secret" }, { ...texte("A"), police: "comic" }, { ...texte("A"), couleur: "red" }, { ...texte("A"), x: 9_999 }])
      expect(lire(creation({ devant: { calques: [calque] } }))).toEqual({ ok: false, erreur: "illisible" });
    expect(lire(creation({ couleur: "toString" }))).toEqual({ ok: false, erreur: "illisible" });
    expect(lire(creation({ devant: { calques: Array.from({ length: MAX_CALQUES + 1 }, () => texte("A")) } }))).toEqual({ ok: false, erreur: "illisible" });
    expect(lire(null)).toEqual({ ok: false, erreur: "illisible" });
  });

  it("retire les textes vides : une création sans rien d'autre est vide, sauf tressée", () => {
    const rien = creation({ devant: { calques: [texte("  \u200b ")] } });
    expect(lire(rien)).toEqual({ ok: false, erreur: "vide" });
    expect(lire({ ...rien, tressage: "rose" })).toMatchObject({ ok: true, creation: { devant: { calques: [] } } });
  });

  it("applique les réglages du produit", () => {
    expect(lire(creation(), { ...TOUT, texteMax: 0 })).toEqual({ ok: false, erreur: "texte" });
    expect(lire(creation(), { ...TOUT, texteMax: 4 })).toEqual({ ok: false, erreur: "texteTropLong" });
    expect(lire(creation(), { ...TOUT, photos: false })).toEqual({ ok: false, erreur: "photo" });
    expect(lire(creation({ tressage: "bleu" }), { ...TOUT, techniques: { ...TOUT.techniques, tressage: null } })).toEqual({ ok: false, erreur: "technique" });
    expect(lire(creation({ devant: { calques: [1, 2, 3, 4, 5, 6].map((n) => texte(`T${n}`)) } }))).toEqual({ ok: false, erreur: "tropDeTextes" });
  });
});

it("une photo sur une face brodée reste imprimée", () => {
  const employees = (devant: object, plus: object = {}) => {
    const lue = lire(creation({ devant, ...plus }));
    return lue.ok ? techniquesEmployees(lue.creation) : lue.erreur;
  };
  expect(employees({ calques: [texte("A")], broderie: true })).toEqual(["broderie"]);
  expect(employees({ calques: [texte("A"), photo], broderie: true })).toEqual(["impression", "broderie"]);
  expect(employees({ calques: [photo], broderie: true })).toEqual(["impression"]);
  expect(employees({ calques: [] }, { tressage: "feu" })).toEqual(["tressage"]);
});

it("facePourMoteur donne l'adresse des photos et le tressage de l'objet", () => {
  const lue = lire(creation({ tressage: "rose" }));
  if (!lue.ok) throw new Error(lue.erreur);
  expect(nombreDePhotos(lue.creation)).toBe(1);
  const face = facePourMoteur(lue.creation, "devant", (f) => `/uploads/${f}`);
  expect(face).toMatchObject({ tressage: "rose", calques: [{ source: `/uploads/${PHOTO}` }, { texte: "Miora" }] });
});
