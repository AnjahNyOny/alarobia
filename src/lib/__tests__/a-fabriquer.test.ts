import type { Prisma } from "@prisma/client";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDatabase } from "@/test/database";
import { cocherArticle, compterAFabriquer, etatVendeur, GROUPES, jourCourt, parUrgence, rechercheCommandes, seFabrique, techniquesArticle, trierObjets, validerCommande } from "../a-fabriquer";
import { figerCreation } from "../etabli/commande";
import type { Db } from "../db";

/** Le travail de l'atelier, contre une vraie base : deux clics simultanés ne se prouvent pas autrement. */
let database: ReturnType<typeof createTestDatabase>;
let db: Db;

beforeAll(() => {
  database = createTestDatabase("atelier");
  db = database.db;
}, 60_000);
afterAll(() => database?.drop());
beforeEach(async () => {
  await db.order.deleteMany();
});

const texte = { type: "texte", texte: "Soa", police: "enseigne", couleur: "#111111", taille: 40, x: 50, y: 50 };
const face = (broderie: boolean, calques: unknown[]) => ({ broderie, calques });
type Technique = "impression" | "broderie" | "tressage" | "aucune";
const creation = (t: Technique) =>
  figerCreation({
    template: "cushion",
    creation: { couleur: "blanc", tressage: t === "tressage" ? "rose" : null, devant: face(t === "broderie", t === "impression" || t === "broderie" ? [texte] : []), dos: face(false, []) } as never,
    surface: null,
    fil: {},
    print: null,
    printBack: null,
    previewBack: null,
  });
const ANCIEN = JSON.stringify({ template: "mug", color: "blanc", text: "Anjah", font: "enseigne", ink: "indigo", textSize: 50, textY: 50, image: null });
const COULEUR_SEULE = JSON.stringify({ template: "mug", color: "blanc", text: "", image: null });

type Donnees = Partial<Prisma.OrderUncheckedCreateInput>;
let suite = 0;
const commande = (articles: { t?: Technique; brut?: string | null; quantity?: number; madeAt?: Date }[], data: Donnees = {}) =>
  db.order.create({
    data: {
      number: `AL-${++suite + 200_000}`,
      status: "PAID",
      paymentMethod: "MVOLA",
      email: "",
      shippingZone: "Antananarivo ville",
      subtotalCents: 1,
      shippingCents: 0,
      totalCents: 1,
      fullName: "Soa Nirina",
      phone: "034 22 418 30",
      line1: "",
      city: "",
      items: { create: articles.map(({ t, brut, quantity = 1, madeAt }, i) => ({ name: `Objet ${i}`, priceCents: 1, quantity, madeAt, customization: t ? creation(t) : (brut ?? null) })) },
      ...data,
    } as Prisma.OrderUncheckedCreateInput,
    include: { items: { orderBy: { name: "asc" } } },
  });
const relire = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { name: "asc" } } } });

describe("ce qui se fabrique", () => {
  it("reconnaît la technique d'une création, l'ancien format, et laisse le reste partir tel quel", () => {
    expect(techniquesArticle({ customization: creation("impression") })).toEqual(["impression"]);
    expect(techniquesArticle({ customization: creation("broderie") })).toEqual(["broderie"]);
    expect(techniquesArticle({ customization: creation("tressage") })).toEqual(["tressage"]);
    expect(techniquesArticle({ customization: ANCIEN })).toEqual(["impression"]);
    for (const customization of [null, creation("aucune"), COULEUR_SEULE, "{cassé"]) expect(seFabrique({ customization }), String(customization)).toBe(false);
  });
});

describe("cocherArticle", () => {
  it("coche un objet, puis le décoche", async () => {
    const o = await commande([{ t: "broderie" }]);
    expect(await cocherArticle(db, o.items[0].id, true)).toBe("ok");
    expect((await relire(o.id)).items[0].madeAt).toBeInstanceOf(Date);
    expect(await cocherArticle(db, o.items[0].id, false)).toBe("ok");
    expect((await relire(o.id)).items[0].madeAt).toBeNull();
  });
  it("décocher retire la validation de la commande", async () => {
    const o = await commande([{ t: "broderie", madeAt: new Date() }], { readyAt: new Date() });
    expect(await cocherArticle(db, o.items[0].id, false)).toBe("ok");
    expect((await relire(o.id)).readyAt).toBeNull();
  });
  it("cocher un objet déjà coché garde sa première date et la validation", async () => {
    const [hier, valide] = [new Date(Date.now() - 86_400_000), new Date()];
    const o = await commande([{ t: "broderie", madeAt: hier }], { readyAt: valide });
    expect(await cocherArticle(db, o.items[0].id, true)).toBe("ok");
    const lue = await relire(o.id);
    expect(lue.items[0].madeAt).toEqual(hier);
    expect(lue.readyAt).toEqual(valide);
  });
  it.each(["CANCELLED", "REFUNDED", "SHIPPED", "DELIVERED"])("refuse une commande %s", async (status) => {
    const o = await commande([{ t: "broderie" }], { status });
    expect(await cocherArticle(db, o.items[0].id, true)).toBe("partie");
    expect((await relire(o.id)).items[0].madeAt).toBeNull();
  });
  it("refuse une commande Mobile Money pas encore payée, accepte une commande à payer au livreur", async () => {
    const attendue = await commande([{ t: "broderie" }], { status: "PENDING" });
    const especes = await commande([{ t: "broderie" }], { status: "PENDING", paymentMethod: "COD" });
    expect(await cocherArticle(db, attendue.items[0].id, true)).toBe("partie");
    expect(await cocherArticle(db, especes.items[0].id, true)).toBe("ok");
  });
  it("ne connaît ni un objet disparu, ni un article vendu tel quel", async () => {
    const o = await commande([{ brut: null }]);
    expect(await cocherArticle(db, "inexistant", true)).toBe("introuvable");
    expect(await cocherArticle(db, o.items[0].id, true)).toBe("introuvable");
  });
  it("deux clics simultanés, cocher puis décocher : le dernier servi décide", async () => {
    const o = await commande([{ t: "broderie" }]);
    const id = o.items[0].id;
    // Une autre écriture tient la commande : les deux clics ont lu le même état et attendent leur tour.
    let relacher = () => {};
    const tenue = new Promise<void>((r) => (relacher = r));
    let prise = () => {};
    const verrou = new Promise<void>((r) => (prise = r));
    const autre = db.$transaction(async (tx) => {
      await tx.order.update({ where: { id: o.id }, data: { note: "tenue" } });
      prise();
      await tenue;
    });
    await verrou;
    const cocher = cocherArticle(db, id, true);
    await attendreBloquees(1);
    const decocher = cocherArticle(db, id, false);
    await attendreBloquees(2);
    relacher();
    await autre;
    expect(await Promise.all([cocher, decocher])).toEqual(["ok", "ok"]);
    expect((await relire(o.id)).items[0].madeAt).toBeNull();
  });
});

/** Attend que `n` requêtes de ce schéma soient arrêtées par un verrou. */
async function attendreBloquees(n: number) {
  for (let i = 0; i < 100; i++) {
    const [{ count }] = await db.$queryRawUnsafe<{ count: bigint }[]>(`SELECT count(*) FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE '%${database.schema}%'`);
    if (Number(count) >= n) return;
    await new Promise((r) => setTimeout(r, 20));
  }
  throw new Error(`Moins de ${n} requêtes en attente.`);
}

describe("validerCommande", () => {
  it("refuse tant qu'un objet manque, accepte quand tout est coché, puis se retire", async () => {
    const o = await commande([{ t: "broderie", madeAt: new Date() }, { t: "impression" }, { brut: null }]);
    expect(await validerCommande(db, o.id, true)).toBe("incomplete");
    expect((await relire(o.id)).readyAt).toBeNull();
    await cocherArticle(db, o.items[1].id, true);
    expect(await validerCommande(db, o.id, true)).toBe("ok");
    expect((await relire(o.id)).readyAt).toBeInstanceOf(Date);
    expect(await validerCommande(db, o.id, false)).toBe("ok");
    expect((await relire(o.id)).readyAt).toBeNull();
  });
  it.each(["CANCELLED", "SHIPPED"])("refuse une commande %s", async (status) => {
    const o = await commande([{ t: "broderie", madeAt: new Date() }], { status });
    expect(await validerCommande(db, o.id, true)).toBe("partie");
  });
  it("accepte une commande sans objet à fabriquer : il n'y a rien à cocher", async () => {
    const o = await commande([{ brut: null }, { t: "aucune" }]);
    expect(etatVendeur(o)).toBe("emballer");
    expect(await validerCommande(db, o.id, true)).toBe("ok");
  });
  it("ne connaît pas une commande disparue", async () => {
    expect(await validerCommande(db, "inexistante", true)).toBe("introuvable");
  });
  it("valider et décocher en même temps ne laisse jamais une commande validée avec un objet manquant", async () => {
    for (let i = 0; i < 8; i++) {
      const o = await commande([{ t: "broderie", madeAt: new Date() }]);
      await Promise.all([validerCommande(db, o.id, true), cocherArticle(db, o.items[0].id, false)]);
      const lue = await relire(o.id);
      expect(lue.items[0].madeAt).toBeNull();
      expect(lue.readyAt).toBeNull();
    }
  });
});

describe("compterAFabriquer", () => {
  it("compte les exemplaires qui restent, dans les commandes de l'atelier seulement", async () => {
    await commande([{ t: "impression", quantity: 10 }, { t: "broderie" }, { t: "broderie", madeAt: new Date() }, { t: "aucune" }, { brut: null }]);
    await commande([{ t: "tressage" }], { status: "PENDING", paymentMethod: "COD" });
    await commande([{ t: "broderie" }], { status: "PENDING" });
    await commande([{ t: "broderie" }], { status: "SHIPPED" });
    expect(await compterAFabriquer(db)).toBe(12);
  });
});

describe("la liste des commandes", () => {
  it("range chaque commande dans un seul groupe", async () => {
    const statuts: [string, string, string][] = [
      ["PENDING", "MVOLA", "paiement"],
      ["PENDING", "COD", "preparer"],
      ["PAID", "ORANGE_MONEY", "preparer"],
      ["SHIPPED", "MVOLA", "route"],
      ["DELIVERED", "COD", "finies"],
      ["CANCELLED", "MVOLA", "finies"],
      ["REFUNDED", "MVOLA", "finies"],
    ];
    const attendu: Record<string, string> = {};
    for (const [status, paymentMethod, groupe] of statuts) attendu[(await commande([{ brut: null }], { status, paymentMethod })).id] = groupe;
    const trouve: Record<string, string> = {};
    for (const [groupe, where] of Object.entries(GROUPES)) for (const { id } of await db.order.findMany({ where })) trouve[id] = trouve[id] ? `${trouve[id]}+${groupe}` : groupe;
    expect(trouve).toEqual(attendu);
  });

  it("retrouve une commande par son numéro, son client ou son téléphone", async () => {
    const o = await commande([{ brut: null }], { number: "AL-482913", email: "soa@example.com", gift: true, fullName: "Voahangy Rina", phone: "033 07 552 14", senderName: "Soa Nirina", senderPhone: "034 22 418 30" });
    await commande([{ brut: null }], { number: "AL-777000", fullName: "Zo", phone: "032 00 000 00" });
    for (const q of ["AL-482913", "al 482 913", "482913", "4829", "voahangy", "Nirina", "SOA@example", "033 07 552 14", "0342241830", "+261 34 22 418 30"]) {
      const lues = await db.order.findMany({ where: rechercheCommandes(q), select: { id: true } });
      expect(lues, q).toEqual([{ id: o.id }]);
    }
    expect(await db.order.count({ where: rechercheCommandes("  ") })).toBe(2);
    expect(await db.order.count({ where: rechercheCommandes("personne") })).toBe(0);
  });
});

describe("l'ordre du travail", () => {
  const jour = (n: number) => new Date(2026, 11, n);
  const objet = (id: string, le: number | null, plus: { fait?: boolean; maxDays?: number; numero?: string } = {}) => ({ id, aFinir: le === null ? null : jour(le), fait: false, maxDays: 1, numero: "AL-1", ...plus });

  it("trie par échéance puis commande, les objets faits à la fin, ceux sans date après les autres", () => {
    const objets = [objet("sansDate", null), objet("fait", 20, { fait: true }), objet("b2", 28, { numero: "AL-2" }), objet("a", 26), objet("b1", 28)];
    expect(trierObjets(objets).map((o) => o.id)).toEqual(["a", "b1", "b2", "sansDate", "fait"]);
  });
  it("commence par l'échéance la plus proche, puis par la fabrication la plus longue", () => {
    const objets = [objet("sansDate", null, { maxDays: 9 }), objet("court", 26), objet("long", 26, { maxDays: 3 }), objet("tard", 28, { maxDays: 9 })];
    expect(parUrgence(objets).map((o) => o.id)).toEqual(["long", "court", "tard", "sansDate"]);
  });
  it("dit un jour du mois en cours sans son mois, un autre en entier", () => {
    const jeudi = jour(24);
    expect(jourCourt(jour(24), jeudi, "fr")).toEqual({ proche: "aujourdhui", jour: "jeudi 24" });
    expect(jourCourt(jour(25), jeudi, "fr").proche).toBe("demain");
    expect(jourCourt(jour(23), jeudi, "fr").proche).toBe("hier");
    expect(jourCourt(new Date(2026, 11, 30, 12), jeudi, "fr")).toEqual({ proche: null, jour: "mercredi 30" });
    expect(jourCourt(jour(30), jeudi, "mg").jour).toBe("Alarobia 30");
    expect(jourCourt(jour(30), jeudi, "en").jour).toBe("Wednesday 30");
    expect(jourCourt(new Date(2027, 0, 2), jeudi, "fr").jour).toBe("samedi 2 janvier");
    expect(jourCourt(new Date(2027, 0, 30), jeudi, "fr").jour).toBe("samedi 30 janvier");
    expect(jourCourt(new Date(2026, 10, 24), jeudi, "fr").jour).toBe("mardi 24 novembre");
  });
});
