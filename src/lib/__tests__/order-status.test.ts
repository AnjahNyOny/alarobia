import type { Prisma } from "@prisma/client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "@/test/database";
import { cocherArticle } from "../a-fabriquer";
import type { Db } from "../db";
import { figerCreation } from "../etabli/commande";
import { avancer, repriseDuStock, type Geste } from "../order-status";

/*
 * Les gestes de la page d'une commande, contre une vraie base : chacun part d'un état précis, se refuse ailleurs, ne rend
 * le stock qu'une fois et n'écrit au client que quand la commande avance.
 */
let database: ReturnType<typeof createTestDatabase>;
let db: Db;
let categoryId: string;
let n = 0;

beforeAll(async () => {
  database = createTestDatabase("order_status");
  db = database.db;
  categoryId = (await db.category.create({ data: { name: "Cuisine", slug: "cuisine" } })).id;
}, 60_000);

afterAll(() => database?.drop());

const product = (stock: number) => {
  const sku = `P-${n++}`;
  return db.product.create({ data: { name: sku, slug: sku.toLowerCase(), sku, description: "", priceCents: 1_000_000, stock, categoryId } });
};

const face = (calques: unknown[]) => ({ broderie: false, calques });
const PERSO = figerCreation({
  template: "cushion",
  creation: { couleur: "blanc", tressage: null, devant: face([{ type: "texte", texte: "Soa", police: "enseigne", couleur: "#111111", taille: 40, x: 50, y: 50 }]), dos: face([]) } as never,
  surface: null,
  fil: {},
  print: null,
  printBack: null,
  previewBack: null,
});
const HIER = new Date("2026-12-24T06:00:00Z");

type Donnees = Partial<Prisma.OrderUncheckedCreateInput>;
type Article = Partial<Prisma.OrderItemUncheckedCreateWithoutOrderInput> & { productId?: string };
const commander = (status: string, articles: Article[] = [], data: Donnees = {}) =>
  db.order.create({
    data: {
      number: `T-${n++}`, email: "c@x.mg", status, paymentMethod: "MVOLA", shippingZone: "Tana",
      subtotalCents: 1, shippingCents: 0, totalCents: 1, fullName: "Rado", line1: "1 rue", city: "Tana", phone: "0340000000",
      ...data,
      items: { create: articles.map((a) => ({ quantity: 1, name: "x", priceCents: 1, ...a })) },
    },
  });

const lire = (id: string) => db.order.findUniqueOrThrow({ where: { id }, include: { items: { orderBy: { id: "asc" } } } });
const stockOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;
const especes = { paymentMethod: "COD" };

describe("d'où part chaque geste", () => {
  const STATUTS = ["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"];
  const attendu: Record<Geste, Record<string, string>> = {
    payer: { PENDING: "PAID" },
    envoyer: { PAID: "SHIPPED" },
    livrer: { SHIPPED: "DELIVERED" },
    annuler: { PENDING: "CANCELLED", PAID: "CANCELLED" },
    retour: { SHIPPED: "CANCELLED", DELIVERED: "CANCELLED" },
    rembourser: { CANCELLED: "REFUNDED" },
    pasPayee: { PAID: "PENDING" },
    pasPartie: { SHIPPED: "PAID" },
    pasLivree: { DELIVERED: "SHIPPED" },
    pasRemboursee: { REFUNDED: "CANCELLED" },
  };

  it.each(Object.keys(attendu) as Geste[])("%s : refusé partout ailleurs, sans rien changer", async (geste) => {
    for (const status of STATUTS) {
      const { id } = await commander(status, [], { paidAt: status === "PENDING" ? null : HIER });
      const vers = attendu[geste][status];
      expect(await avancer(db, id, geste), `${geste} depuis ${status}`).toBe(vers ? "ok" : "changed");
      expect((await lire(id)).status).toBe(vers ?? status);
    }
  });

  it("une commande payée au livreur part sans être payée, et ne passe jamais par « payée »", async () => {
    const { id } = await commander("PENDING", [], especes);
    expect(await avancer(db, id, "payer")).toBe("changed");
    expect(await avancer(db, id, "envoyer")).toBe("ok");
    expect((await lire(id)).status).toBe("SHIPPED");
  });

  it("une commande Mobile Money pas encore payée ne part pas", async () => {
    const { id } = await commander("PENDING");
    expect(await avancer(db, id, "envoyer")).toBe("changed");
  });

  it("commande inexistante", async () => {
    expect(await avancer(db, "inexistante", "annuler")).toBe("notFound");
  });

  it("une annulée jamais payée ne se rembourse pas : le client recevrait un message faux", async () => {
    const { id } = await commander("CANCELLED");
    expect(await avancer(db, id, "rembourser")).toBe("changed");
    expect((await lire(id)).status).toBe("CANCELLED");
  });
});

describe("envoyer", () => {
  it("demande que tout soit coché et validé quand il y a quelque chose à fabriquer", async () => {
    const { id } = await commander("PAID", [{ customization: PERSO, madeAt: HIER }]);
    expect(await avancer(db, id, "envoyer")).toBe("notReady");
    await db.order.update({ where: { id }, data: { readyAt: HIER } });
    expect(await avancer(db, id, "envoyer", { trackingNumber: "COLIS-1" })).toBe("ok");
    const apres = await lire(id);
    expect([apres.status, apres.trackingNumber, apres.shippedAt !== null]).toEqual(["SHIPPED", "COLIS-1", true]);
  });

  it("le numéro de suivi survit aux gestes suivants", async () => {
    const { id } = await commander("SHIPPED", [], { trackingNumber: "TR-9" });
    await avancer(db, id, "livrer");
    expect((await lire(id)).trackingNumber).toBe("TR-9");
  });
});

describe("annuler et retour : le stock", () => {
  it("un objet coché porte un nom, il ne retourne pas en stock ; les autres oui", async () => {
    const [fait, aFaire, simple] = [await product(10), await product(10), await product(10)];
    const { id } = await commander("PAID", [
      { productId: fait.id, customization: PERSO, madeAt: HIER },
      { productId: aFaire.id, customization: PERSO },
      { productId: simple.id, quantity: 3 },
    ]);
    expect(await avancer(db, id, "annuler")).toBe("ok");
    expect([await stockOf(fait.id), await stockOf(aFaire.id), await stockOf(simple.id)]).toEqual([10, 11, 13]);
  });

  it("un colis revenu : l'objet au nom du client ne se revend pas, même jamais coché", async () => {
    for (const status of ["SHIPPED", "DELIVERED"]) {
      const [perso, simple] = [await product(10), await product(10)];
      const { id } = await commander(status, [{ productId: perso.id, customization: PERSO }, { productId: simple.id }]);
      expect(await avancer(db, id, "retour")).toBe("ok");
      expect([await stockOf(perso.id), await stockOf(simple.id)], status).toEqual([10, 11]);
    }
  });

  it("rend le stock à la taille et au produit", async () => {
    const p = await product(7);
    const m = await db.productVariant.create({ data: { productId: p.id, label: "M", stock: 5, position: 0 } });
    const { id } = await commander("PAID", [{ productId: p.id, variantId: m.id, quantity: 3 }]);
    await avancer(db, id, "annuler");
    expect([(await db.productVariant.findUniqueOrThrow({ where: { id: m.id } })).stock, await stockOf(p.id)]).toEqual([8, 10]);
  });

  it("une seule fois : deux clics simultanés, puis rembourser et revenir", async () => {
    const p = await product(10);
    const { id } = await commander("PAID", [{ productId: p.id, quantity: 2 }], { paidAt: HIER });
    const issues = await Promise.all([avancer(db, id, "annuler"), avancer(db, id, "annuler")]);
    expect(issues.sort()).toEqual(["changed", "ok"]);
    for (const geste of ["rembourser", "pasRemboursee", "rembourser"] as const) expect(await avancer(db, id, geste)).toBe("ok");
    expect(await stockOf(p.id)).toBe(12);
  });

  it("ni les étapes ni les retours en arrière ne touchent au stock", async () => {
    const p = await product(10);
    const { id } = await commander("PENDING", [{ productId: p.id }]);
    for (const geste of ["payer", "pasPayee", "payer", "envoyer", "pasPartie", "envoyer", "livrer", "pasLivree"] as const) expect(await avancer(db, id, geste), geste).toBe("ok");
    expect(await stockOf(p.id)).toBe(10);
  });

  it("un objet coché pendant l'annulation : soit coché et gardé, soit rendu", async () => {
    const p = await product(10);
    const { id } = await commander("PAID", [{ productId: p.id, customization: PERSO }]);
    const [item] = (await lire(id)).items;
    await Promise.all([cocherArticle(db, item.id, true), avancer(db, id, "annuler")]);
    const [apres] = (await lire(id)).items;
    expect(await stockOf(p.id)).toBe(apres.madeAt ? 10 : 11);
  });
});

describe("repriseDuStock : ce que dit la confirmation", () => {
  const fait = { customization: PERSO, madeAt: HIER };
  const aFaire = { customization: PERSO, madeAt: null };
  const simple = { customization: null, madeAt: null };
  it("tout, une partie, ou rien", () => {
    expect(repriseDuStock("PAID", [aFaire, simple])).toBe("tout");
    expect(repriseDuStock("PAID", [fait, aFaire])).toBe("partie");
    expect(repriseDuStock("PAID", [fait])).toBe("rien");
    expect(repriseDuStock("SHIPPED", [aFaire])).toBe("rien");
    expect(repriseDuStock("DELIVERED", [aFaire, simple])).toBe("partie");
  });
});

describe("retours en arrière", () => {
  it("paiement pas arrivé : efface la date, refusé dès qu'un objet est coché", async () => {
    const libre = await commander("PAID", [{ customization: PERSO }], { paidAt: HIER });
    expect(await avancer(db, libre.id, "pasPayee")).toBe("ok");
    expect((await lire(libre.id)).paidAt).toBeNull();
    const commencee = await commander("PAID", [{ customization: PERSO, madeAt: HIER }, { customization: PERSO }], { paidAt: HIER });
    expect(await avancer(db, commencee.id, "pasPayee")).toBe("started");
    expect((await lire(commencee.id)).paidAt).toEqual(HIER);
  });

  it("pas encore parti : payée, ou en attente quand on paie au livreur ; la validation reste", async () => {
    const mobile = await commander("SHIPPED", [], { paidAt: HIER, shippedAt: HIER, readyAt: HIER });
    const cod = await commander("SHIPPED", [], { ...especes, shippedAt: HIER, readyAt: HIER });
    await avancer(db, mobile.id, "pasPartie");
    await avancer(db, cod.id, "pasPartie");
    expect(await lire(mobile.id)).toMatchObject({ status: "PAID", shippedAt: null, paidAt: HIER, readyAt: HIER });
    expect(await lire(cod.id)).toMatchObject({ status: "PENDING", shippedAt: null, paidAt: null, readyAt: HIER });
  });

  it("pas encore livrée : l'argent du livreur n'est plus reçu, celui du téléphone si", async () => {
    const mobile = await commander("SHIPPED", [], { paidAt: HIER, shippedAt: HIER });
    const cod = await commander("SHIPPED", [], { ...especes, shippedAt: HIER });
    for (const { id } of [mobile, cod]) {
      await avancer(db, id, "livrer");
      const livree = await lire(id);
      expect([livree.deliveredAt !== null, livree.paidAt !== null]).toEqual([true, true]);
      expect(await avancer(db, id, "pasLivree")).toBe("ok");
    }
    expect(await lire(mobile.id)).toMatchObject({ status: "SHIPPED", deliveredAt: null, paidAt: HIER, shippedAt: HIER });
    expect(await lire(cod.id)).toMatchObject({ status: "SHIPPED", deliveredAt: null, paidAt: null, shippedAt: HIER });
  });
});

/** `prevenir` : l'action serveur y branche l'e-mail au client (PLAN.md 7.12). */
describe("prevenir", () => {
  it("à chaque pas en avant, avec l'ancien et le nouveau statut ; jamais pour un retour en arrière ni un refus", async () => {
    const { id } = await commander("PENDING", [], { email: "c@x.mg" });
    const vus: string[] = [];
    const prevenir = (from: string, to: string) => vus.push(`${from} ${to}`);
    for (const geste of ["payer", "pasPayee", "payer", "envoyer", "pasPartie", "envoyer", "livrer", "pasLivree", "livrer", "livrer", "retour", "rembourser", "pasRemboursee"] as const) await avancer(db, id, geste, { prevenir });
    expect(vus).toEqual(["PENDING PAID", "PENDING PAID", "PAID SHIPPED", "PAID SHIPPED", "SHIPPED DELIVERED", "SHIPPED DELIVERED", "DELIVERED CANCELLED", "CANCELLED REFUNDED"]);
  });

  it("deux clics simultanés : un seul message", async () => {
    const { id } = await commander("PENDING");
    let messages = 0;
    const prevenir = () => messages++;
    await Promise.all([avancer(db, id, "payer", { prevenir }), avancer(db, id, "payer", { prevenir })]);
    expect(messages).toBe(1);
  });
});

describe("date promise", () => {
  const jour = (d: number) => new Date(2026, 11, d);
  // Commandée jeudi 24 décembre 2026, 9 h à Antananarivo.
  const base = { createdAt: HIER, estimatedDelivery: jour(30) };

  it("un paiement arrivé plus tard repousse la fabrication et la livraison d'autant ; se raviser puis reconfirmer ne les repousse pas deux fois", async () => {
    // Référence indiquée le lundi 28 : vendredi, samedi et lundi, trois jours ouvrés.
    const { id } = await commander("PENDING", [{ makeBy: jour(28) }], { ...base, paymentDeclaredAt: new Date("2026-12-28T06:00:00Z") });
    for (const geste of ["payer", "pasPayee", "payer"] as const) expect(await avancer(db, id, geste)).toBe("ok");
    const apres = await lire(id);
    expect(apres.estimatedDelivery).toEqual(new Date(2027, 0, 2));
    expect(apres.items[0].makeBy).toEqual(jour(31));
  });

  it("payée le jour même, la date promise ne bouge pas", async () => {
    const { id } = await commander("PENDING", [], { ...base, paymentDeclaredAt: new Date("2026-12-24T18:00:00Z") });
    await avancer(db, id, "payer");
    expect((await lire(id)).estimatedDelivery).toEqual(jour(30));
  });
});
