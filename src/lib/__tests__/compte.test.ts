import { describe, expect, it } from "vitest";
import { corpsSalut, creationsDuClient, dateCommande, livraisonAVenir, prenomDe } from "../compte";

const dessin = (texte = "", couleur = "blanc") =>
  JSON.stringify({ side: "front", color: couleur, front: { texts: texte ? [{ id: "t", text: texte, font: "ronde", color: "indigo", size: 50, x: 50, y: 50, rotation: 0 }] : [], images: [{ id: "i", file: "perso-00000000-0000-4000-8000-000000000000.png", size: 50, x: 50, y: 50, rotation: 0 }] }, back: { texts: [], images: [] } });
const article = (id: string, plus: Partial<{ name: string; imageUrl: string | null; productId: string | null; customization: string | null }> = {}) => ({ id, name: "Tasse", imageUrl: `/uploads/${id}.jpg`, productId: "p1", customization: dessin(id), ...plus });

describe("creationsDuClient", () => {
  it("prend le premier texte pour titre, et le nom de l'objet dessous", () => {
    expect(creationsDuClient([{ items: [article("Miora")] }])).toEqual([{ id: "Miora", titre: "Miora", objet: "Tasse", image: "/uploads/Miora.jpg", detoure: false, productId: "p1" }]);
  });
  it("reconnaît une création de L'établi : son texte, et son aperçu détouré", () => {
    const texte = { type: "texte", texte: "Soa", police: "groovy", couleur: "#ff5a36", taille: 30, x: 50, y: 50 };
    const customization = JSON.stringify({ template: "mug", format: 2, couleur: "blanc", tressage: null, devant: { calques: [texte], broderie: false }, dos: { calques: [], broderie: false }, surface: null, fil: {}, printFront: null, printBack: null, previewBack: null });
    expect(creationsDuClient([{ items: [{ ...article("Miora"), customization }] }])[0]).toMatchObject({ titre: "Soa", detoure: true });
  });
  it("prend le nom de l'objet pour titre quand la création n'a pas de texte", () => {
    expect(creationsDuClient([{ items: [article("a", { customization: dessin() })] }])[0]).toMatchObject({ titre: "Tasse", objet: null });
  });
  it("laisse de côté les articles ordinaires et les personnalisations illisibles", () => {
    expect(creationsDuClient([{ items: [article("a", { customization: null }), article("b", { customization: "{" })] }])).toEqual([]);
  });
  it("garde l'ordre des commandes et une seule fois la même création", () => {
    const deuxFois = dessin("Soa");
    const commandes = [{ items: [article("recente", { customization: deuxFois })] }, { items: [article("ancienne", { customization: deuxFois }), article("autre")] }];
    expect(creationsDuClient(commandes).map((c) => c.id)).toEqual(["recente", "autre"]);
  });
  it("s'arrête à dix", () => {
    expect(creationsDuClient([{ items: Array.from({ length: 14 }, (_, i) => article(`n${i}`)) }])).toHaveLength(10);
  });
});

describe("livraisonAVenir", () => {
  const jeudi = new Date(2026, 11, 24, 18, 0);
  const commande = (status: string, estimatedDelivery: Date | null) => ({ status, estimatedDelivery });
  it("rend la date promise d'une commande expédiée, le jour même compris", () => {
    const mercredi = new Date(2026, 11, 30);
    expect(livraisonAVenir(commande("SHIPPED", mercredi), jeudi)).toEqual(mercredi);
    expect(livraisonAVenir(commande("SHIPPED", new Date(2026, 11, 24)), jeudi)).toEqual(new Date(2026, 11, 24));
  });
  it("ne rend rien si la date est passée ou absente", () => {
    expect(livraisonAVenir(commande("SHIPPED", new Date(2026, 11, 23)), jeudi)).toBeNull();
    expect(livraisonAVenir(commande("SHIPPED", null), jeudi)).toBeNull();
  });
  it("ne rend rien pour une commande qui n'est pas en route", () => {
    for (const status of ["PENDING", "PAID", "DELIVERED", "CANCELLED", "REFUNDED"]) expect(livraisonAVenir(commande(status, new Date(2026, 11, 30)), jeudi), status).toBeNull();
  });
});

describe("dateCommande", () => {
  const maintenant = new Date(2026, 11, 25);
  it("écrit le jour et le mois, sans l'année en cours", () => {
    expect(dateCommande(new Date("2026-11-12T10:00:00Z"), "fr", maintenant)).toBe("12 novembre");
    expect(dateCommande(new Date("2026-11-12T10:00:00Z"), "en", maintenant)).toBe("November 12");
    expect(dateCommande(new Date("2026-11-12T10:00:00Z"), "mg", maintenant)).toBe("12 Novambra");
  });
  it("ajoute l'année si elle est passée", () => {
    expect(dateCommande(new Date("2025-11-12T10:00:00Z"), "fr", maintenant)).toBe("12 novembre 2025");
  });
  it("compte le jour et l'année à Madagascar", () => {
    expect(dateCommande(new Date("2025-12-31T22:00:00Z"), "fr", maintenant)).toBe("1 janvier");
  });
});

describe("prenomDe", () => {
  it("garde le premier mot du nom", () => {
    expect(prenomDe("Miora Rasoa")).toBe("Miora");
    expect(prenomDe("  Soa\tRabe ")).toBe("Soa");
  });
});

describe("corpsSalut", () => {
  it("garde la taille de la maquette pour un prénom court", () => {
    expect(corpsSalut("Salut Miora.")).toEqual({ telephone: 15.4, ordinateur: 10.4 });
  });
  it("rétrécit quand un mot ne tiendrait pas sur la ligne, sans descendre sous un minimum lisible", () => {
    const long = corpsSalut("Salut Andrianampoinimerina.");
    expect(long.ordinateur).toBeLessThan(6);
    expect(long.telephone).toBeLessThan(11);
    const enorme = corpsSalut(`Salut ${"a".repeat(80)}.`);
    expect(enorme.ordinateur).toBeGreaterThanOrEqual(3.5);
    expect(enorme.telephone).toBeGreaterThanOrEqual(8);
  });
});
