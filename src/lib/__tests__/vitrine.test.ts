import { describe, expect, it } from "vitest";
import { ligneProduit } from "@/test/produit";
import { montrable, montrableOuAutre, techniquesVendues, type Modele } from "../vitrine";

const JAUNE = "#FFC933";
const VERT = "#0E8F5B";
const NUIT = "#1F2547";
const royal: Modele = { objet: "casquette", creation: "royal", couleur: JAUNE };
const orchidee: Modele = { objet: "tote", creation: "orchidee", couleur: VERT };
const mesuree = { customEmbroidery: true, printAreas: [{ label: "", widthMm: 110, heightMm: 67 }] };

describe("montrable : la couleur", () => {
  it("garde celle du modèle si le produit la propose", () => {
    expect(montrable(ligneProduit("c", "cap", { customColors: "blanc,jaune" }), royal)).toMatchObject({ objet: "casquette", creation: "royal", couleur: JAUNE });
  });
  it("sinon montre l'objet blanc", () => {
    expect(montrable(ligneProduit("c", "cap"), royal)?.couleur).toBeUndefined();
  });
  it("le dit dans le lien quand L'établi ouvrirait sur une autre couleur", () => {
    expect(montrable(ligneProduit("t", "tshirt", { customColors: "indigo,blanc" }), { objet: "tshirt", creation: "dada" })?.couleur).toBe("#ffffff");
  });
  it("prend celle du produit s'il n'est ni dans la couleur du modèle ni en blanc", () => {
    expect(montrable(ligneProduit("c", "cap", { customColors: "rose" }), royal)?.couleur).toBe("#ffd0e4");
  });
  it("ne retient qu'une couleur en stock", () => {
    const cases = [{ id: "a", label: "", color: "blanc", stock: 3 }, { id: "b", label: "", color: "jaune", stock: 0 }];
    expect(montrable(ligneProduit("c", "cap", { variants: cases }), royal)?.couleur).toBeUndefined();
  });
  it("laisse sa couleur à un objet qui ne se teinte pas", () => {
    expect(montrable(ligneProduit("k", "keychain", { customColors: "vanille" }), { objet: "portecles", creation: "cle" })).toMatchObject({ couleur: undefined });
    expect(montrable(ligneProduit("m", "mug", { customColors: "charbon" }), { objet: "magique", creation: "tiako" })).toMatchObject({ couleur: undefined });
  });
  it("refuse un dessin que L'établi devrait recolorer : des lettres crème sur du blanc", () => {
    expect(montrable(ligneProduit("t", "totebag"), orchidee)).toBeNull();
    expect(montrable(ligneProduit("t", "totebag", { customColors: "blanc,vert" }), orchidee)?.couleur).toBe(VERT);
    expect(montrable(ligneProduit("p", "phonecase"), { objet: "coque", creation: "papillon", couleur: NUIT })).toBeNull();
  });
  it("garde le coussin jaune aux lettres roses, dessiné ainsi", () => {
    expect(montrable(ligneProduit("c", "cushion", { customColors: "blanc,jaune" }), { objet: "coussin", creation: "tiako", couleur: JAUNE })?.couleur).toBe(JAUNE);
  });
});

describe("montrable : la technique et le prix", () => {
  it("montre un dessin brodé imprimé, au prix de l'impression, tant que la broderie ne se vend pas", () => {
    expect(montrable(ligneProduit("c", "cap"), royal)).toMatchObject({ imprime: true, prixCents: 1_300_000 });
    // Ouverte par le vendeur, mais sans surface mesurée : L'établi ne la propose pas.
    expect(montrable(ligneProduit("c", "cap", { customEmbroidery: true }), royal)).toMatchObject({ imprime: true, prixCents: 1_300_000 });
  });
  it("le montre brodé, au prix de la broderie, dès qu'elle se vend", () => {
    const m = montrable(ligneProduit("c", "cap", mesuree), royal);
    expect(m).toMatchObject({ prixCents: 1_500_000 });
    expect(m?.imprime).toBeUndefined();
  });
  it("suit le barème du vendeur", () => {
    expect(montrable(ligneProduit("c", "cap", { ...mesuree, customEmbroideryCents: 800_000 }), royal)?.prixCents).toBe(1_800_000);
  });
  it("ne marque pas « imprimé » un dessin qui l'a toujours été", () => {
    expect(montrable(ligneProduit("t", "tshirt"), { objet: "tshirt", creation: "taxi" })?.imprime).toBeUndefined();
  });
  it("ne montre une création tressée que si le tressage est ouvert", () => {
    const tresse: Modele = { objet: "coussin", creation: "tresse" };
    expect(montrable(ligneProduit("c", "cushion"), tresse)).toBeNull();
    expect(montrable(ligneProduit("c", "cushion", { customWeaving: true }), tresse)).toMatchObject({ creation: "tresse", prixCents: 1_300_000 });
  });
  it("ne montre pas imprimé ce qui sortirait brodé", () => {
    expect(montrable(ligneProduit("c", "cap", { ...mesuree, customPrint: false }), { objet: "casquette", creation: "nom" })).toBeNull();
  });
  it("montre la photo d'exemple seulement si le produit en accepte", () => {
    const photo: Modele = { objet: "tasse", creation: "photo" };
    expect(montrable(ligneProduit("t", "mug"), photo)).toMatchObject({ creation: "photo", prixCents: 1_300_000 });
    expect(montrable(ligneProduit("t", "mug", { customTextMax: 0 }), photo)?.prixCents).toBe(1_300_000);
    expect(montrable(ligneProduit("t", "mug", { customImage: false }), photo)).toBeNull();
  });
  it("rien pour un texte que le produit refuse, ou un produit qui ne se personnalise pas", () => {
    expect(montrable(ligneProduit("t", "tshirt", { customTextMax: 5 }), { objet: "tshirt", creation: "taxi" })).toBeNull();
    expect(montrable(ligneProduit("t", "tshirt", { customPrint: false }), { objet: "tshirt", creation: "taxi" })).toBeNull();
    expect(montrable(ligneProduit("t", ""), { objet: "tshirt", creation: "taxi" })).toBeNull();
  });
});

describe("montrableOuAutre", () => {
  it("remplace ce que le produit ne peut pas donner, ou rend rien s'il n'y a pas de remplaçante", () => {
    expect(montrableOuAutre(ligneProduit("c", "cushion"), { objet: "coussin", creation: "tresse" })?.creation).toBe("tiako");
    expect(montrableOuAutre(ligneProduit("t", "totebag"), orchidee)).toMatchObject({ creation: "letchi", couleur: undefined });
    expect(montrableOuAutre(ligneProduit("t", "tshirt", { customTextMax: 0 }), { objet: "tshirt", creation: "taxi" })).toBeNull();
  });
});

describe("techniquesVendues", () => {
  it("ne compte que ce qui est réellement en vente", () => {
    expect(techniquesVendues([ligneProduit("t", "tshirt")])).toEqual({ autres: "aucune", broderieDes: null, tressage: false });
    expect(techniquesVendues([ligneProduit("c", "cap", { customEmbroidery: true })])).toMatchObject({ autres: "aucune" });
    expect(techniquesVendues([ligneProduit("c", "cap", { ...mesuree, stock: 0 })])).toMatchObject({ autres: "aucune" });
    expect(techniquesVendues([ligneProduit("c", "cap", mesuree)])).toMatchObject({ autres: "broderie", broderieDes: 500_000 });
    expect(techniquesVendues([ligneProduit("c", "cushion", { customWeaving: true })])).toMatchObject({ autres: "tressage", tressage: true });
  });
  it("donne la broderie la moins chère", () => {
    const deux = [ligneProduit("a", "cap", { ...mesuree, customEmbroideryCents: 900_000 }), ligneProduit("b", "tshirt", { ...mesuree, customEmbroideryCents: 700_000, customWeaving: true })];
    expect(techniquesVendues(deux)).toEqual({ autres: "deux", broderieDes: 700_000, tressage: true });
  });
});
