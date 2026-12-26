import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "@/test/database";
import { bilanClient, listerClients } from "../clients";
import type { Db } from "../db";

const commande = (o: { status?: string; paymentMethod?: string; paymentReference?: string | null; totalCents?: number } = {}) => ({ status: "DELIVERED", paymentMethod: "MVOLA", paymentReference: null, totalCents: 1_000_00, ...o });

describe("bilanClient", () => {
  it("additionne ce qui est payé, et la moyenne ne compte que les commandes payées", () => {
    const b = bilanClient([commande({ totalCents: 2_000_00 }), commande({ status: "PAID" }), commande({ status: "CANCELLED", totalCents: 9_000_00 }), commande({ status: "REFUNDED", totalCents: 9_000_00 })]);
    expect(b).toEqual({ paye: 3_000_00, moyenne: 1_500_00, commandes: 4, reste: null });
  });
  it("ne compte pas comme payée une commande à la livraison en route : l'argent est à recevoir", () => {
    const b = bilanClient([commande({ totalCents: 18_000_00, paymentMethod: "COD" }), commande({ status: "SHIPPED", paymentMethod: "COD", totalCents: 80_000_00 }), commande({ status: "PENDING", paymentMethod: "COD", totalCents: 2_000_00 })]);
    expect(b).toMatchObject({ paye: 18_000_00, reste: { type: "recevoir", montant: 82_000_00 } });
  });
  it("signale d'abord le paiement à vérifier, puis celui qui manque, puis la livraison", () => {
    const [verifier, attendre, recevoir] = [commande({ status: "PENDING", paymentReference: "AB12" }), commande({ status: "PENDING" }), commande({ status: "PENDING", paymentMethod: "COD" })];
    expect(bilanClient([recevoir, attendre, verifier]).reste).toEqual({ type: "verifier" });
    expect(bilanClient([recevoir, attendre]).reste).toEqual({ type: "attendre" });
  });
  it("sans commande : zéro, et pas de moyenne", () => {
    expect(bilanClient([])).toEqual({ paye: 0, moyenne: null, commandes: 0, reste: null });
  });
});

describe("listerClients", () => {
  let database: ReturnType<typeof createTestDatabase>;
  let db: Db;
  let n = 0;
  const jour = (d: number) => new Date(Date.UTC(2026, 11, d, 9));
  const client = (name: string, inscrit: number, { city, role }: { city?: string; role?: string } = {}) =>
    db.user.create({
      data: {
        name, email: `${name.toLowerCase()}@exemple.mg`, passwordHash: "x", createdAt: jour(inscrit), role,
        address: city ? { create: { fullName: name, line1: "Lot 1", city, phone: "034 00 000 00" } } : undefined,
      },
    });
  const passer = (userId: string, le: number, { city = "Toamasina", gift = false, objets = ["Tasse"] } = {}) =>
    db.order.create({
      data: {
        number: `AL ${++n}`, userId, createdAt: jour(le), email: "", paymentMethod: "MVOLA", shippingZone: "Z", subtotalCents: 1, shippingCents: 0, totalCents: 1, fullName: "x", line1: "x", phone: "034 00 000 00", city, gift,
        items: { create: objets.map((name) => ({ name, priceCents: 1, quantity: 1, imageUrl: `/${name}.jpg` })) },
      },
    });
  const noms = async (o: { q?: string; page?: number; parPage?: number } = {}) => (await listerClients(db, { q: "", page: 1, parPage: 15, ...o })).clients.map((c) => c.name);

  beforeAll(async () => {
    database = createTestDatabase("clients");
    db = database.db;
    const [ancien, recent, , cadeau] = await Promise.all([client("Ancien", 1, { city: "Antsirabe" }), client("Recent", 2), client("Jamais", 9), client("Cadeau", 3), client("Nouveau", 10), client("Patron", 11, { role: "ADMIN" })]);
    await passer(ancien.id, 4, { objets: ["A1"] });
    await passer(ancien.id, 5, { objets: ["A2", "A3"] });
    await passer(ancien.id, 6, { objets: ["A4"] });
    await passer(recent.id, 8);
    await passer(cadeau.id, 7, { gift: true, city: "Mahajanga" });
  }, 60_000);
  afterAll(() => database.drop());

  it("range par dernière commande, puis ceux qui n'ont pas commandé par date d'inscription", async () => {
    expect(await noms()).toEqual(["Recent", "Cadeau", "Ancien", "Nouveau", "Jamais"]);
  });
  it("garde cet ordre d'une page à l'autre, et ramène une page trop grande à la dernière", async () => {
    expect(await noms({ page: 1, parPage: 2 })).toEqual(["Recent", "Cadeau"]);
    expect(await noms({ page: 2, parPage: 2 })).toEqual(["Ancien", "Nouveau"]);
    expect(await noms({ page: 3, parPage: 2 })).toEqual(["Jamais"]);
    expect(await listerClients(db, { q: "", page: 9, parPage: 2 })).toMatchObject({ page: 3, pages: 3, total: 5, clients: [{ name: "Jamais" }] });
  });
  it("cherche par nom, ville ou e-mail sans tenir compte de la casse", async () => {
    expect(await noms({ q: "ANCIEN@" })).toEqual(["Ancien"]);
    expect(await noms({ q: "recen" })).toEqual(["Recent"]);
    expect(await noms({ q: "antsi" })).toEqual(["Ancien"]);
    expect(await noms({ q: "patron" })).toEqual([]);
  });
  it("sans adresse enregistrée, prend la ville de la dernière commande, jamais celle d'un cadeau", async () => {
    const { clients } = await listerClients(db, { q: "", page: 1, parPage: 15 });
    expect(Object.fromEntries(clients.map((c) => [c.name, c.ville]))).toEqual({ Recent: "Toamasina", Cadeau: null, Ancien: "Antsirabe", Nouveau: null, Jamais: null });
    expect(await noms({ q: "toamasina" })).toEqual(["Recent"]);
    expect(await noms({ q: "mahajanga" })).toEqual([]);
  });
  it("montre les trois derniers objets, les plus récents d'abord", async () => {
    const { clients } = await listerClients(db, { q: "ancien", page: 1, parPage: 15 });
    expect(clients[0].objets.map((o) => o.imageUrl)).toEqual(["/A4.jpg", "/A2.jpg", "/A3.jpg"]);
    expect(clients[0].bilan.commandes).toBe(3);
  });
});
