import type { Db } from "../db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase } from "@/test/database";
import { canCancel, cancelOrder, changeOrderStatus, isClosed } from "../order-status";

/*
 * Annulation depuis le back-office (bouton « Annuler la commande ») et changement de statut par la liste :
 * un seul chemin, qui relit la commande, refuse une commande close et rend le stock une seule fois.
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

const stockOf = async (id: string) => (await db.product.findUniqueOrThrow({ where: { id } })).stock;
const statusOf = async (id: string) => (await db.order.findUniqueOrThrow({ where: { id } })).status;

const makeOrder = (status: string, productId: string, quantity: number, extra: { trackingNumber?: string; paymentMethod?: string } = {}) =>
  db.order.create({
    data: {
      number: `T-${n++}`, email: "c@x.mg", status, paymentMethod: extra.paymentMethod ?? "COD", shippingZone: "Tana", trackingNumber: extra.trackingNumber,
      subtotalCents: 1, shippingCents: 0, totalCents: 1, fullName: "Rado", line1: "1 rue", city: "Tana", phone: "0340000000",
      items: { create: [{ productId, quantity, name: "x", priceCents: 1 }] },
    },
  });

describe("isClosed", () => {
  it("annulée et remboursée sont closes, les autres statuts non", () => {
    expect(["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"].map(isClosed)).toEqual([false, false, false, false, true, true]);
  });
});

describe("cancelOrder", () => {
  it("annule une commande payée, rend son stock et garde le numéro de suivi", async () => {
    const mug = await product(10);
    const order = await makeOrder("PAID", mug.id, 3, { trackingNumber: "TR-9", paymentMethod: "MVOLA" });
    expect(await cancelOrder(db, order.id)).toBe("ok");
    const after = await db.order.findUniqueOrThrow({ where: { id: order.id } });
    expect([after.status, after.trackingNumber]).toEqual(["CANCELLED", "TR-9"]);
    expect(await stockOf(mug.id)).toBe(13);
  });

  it("annule une commande contenant une taille et rend le stock à cette taille et au produit", async () => {
    const sku = `TSHIRT-${n++}`;
    const tshirt = await db.product.create({
      data: {
        name: sku,
        slug: sku.toLowerCase(),
        sku,
        description: "",
        priceCents: 1_000_000,
        stock: 7,
        categoryId,
        variants: {
          create: [
            { label: "S", stock: 2, position: 0 },
            { label: "M", stock: 5, position: 1 },
          ],
        },
      },
      include: { variants: { orderBy: { position: "asc" } } },
    });
    const [s, m] = tshirt.variants;
    const order = await db.order.create({
      data: {
        number: `T-${n++}`,
        email: "c@x.mg",
        status: "PAID",
        paymentMethod: "COD",
        shippingZone: "Tana",
        subtotalCents: 1,
        shippingCents: 0,
        totalCents: 1,
        fullName: "Rado",
        line1: "1 rue",
        city: "Tana",
        phone: "0340000000",
        items: { create: [{ productId: tshirt.id, variantId: m.id, variantLabel: "M", quantity: 3, name: sku, priceCents: 1 }] },
      },
    });
    expect(await cancelOrder(db, order.id)).toBe("ok");
    expect([
      (await db.productVariant.findUniqueOrThrow({ where: { id: s.id } })).stock,
      (await db.productVariant.findUniqueOrThrow({ where: { id: m.id } })).stock,
      await stockOf(tshirt.id),
    ]).toEqual([2, 8, 10]);
  });

  it("refuse une commande livrée (le colis ne revient pas forcément) sans toucher au stock", async () => {
    const mug = await product(4);
    const order = await makeOrder("DELIVERED", mug.id, 1);
    expect(await cancelOrder(db, order.id)).toBe("delivered");
    expect([await statusOf(order.id), await stockOf(mug.id)]).toEqual(["DELIVERED", 4]);
  });

  it("canCancel : seules les commandes ni livrées ni closes ont le bouton", () => {
    expect(["PENDING", "PAID", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"].map(canCancel)).toEqual([true, true, true, false, false, false]);
  });

  it.each(["CANCELLED", "REFUNDED"])("refuse une commande déjà close (%s) sans toucher au stock", async (status) => {
    const mug = await product(7);
    const order = await makeOrder(status, mug.id, 2);
    expect(await cancelOrder(db, order.id)).toBe("closed");
    expect([await statusOf(order.id), await stockOf(mug.id)]).toEqual([status, 7]);
  });

  it("répond notFound pour une commande inexistante", async () => {
    expect(await cancelOrder(db, "inexistante")).toBe("notFound");
  });

  it("deux confirmations simultanées : une seule annule, le stock n'est rendu qu'une fois", async () => {
    const mug = await product(10);
    const order = await makeOrder("PENDING", mug.id, 2);
    const results = await Promise.all([cancelOrder(db, order.id), cancelOrder(db, order.id)]);
    expect(results.filter((r) => r === "ok")).toHaveLength(1);
    expect(results.filter((r) => r !== "ok")).toHaveLength(1);
    expect(await stockOf(mug.id)).toBe(12);
  });
});

describe("changeOrderStatus", () => {
  it("refuse de rouvrir une commande annulée", async () => {
    const mug = await product(5);
    const order = await makeOrder("CANCELLED", mug.id, 1);
    expect(await changeOrderStatus(db, order.id, { status: "PENDING", trackingNumber: null })).toBe("closed");
    expect(await statusOf(order.id)).toBe("CANCELLED");
  });

  it("passe d'annulée à remboursée sans rendre le stock une seconde fois", async () => {
    const mug = await product(5);
    const order = await makeOrder("CANCELLED", mug.id, 1);
    expect(await changeOrderStatus(db, order.id, { status: "REFUNDED", trackingNumber: null })).toBe("ok");
    expect([await statusOf(order.id), await stockOf(mug.id)]).toEqual(["REFUNDED", 5]);
  });

  it("enregistre le numéro de suivi donné", async () => {
    const mug = await product(5);
    const order = await makeOrder("PAID", mug.id, 1);
    expect(await changeOrderStatus(db, order.id, { status: "SHIPPED", trackingNumber: "COLIS-1" })).toBe("ok");
    expect((await db.order.findUniqueOrThrow({ where: { id: order.id } })).trackingNumber).toBe("COLIS-1");
  });
});

/*
 * `onStatusChanged` : l'action serveur y branche l'e-mail au client (PLAN.md 7.12). Appelé avec l'ancien statut, une
 * fois la transaction validée, seulement quand le statut a réellement changé.
 */
describe("onStatusChanged", () => {
  it("reçoit l'ancien statut quand le statut change", async () => {
    const mug = await product(5);
    const order = await makeOrder("PAID", mug.id, 1);
    const seen: string[] = [];
    expect(await changeOrderStatus(db, order.id, { status: "SHIPPED", trackingNumber: "COLIS-2" }, { onStatusChanged: (from) => seen.push(from) })).toBe("ok");
    expect(seen).toEqual(["PAID"]);
  });

  it("n'est pas appelé quand seul le numéro de suivi change", async () => {
    const mug = await product(5);
    const order = await makeOrder("SHIPPED", mug.id, 1);
    const seen: string[] = [];
    expect(await changeOrderStatus(db, order.id, { status: "SHIPPED", trackingNumber: "COLIS-3" }, { onStatusChanged: (from) => seen.push(from) })).toBe("ok");
    expect(seen).toEqual([]);
  });

  it("n'est pas appelé quand le changement est refusé", async () => {
    const mug = await product(5);
    const closed = await makeOrder("CANCELLED", mug.id, 1);
    const delivered = await makeOrder("DELIVERED", mug.id, 1);
    const seen: string[] = [];
    const onStatusChanged = (from: string) => seen.push(from);
    expect(await changeOrderStatus(db, closed.id, { status: "PAID" }, { onStatusChanged })).toBe("closed");
    expect(await cancelOrder(db, delivered.id, { onStatusChanged })).toBe("delivered");
    expect(await changeOrderStatus(db, "inexistante", { status: "PAID" }, { onStatusChanged })).toBe("notFound");
    expect(seen).toEqual([]);
  });

  it("cancelOrder le transmet : une seule annulation sur deux simultanées le déclenche", async () => {
    const mug = await product(5);
    const order = await makeOrder("PENDING", mug.id, 1, { paymentMethod: "MVOLA" });
    const seen: string[] = [];
    const onStatusChanged = (from: string) => seen.push(from);
    await Promise.all([cancelOrder(db, order.id, { onStatusChanged }), cancelOrder(db, order.id, { onStatusChanged })]);
    expect(seen).toEqual(["PENDING"]);
  });
});
