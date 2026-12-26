import { describe, expect, it } from "vitest";
import { livraisons, tailleTitre } from "../fiche";

const jeudi = new Date(2026, 11, 24, 15, 30); // jeudi 24 décembre 2026
const zones = [
  { id: "ville", name: "Antananarivo ville", nameEn: "Antananarivo city", nameMg: "", priceCents: 300_000, minDays: 1, maxDays: 2 },
  { id: "loin", name: "Autres localités", nameEn: "Other places", nameMg: "Toerana hafa", priceCents: 1_500_000, minDays: 5, maxDays: 8 },
];
const reglages = { aujourdhui: jeudi, prixCents: 1_800_000, seuilCents: 15_000_000, currency: "MGA", locale: "fr" };

describe("livraisons", () => {
  it("donne le jour le plus tardif et le prix de chaque zone, dans l'ordre reçu", () => {
    expect(livraisons(zones, reglages)).toEqual([
      { id: "ville", nom: "Antananarivo ville", jour: "samedi 26 décembre", prix: "3\u00a0000\u00a0Ar" },
      { id: "loin", nom: "Autres localités", jour: "samedi 2 janvier", prix: "15\u00a0000\u00a0Ar" },
    ]);
  });
  it("offre la livraison à partir du seuil, jamais avec un seuil nul", () => {
    expect(livraisons(zones, { ...reglages, prixCents: 15_000_000 }).map((z) => z.prix)).toEqual([null, null]);
    expect(livraisons(zones, { ...reglages, prixCents: 15_000_000, seuilCents: 0 })[0].prix).toBe("3\u00a0000\u00a0Ar");
  });
  it("offre une zone dont le tarif est nul", () => {
    expect(livraisons([{ ...zones[0], priceCents: 0 }], reglages)[0].prix).toBeNull();
  });
  it("écrit le nom et le jour dans la langue, avec le français pour un nom absent", () => {
    const [ville, loin] = livraisons(zones, { ...reglages, locale: "mg" });
    expect([ville.nom, ville.jour, loin.nom]).toEqual(["Antananarivo ville", "Sabotsy 26 Desambra", "Toerana hafa"]);
  });
});

describe("tailleTitre", () => {
  it("garde la taille de la maquette pour un nom court", () => {
    expect(tailleTitre("Café d’Itasy en grains")).toEqual({ ordinateur: 7.2, telephone: 14.3 });
  });
  it("réduit un nom long, puis très long", () => {
    const long = tailleTitre("Café en grains des Hautes Terres");
    const tresLong = tailleTitre("Grand panier tressé à la main par les artisanes des Hautes Terres");
    expect(long.ordinateur).toBeLessThan(7.2);
    expect(tresLong.ordinateur).toBeLessThan(long.ordinateur);
    expect(tresLong.telephone).toBeLessThan(long.telephone);
  });
  it("réduit un nom court dont un mot ne tiendrait pas dans la colonne", () => {
    expect(tailleTitre("Extraordinairement").telephone).toBeLessThan(14.3);
  });
});
