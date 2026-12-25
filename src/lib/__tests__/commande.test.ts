import { describe, expect, it } from "vitest";
import { adresseCourte, etapesDe, memeTelephone, momentDe, nomClient, telephoneClient } from "../commande";
import { GIFT_MESSAGE_MAX } from "../constants";
import { normaliserNumero, nouveauNumero } from "../order-number";
import { makeSchemas } from "../schemas";

const commande = { gift: false, senderName: "", senderPhone: "", fullName: "Miora Rasoa", phone: "034 12 345 67" };
const cadeau = { ...commande, gift: true, senderName: "Hery", senderPhone: "032 11 222 33" };

describe("qui a commandé", () => {
  it("la personne qui reçoit, sauf pour un cadeau", () => {
    expect([nomClient(commande), telephoneClient(commande)]).toEqual(["Miora Rasoa", "034 12 345 67"]);
    expect([nomClient(cadeau), telephoneClient(cadeau)]).toEqual(["Hery", "032 11 222 33"]);
  });
  it("seule la personne qui offre retrouve la commande d'un cadeau", () => {
    expect(memeTelephone(commande, "+261 34 12 345 67")).toBe(true);
    expect(memeTelephone(cadeau, "0321122233")).toBe(true);
    expect(memeTelephone(cadeau, "0341234567")).toBe(false);
    expect(memeTelephone({ ...commande, phone: "" }, "")).toBe(false);
  });
});

describe("adresseCourte", () => {
  it("garde tout ce que le client avait enregistré, sans redite", () => {
    expect(adresseCourte({ line1: "Lot II M 45", line2: "Portail bleu", district: "Analakely", city: "Antananarivo" })).toEqual({ quartier: "Analakely, Antananarivo", repere: "Lot II M 45, Portail bleu" });
    expect(adresseCourte({ line1: "", line2: null, district: "Toamasina", city: "Toamasina" })).toEqual({ quartier: "Toamasina", repere: "" });
  });
});

describe("etapesDe", () => {
  const le = (jour: number) => new Date(2026, 11, jour);
  const o = { status: "PENDING", paymentMethod: "MVOLA", paymentReference: null, createdAt: le(24), paidAt: null, readyAt: null, shippedAt: null, deliveredAt: null };
  const etats = (c: typeof o | object) => etapesDe({ ...o, ...c }).map((e) => e.etat);

  it("suit le paiement, la fabrication, la route et la remise", () => {
    expect(momentDe(o)).toBe("aPayer");
    expect(etats({})).toEqual(["enCours", "aVenir", "aVenir", "aVenir"]);
    expect(momentDe({ ...o, paymentReference: "X123" })).toBe("aVerifier");
    expect(etats({ status: "PAID" })).toEqual(["faite", "enCours", "aVenir", "aVenir"]);
    expect(momentDe({ ...o, status: "PAID", readyAt: le(28) })).toBe("prete");
    expect(etats({ status: "PAID", readyAt: le(28) })).toEqual(["faite", "faite", "enCours", "aVenir"]);
    expect(etats({ status: "SHIPPED" })).toEqual(["faite", "faite", "enCours", "aVenir"]);
    expect(etats({ status: "DELIVERED" })).toEqual(["faite", "faite", "faite", "faite"]);
  });
  it("à la livraison, la première étape est la commande et la fabrication commence aussitôt", () => {
    const especes = { ...o, paymentMethod: "COD" };
    expect(momentDe(especes)).toBe("fabrication");
    expect(etapesDe(especes)[0]).toEqual({ cle: "commande", etat: "faite", le: le(24) });
  });
  it("aucune étape pour une commande annulée ou remboursée", () => {
    expect(etats({ status: "CANCELLED" })).toEqual([]);
    expect(etats({ status: "REFUNDED" })).toEqual([]);
  });
});

describe("numéro de commande", () => {
  it("prend un autre numéro si le premier est pris, et renonce au bout de vingt", async () => {
    const tirages = [111111, 222222];
    expect(await nouveauNumero(async (n) => n === "AL-111111", () => tirages.shift()!)).toBe("AL-222222");
    await expect(nouveauNumero(async () => true)).rejects.toThrow();
  });
  it("se relit comme les gens l'écrivent", () => {
    for (const saisie of ["AL-482913", "al 482 913", "482913", " Al482913 "]) expect(normaliserNumero(saisie)).toBe("AL-482913");
    expect(normaliserNumero("AL-MFX3K2AB9")).toBe("AL-MFX3K2AB9");
    expect(normaliserNumero("AL-")).toBeNull();
    expect(normaliserNumero("")).toBeNull();
  });
});

describe("formulaire de la commande", () => {
  const { order } = makeSchemas((k) => k);
  const base = { fullName: "Miora", phone: "0341234567", district: "Analakely" };
  const erreurs = (o: object) => order.safeParse({ ...base, ...o }).error?.issues.map((i) => [i.path[0], i.message]);

  it("l'e-mail et le repère sont facultatifs", () => {
    expect(order.parse(base)).toMatchObject({ phone: "034 12 345 67", email: "", line2: "", gift: false });
    expect(order.parse({ ...base, email: " Miora@Exemple.mg " }).email).toBe("miora@exemple.mg");
    expect(erreurs({ email: "miora" })).toEqual([["email", "emailInvalid"]]);
  });
  it("un cadeau demande qui l'offre", () => {
    expect(erreurs({ gift: "on" })).toEqual([["senderName", "required"], ["senderPhone", "phoneInvalid"]]);
    expect(order.parse({ ...base, gift: "on", senderName: "Hery", senderPhone: "0321122233", giftAnonymous: "on" })).toMatchObject({ gift: true, senderPhone: "032 11 222 33", giftAnonymous: true, giftMessage: "", giftNoPrices: false });
  });
  it("le mot à écrire à la main garde ses lignes et tient sur la carte", () => {
    const cadeau = { gift: "on", senderName: "Hery", senderPhone: "0321122233", giftNoPrices: "on" };
    expect(order.parse({ ...base, ...cadeau, giftMessage: "  Tratry ny taona !\r\nHery  " })).toMatchObject({ giftMessage: "Tratry ny taona !\nHery", giftNoPrices: true });
    // Le navigateur compte un retour à la ligne pour un caractère et l'envoie en deux.
    const plein = `${"a".repeat(100)}\r\n${"b".repeat(GIFT_MESSAGE_MAX - 101)}`;
    expect(order.parse({ ...base, ...cadeau, giftMessage: plein }).giftMessage).toHaveLength(GIFT_MESSAGE_MAX);
    expect(erreurs({ ...cadeau, giftMessage: `${plein}c` })).toEqual([["giftMessage", "giftMessageLong"]]);
  });
  it("sans la case, les champs du cadeau sont ignorés", () => {
    expect(order.parse({ ...base, senderName: "Hery", senderPhone: "n'importe quoi", giftAnonymous: "on", giftMessage: "Bisous", giftNoPrices: "on" })).toMatchObject({ gift: false, senderName: "", senderPhone: "", giftAnonymous: false, giftMessage: "", giftNoPrices: false });
  });
});
