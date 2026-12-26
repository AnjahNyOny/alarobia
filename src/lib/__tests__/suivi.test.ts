import { describe, expect, it } from "vitest";
import { corpsMerci, formatDe, jourPromis, majuscule, nomDuTitre, pretVers } from "../suivi";

// Jeudi 24 décembre 2026, 23 h 30 à Antananarivo (20 h 30 UTC).
const jeudi = new Date("2026-12-24T20:30:00Z");
const o = { status: "PENDING", paymentMethod: "MVOLA", paymentReference: null, paymentDeclaredAt: null, readyAt: null, createdAt: jeudi, estimatedDelivery: new Date(2026, 11, 30) };

describe("jourPromis", () => {
  it("à payer : la date promise si l'argent part aujourd'hui, dimanche non compté", () => {
    expect(jourPromis(o, jeudi)).toEqual(new Date(2026, 11, 30));
    // Deux jours ouvrés de retard (samedi 26) : deux jours ouvrés de plus.
    expect(jourPromis(o, new Date("2026-12-26T08:00:00Z"))).toEqual(new Date(2027, 0, 1));
  });
  it("à vérifier : compte depuis le jour où le client a indiqué sa référence", () => {
    expect(jourPromis({ ...o, paymentReference: "PP1", paymentDeclaredAt: new Date("2026-12-25T08:00:00Z") }, new Date("2026-12-28T08:00:00Z"))).toEqual(new Date(2026, 11, 31));
  });
  it("payée ou à payer au livreur : la date promise à la commande, tant qu'elle n'est pas passée", () => {
    const especes = { ...o, paymentMethod: "COD" };
    expect(jourPromis(especes, new Date("2026-12-28T08:00:00Z"))).toEqual(new Date(2026, 11, 30));
    // 30 décembre à 23 h 30 à Madagascar : encore le jour promis.
    expect(jourPromis(especes, new Date("2026-12-30T20:30:00Z"))).toEqual(new Date(2026, 11, 30));
    expect(jourPromis(especes, new Date("2026-12-30T21:30:00Z"))).toBeNull();
    expect(jourPromis({ ...especes, estimatedDelivery: null }, jeudi)).toBeNull();
  });
});

describe("pretVers", () => {
  it("l'objet le plus long à faire, tant que la date n'est pas passée", () => {
    const items = [{ makeBy: new Date(2026, 11, 26) }, { makeBy: null }, { makeBy: new Date(2026, 11, 28) }];
    expect(pretVers(items, jeudi)).toEqual(new Date(2026, 11, 28));
    expect(pretVers(items, new Date("2026-12-29T08:00:00Z"))).toBeNull();
    expect(pretVers([{ makeBy: null }], jeudi)).toBeNull();
  });
});

describe("titre de la confirmation", () => {
  it("se passe du nom absent ou trop long pour une ligne", () => {
    expect(nomDuTitre("Miora")).toBe("Miora");
    expect(nomDuTitre("")).toBeNull();
    expect(nomDuTitre("A".repeat(25))).toBeNull();
  });
  it("garde la taille de la maquette pour un nom court, et réduit pour un nom long", () => {
    expect(corpsMerci(["Misaotra,", "Miora !"])).toEqual({ telephone: 18.4, ordinateur: 10.4 });
    const long = corpsMerci(["Misaotra,", "Andrianampoinimerina !"]);
    expect(long.telephone).toBeLessThan(18.4);
    expect(long.ordinateur).toBeLessThan(10.4);
  });
});

describe("formatDe", () => {
  it("lit le format d'une personnalisation figée", () => {
    expect(formatDe('{"format":2}')).toBe(2);
    expect(formatDe('{"color":"blanc"}')).toBeNull();
    expect(formatDe("illisible")).toBeNull();
    expect(formatDe(null)).toBeNull();
  });
});

it("majuscule", () => expect(majuscule("mercredi 30 décembre")).toBe("Mercredi 30 décembre"));
